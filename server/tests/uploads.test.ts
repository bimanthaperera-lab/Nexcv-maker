import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  CV_PHOTO_FIELD_NAME,
  CV_PHOTO_MAX_SIZE_BYTES,
  DeleteCvPhotoResponseSchema,
  UploadCvPhotoResponseSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '@nexcv/shared';
import express from 'express';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import type { RateLimitConfig } from '../src/middleware/rateLimit.js';
import { ACCESS_COOKIE_NAME } from '../src/utils/jwt.js';
import { deleteOwnedUploadFiles } from '../src/utils/uploadCleanup.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUsageQuotaRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const VALID_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
  0x50, 0x38, 0x20, 0x18, 0x00, 0x00, 0x00,
]);

const VALID_CASES = [
  { name: 'avatar.jpg', mime: 'image/jpeg', ext: 'jpg', bytes: VALID_JPEG },
  { name: 'avatar.png', mime: 'image/png', ext: 'png', bytes: VALID_PNG },
  { name: 'avatar.webp', mime: 'image/webp', ext: 'webp', bytes: VALID_WEBP },
] as const;

function extractCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

async function listUploadFiles(uploadDir: string): Promise<string[]> {
  try {
    return await fs.readdir(uploadDir);
  } catch {
    return [];
  }
}

function assertConsumerSafeError(body: unknown, uploadDir: string): void {
  const serialized = JSON.stringify(body);
  expect(serialized).not.toMatch(/multer/i);
  expect(serialized).not.toMatch(/UPLOAD_DIR/);
  expect(serialized).not.toContain(uploadDir);
}

function createUploadHarness(uploadDir: string, uploadRateLimit?: RateLimitConfig) {
  const env = parseEnv({ NODE_ENV: 'test', UPLOAD_DIR: uploadDir });
  const userRepo = new InMemoryUserRepository();
  const cvRepo = new InMemoryCvRepository();
  const app = createApp(env, {
    userRepo,
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo,
    usageQuotaRepo: new InMemoryUsageQuotaRepository(),
    bypassDbCheck: true,
    uploadRateLimit,
  });
  return { app, userRepo, cvRepo, env };
}

async function createCvWithPhoto(
  app: ReturnType<typeof createApp>,
  cookies: string[],
  title: string,
  photoUrl: string,
): Promise<string> {
  const created = await request(app)
    .post('/api/v1/cvs')
    .set('Cookie', cookies)
    .send({ title, templateSlug: null });
  expect(created.status).toBe(201);
  const cvId = created.body.data.id as string;

  const updated = await request(app)
    .patch(`/api/v1/cvs/${cvId}`)
    .set('Cookie', cookies)
    .send({ content: { personal: { photoUrl } } });
  expect(updated.status).toBe(200);
  return cvId;
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  email: string,
): Promise<{ userId: string; cookies: string[] }> {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Upload Tester',
    email,
    password: 'Password123!',
  });
  expect(res.status).toBe(201);
  return {
    userId: res.body.data.user.id as string,
    cookies: extractCookies(res.headers['set-cookie']),
  };
}

function uploadPhoto(
  app: ReturnType<typeof createApp>,
  cookies: string[] | null,
  bytes: Buffer,
  filename: string,
  contentType: string,
  fieldName = CV_PHOTO_FIELD_NAME,
) {
  const req = request(app).post('/api/v1/uploads/photo');
  if (cookies) req.set('Cookie', cookies);
  return req.attach(fieldName, bytes, { filename, contentType });
}

describe('Uploads HTTP API (/api/v1/uploads & /uploads)', () => {
  let uploadDir: string;

  beforeEach(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcv-uploads-http-'));
  });

  afterEach(async () => {
    await fs.rm(uploadDir, { recursive: true, force: true });
  });

  it('TC-UPL-001: uploads valid JPEG, PNG, and WebP photos, persists exact bytes, and cleans up via deleteOwnedUploadFiles', async () => {
    const { app } = createUploadHarness(uploadDir);
    const { userId, cookies } = await registerUser(app, 'upl001@example.com');

    for (const item of VALID_CASES) {
      const res = await uploadPhoto(app, cookies, item.bytes, item.name, item.mime);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const parsed = UploadCvPhotoResponseSchema.parse(res.body.data);
      expect(parsed.filename.startsWith(`${userId}_`)).toBe(true);
      expect(parsed.filename.endsWith(`.${item.ext}`)).toBe(true);
      expect(parsed.photoUrl).toBe(`/uploads/${parsed.filename}`);

      const stored = await fs.readFile(path.join(uploadDir, parsed.filename));
      expect(stored.equals(item.bytes)).toBe(true);
      expect(await deleteOwnedUploadFiles(uploadDir, userId, [parsed.photoUrl])).toBe(1);
    }

    expect(await listUploadFiles(uploadDir)).toEqual([]);
  });

  it('TC-UPL-002: rejects oversized photos (2,097,153 bytes and 2.5 MB) with 413 PAYLOAD_TOO_LARGE and writes 0 files', async () => {
    const { app } = createUploadHarness(uploadDir);
    const { cookies } = await registerUser(app, 'upl002@example.com');

    for (const size of [CV_PHOTO_MAX_SIZE_BYTES + 1, Math.floor(2.5 * 1024 * 1024)]) {
      const payload = Buffer.alloc(size, 0x00);
      VALID_PNG.copy(payload, 0);

      const res = await uploadPhoto(app, cookies, payload, 'oversized.png', 'image/png');
      expect(res.status).toBe(413);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
      assertConsumerSafeError(res.body, uploadDir);
    }

    expect(await listUploadFiles(uploadDir)).toEqual([]);
  });

  it('TC-UPL-003: rejects spoofed payloads, missing files, and wrong field names with 400 BAD_REQUEST and writes 0 files', async () => {
    const { app } = createUploadHarness(uploadDir);
    const { cookies } = await registerUser(app, 'upl003@example.com');

    const spoofedPayloads = [
      Buffer.from('<svg onload=alert(1)></svg>', 'utf8'),
      Buffer.from('<!DOCTYPE html><script>alert(1)</script>', 'utf8'),
      Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
    ];

    for (const payload of spoofedPayloads) {
      const res = await uploadPhoto(app, cookies, payload, 'fake.png', 'image/png');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      assertConsumerSafeError(res.body, uploadDir);
    }

    const missingFileRes = await request(app)
      .post('/api/v1/uploads/photo')
      .set('Cookie', cookies);
    expect(missingFileRes.status).toBe(400);
    expect(missingFileRes.body.error.code).toBe('BAD_REQUEST');
    assertConsumerSafeError(missingFileRes.body, uploadDir);

    const wrongFieldRes = await uploadPhoto(
      app,
      cookies,
      VALID_PNG,
      'ok.png',
      'image/png',
      'avatar',
    );
    expect(wrongFieldRes.status).toBe(400);
    expect(wrongFieldRes.body.error.code).toBe('BAD_REQUEST');
    assertConsumerSafeError(wrongFieldRes.body, uploadDir);

    expect(await listUploadFiles(uploadDir)).toEqual([]);
  });

  it('TC-UPL-004: enforces 401 for unauthenticated, 403 for suspended, and 429 rate limiting without disk writes', async () => {
    const { app, userRepo, env } = createUploadHarness(uploadDir, {
      windowMs: 60_000,
      limit: 2,
    });

    const guestRes = await uploadPhoto(app, null, VALID_PNG, 'guest.png', 'image/png');
    expect(guestRes.status).toBe(401);
    expect(guestRes.body.error.code).toBe('UNAUTHORIZED');

    const suspendedUser = await registerUser(app, 'suspended-upl@example.com');
    const updated = await userRepo.setSuspended(suspendedUser.userId, true);
    const suspendedToken = jwt.sign(
      {
        sub: suspendedUser.userId,
        role: 'user',
        plan: 'free',
        tv: updated?.tokenVersion ?? 1,
        typ: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m', algorithm: 'HS256' },
    );

    const suspendedRes = await uploadPhoto(
      app,
      [`${ACCESS_COOKIE_NAME}=${suspendedToken}`],
      VALID_PNG,
      'suspended.png',
      'image/png',
    );
    expect(suspendedRes.status).toBe(403);
    expect(suspendedRes.body.error.code).toBe('FORBIDDEN');
    expect(await listUploadFiles(uploadDir)).toEqual([]);

    const activeUser = await registerUser(app, 'burst-upl@example.com');
    const first = await uploadPhoto(app, activeUser.cookies, VALID_PNG, '1.png', 'image/png');
    const second = await uploadPhoto(app, activeUser.cookies, VALID_JPEG, '2.jpg', 'image/jpeg');
    const third = await uploadPhoto(app, activeUser.cookies, VALID_WEBP, '3.webp', 'image/webp');

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(third.status).toBe(429);
    expect(third.body.success).toBe(false);
    expect(third.body.error.code).toBe('RATE_LIMITED');
    expect(third.headers['ratelimit']).toBeDefined();
    assertConsumerSafeError(third.body, uploadDir);
    expect(await listUploadFiles(uploadDir)).toHaveLength(2);
  });

  it('TC-UPL-005: serves uploaded photos with strict security headers, keeps global Helmet CORP, and returns 404 on traversal/invalid filenames', async () => {
    const { app } = createUploadHarness(uploadDir);
    const { cookies } = await registerUser(app, 'upl005@example.com');

    for (const item of VALID_CASES) {
      const uploadRes = await uploadPhoto(app, cookies, item.bytes, item.name, item.mime);
      expect(uploadRes.status).toBe(201);

      const getRes = await request(app).get(uploadRes.body.data.photoUrl as string);
      expect(getRes.status).toBe(200);
      expect(Buffer.isBuffer(getRes.body)).toBe(true);
      expect((getRes.body as Buffer).equals(item.bytes)).toBe(true);
      expect(getRes.headers['content-type']).toBe(item.mime);
      expect(getRes.headers['x-content-type-options']).toBe('nosniff');
      expect(getRes.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect(getRes.headers['content-security-policy']).toBe(
        "default-src 'none'; sandbox",
      );
      expect(getRes.headers['cache-control']).toBe(
        'public, max-age=31536000, immutable',
      );
    }

    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers['cross-origin-resource-policy']).toBe('same-origin');

    for (const badPath of [
      '/uploads/%2e%2e%2fpackage.json',
      '/uploads/evil.svg',
      '/uploads/missing.png',
    ]) {
      const res = await request(app).get(badPath);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      assertConsumerSafeError(res.body, uploadDir);
    }
  });

  it('maps direct MulterError and body-parser entity.too.large safely in errorHandler (defense-in-depth)', async () => {
    const app = express();
    app.get('/multer-size', (_req, _res, next) => next(new multer.MulterError('LIMIT_FILE_SIZE')));
    app.get('/multer-other', (_req, _res, next) =>
      next(new multer.MulterError('LIMIT_UNEXPECTED_FILE')),
    );
    app.get('/entity-too-large', (_req, _res, next) =>
      next(Object.assign(new Error('request entity too large'), { type: 'entity.too.large', status: 413 })),
    );
    app.use(errorHandler);

    const sizeRes = await request(app).get('/multer-size');
    expect(sizeRes.status).toBe(413);
    expect(sizeRes.body).toEqual({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Photo exceeds the maximum allowed size of 2 MB.' },
    });
    assertConsumerSafeError(sizeRes.body, uploadDir);

    const otherRes = await request(app).get('/multer-other');
    expect(otherRes.status).toBe(400);
    expect(otherRes.body).toEqual({
      success: false,
      error: { code: 'BAD_REQUEST', message: "A single image file is required in the 'photo' field." },
    });
    assertConsumerSafeError(otherRes.body, uploadDir);

    const entityRes = await request(app).get('/entity-too-large');
    expect(entityRes.status).toBe(413);
    expect(entityRes.body).toEqual({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request payload exceeds the maximum allowed size.' },
    });
    assertConsumerSafeError(entityRes.body, uploadDir);
  });

  it('TC-UPL-006: blocks path traversal, nested paths, empty filename, and non-UUID/disallowed extensions on DELETE without touching outside files', async () => {
    const { app } = createUploadHarness(uploadDir);
    const { userId, cookies } = await registerUser(app, 'upl006@example.com');
    const outsideCanary = path.join(path.dirname(uploadDir), 'nexcv-delete-canary.txt');
    await fs.writeFile(outsideCanary, 'intact');

    try {
      for (const unauthPath of [
        '/api/v1/uploads/photo/%2e%2e%2fpackage.json',
        '/api/v1/uploads/photo/sub/file.png',
      ]) {
        const res = await request(app).delete(unauthPath);
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }

      const invalidDeletePaths = [
        '/api/v1/uploads/photo/%2e%2e%2fpackage.json',
        '/api/v1/uploads/photo/..%2f..%2f.env',
        '/api/v1/uploads/photo/sub/file.png',
        '/api/v1/uploads/photo',
        '/api/v1/uploads/photo/not-a-uuid.png',
        `/api/v1/uploads/photo/${userId}_550e8400-e29b-41d4-a716-446655440000.svg`,
      ];

      for (const badPath of invalidDeletePaths) {
        const res = await request(app).delete(badPath).set('Cookie', cookies);
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        assertConsumerSafeError(res.body, uploadDir);
      }

      expect(await fs.readFile(outsideCanary, 'utf8')).toBe('intact');
    } finally {
      await fs.rm(outsideCanary, { force: true });
    }
  });

  it('TC-UPL-007: blocks cross-user CV photo deletion (403) and unreferenced owner deletion (404) while keeping files intact', async () => {
    const { app, cvRepo } = createUploadHarness(uploadDir);
    const userA = await registerUser(app, 'upl007-a@example.com');
    const userB = await registerUser(app, 'upl007-b@example.com');

    const uploadA = await uploadPhoto(app, userA.cookies, VALID_PNG, 'a.png', 'image/png');
    expect(uploadA.status).toBe(201);
    const { filename: filenameA, photoUrl: photoUrlA } = uploadA.body.data as {
      filename: string;
      photoUrl: string;
    };

    await createCvWithPhoto(app, userA.cookies, 'User A CV', photoUrlA);

    const crossUserRes = await request(app)
      .delete(`/api/v1/uploads/photo/${filenameA}`)
      .set('Cookie', userB.cookies);
    expect(crossUserRes.status).toBe(403);
    expect(crossUserRes.body.error.code).toBe('FORBIDDEN');
    assertConsumerSafeError(crossUserRes.body, uploadDir);

    // Even if a legacy/direct DB row for User B references User A's photoUrl, filename prefix ownership still blocks with 403
    const spoofedContent = createEmptyCvContent();
    spoofedContent.personal.photoUrl = photoUrlA;
    await cvRepo.create({
      userId: userB.userId,
      title: 'User B Spoofed CV',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: spoofedContent,
    });
    const crossUserWithRefRes = await request(app)
      .delete(`/api/v1/uploads/photo/${filenameA}`)
      .set('Cookie', userB.cookies);
    expect(crossUserWithRefRes.status).toBe(403);
    expect(crossUserWithRefRes.body.error.code).toBe('FORBIDDEN');
    expect(await listUploadFiles(uploadDir)).toContain(filenameA);

    const getAfterCross = await request(app).get(photoUrlA);
    expect(getAfterCross.status).toBe(200);

    // User A deleting an uploaded photo not saved to any CV gets 404 and leaves file untouched
    const unreferencedUpload = await uploadPhoto(
      app,
      userA.cookies,
      VALID_JPEG,
      'unused.jpg',
      'image/jpeg',
    );
    expect(unreferencedUpload.status).toBe(201);
    const unreferencedFilename = unreferencedUpload.body.data.filename as string;

    const unrefRes = await request(app)
      .delete(`/api/v1/uploads/photo/${unreferencedFilename}`)
      .set('Cookie', userA.cookies);
    expect(unrefRes.status).toBe(404);
    expect(unrefRes.body.error.code).toBe('NOT_FOUND');
    assertConsumerSafeError(unrefRes.body, uploadDir);
    expect(await listUploadFiles(uploadDir)).toContain(unreferencedFilename);
  });

  it('TC-UPL-008: deletes owned referenced CV photo from disk and preserves shared photo while duplicated CV still references it', async () => {
    const { app } = createUploadHarness(uploadDir);
    const userA = await registerUser(app, 'upl008@example.com');

    // Flow 1: delete without cvId removes file from disk and subsequent GET returns 404
    const firstUpload = await uploadPhoto(app, userA.cookies, VALID_PNG, 'p1.png', 'image/png');
    expect(firstUpload.status).toBe(201);
    const { filename: firstFile, photoUrl: firstUrl } = firstUpload.body.data as {
      filename: string;
      photoUrl: string;
    };
    await createCvWithPhoto(app, userA.cookies, 'Primary CV', firstUrl);

    const deleteDirect = await request(app)
      .delete(`/api/v1/uploads/photo/${firstFile}`)
      .set('Cookie', userA.cookies);
    expect(deleteDirect.status).toBe(200);
    expect(deleteDirect.body.success).toBe(true);
    expect(DeleteCvPhotoResponseSchema.parse(deleteDirect.body.data)).toEqual({
      deleted: true,
      filename: firstFile,
    });
    expect(await listUploadFiles(uploadDir)).not.toContain(firstFile);

    const getDeleted = await request(app).get(firstUrl);
    expect(getDeleted.status).toBe(404);

    // Flow 2: ?cvId=<id> preserves file while a duplicated CV still references it, then deletes once unreferenced elsewhere
    const secondUpload = await uploadPhoto(app, userA.cookies, VALID_WEBP, 'p2.webp', 'image/webp');
    expect(secondUpload.status).toBe(201);
    const { filename: secondFile, photoUrl: secondUrl } = secondUpload.body.data as {
      filename: string;
      photoUrl: string;
    };
    const cv1Id = await createCvWithPhoto(app, userA.cookies, 'Original CV', secondUrl);
    const dupRes = await request(app)
      .post(`/api/v1/cvs/${cv1Id}/duplicate`)
      .set('Cookie', userA.cookies);
    expect(dupRes.status).toBe(201);
    const cv2Id = dupRes.body.data.id as string;

    const invalidQueryRes = await request(app)
      .delete(`/api/v1/uploads/photo/${secondFile}?cvId=`)
      .set('Cookie', userA.cookies);
    expect(invalidQueryRes.status).toBe(400);
    expect(invalidQueryRes.body.error.code).toBe('BAD_REQUEST');
    assertConsumerSafeError(invalidQueryRes.body, uploadDir);

    const preservedRes = await request(app)
      .delete(`/api/v1/uploads/photo/${secondFile}?cvId=${cv1Id}`)
      .set('Cookie', userA.cookies);
    expect(preservedRes.status).toBe(200);
    expect(DeleteCvPhotoResponseSchema.parse(preservedRes.body.data)).toEqual({
      deleted: false,
      filename: secondFile,
    });
    expect(await listUploadFiles(uploadDir)).toContain(secondFile);
    expect((await request(app).get(secondUrl)).status).toBe(200);

    const removeDupCv = await request(app)
      .delete(`/api/v1/cvs/${cv2Id}`)
      .set('Cookie', userA.cookies);
    expect(removeDupCv.status).toBe(200);

    const finalDeleteRes = await request(app)
      .delete(`/api/v1/uploads/photo/${secondFile}?cvId=${cv1Id}`)
      .set('Cookie', userA.cookies);
    expect(finalDeleteRes.status).toBe(200);
    expect(DeleteCvPhotoResponseSchema.parse(finalDeleteRes.body.data)).toEqual({
      deleted: true,
      filename: secondFile,
    });
    expect(await listUploadFiles(uploadDir)).not.toContain(secondFile);
    expect((await request(app).get(secondUrl)).status).toBe(404);
  });
});
