import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  DeleteAccountResponseSchema,
  LogoutAllResponseSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '@nexcv/shared';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { getCurrentUtcMonthKey } from '../src/repositories/usageQuotaRepository.js';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../src/utils/jwt.js';
import { deleteOwnedUploadFiles } from '../src/utils/uploadCleanup.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUsageQuotaRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

const tempDirs: string[] = [];

async function createTempUploadSandbox() {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcv-account-lifecycle-'));
  tempDirs.push(rootDir);
  const uploadDir = path.join(rootDir, 'uploads');
  await fs.mkdir(uploadDir, { recursive: true });
  return { rootDir, uploadDir };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await fs.rm(dir, { recursive: true, force: true });
  }
});

function createTestHarness(uploadDir?: string) {
  const env = parseEnv({ NODE_ENV: 'test', ...(uploadDir ? { UPLOAD_DIR: uploadDir } : {}) });
  const userRepo = new InMemoryUserRepository();
  const cvRepo = new InMemoryCvRepository();
  const usageQuotaRepo = new InMemoryUsageQuotaRepository();
  const app = createApp(env, {
    userRepo,
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo,
    usageQuotaRepo,
    bypassDbCheck: true,
    authRateLimit: { max: 100, windowMs: 60_000 },
  });
  return { app, userRepo, cvRepo, usageQuotaRepo, env };
}

const extractCookies = (header: string | string[] | undefined): string[] =>
  !header ? [] : Array.isArray(header) ? header : [header];

const hasClearedCookie = (cookies: string[], name: string): boolean =>
  cookies.some(
    (c) => c.startsWith(`${name}=;`) && (c.includes('Expires=Thu, 01 Jan 1970') || c.includes('Max-Age=0')),
  );

async function registerUser(app: ReturnType<typeof createApp>, input: { name: string; email: string; password: string }) {
  const res = await request(app).post('/api/v1/auth/register').send(input);
  expect(res.status).toBe(201);
  return { userId: res.body.data.user.id as string, cookies: extractCookies(res.headers['set-cookie']) };
}

async function loginUser(app: ReturnType<typeof createApp>, input: { email: string; password: string }): Promise<string[]> {
  const res = await request(app).post('/api/v1/auth/login').send(input);
  expect(res.status).toBe(200);
  return extractCookies(res.headers['set-cookie']);
}

const pathExists = async (targetPath: string): Promise<boolean> =>
  fs.access(targetPath).then(() => true).catch(() => false);

async function createCvWithPhoto(
  cvRepo: InMemoryCvRepository,
  userId: string,
  title: string,
  photoUrl: string,
) {
  const content = createEmptyCvContent();
  content.personal.photoUrl = photoUrl;
  return cvRepo.create({ userId, title, templateSlug: null, design: createDefaultCvDesign(), content });
}

describe('Account Lifecycle API (logout-all & self-delete)', () => {
  it('TC-ACC-007: revokes all device sessions on POST /api/v1/auth/logout-all and rejects guests with 401', async () => {
    const { app } = createTestHarness();

    const guestRes = await request(app).post('/api/v1/auth/logout-all');
    expect(guestRes.status).toBe(401);
    expect(guestRes.body.error.code).toBe('UNAUTHORIZED');

    await registerUser(app, {
      name: 'Multi Device User',
      email: 'multidevice@example.com',
      password: 'Password123!',
    });
    const deviceACookies = await loginUser(app, {
      email: 'multidevice@example.com',
      password: 'Password123!',
    });
    const deviceBCookies = await loginUser(app, {
      email: 'multidevice@example.com',
      password: 'Password123!',
    });

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', deviceACookies)).status).toBe(200);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', deviceBCookies)).status).toBe(200);

    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Cookie', deviceACookies);

    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.success).toBe(true);
    expect(LogoutAllResponseSchema.parse(logoutAllRes.body.data)).toEqual({
      loggedOut: true,
      revokedAllSessions: true,
    });

    const clearedCookies = extractCookies(logoutAllRes.headers['set-cookie']);
    expect(hasClearedCookie(clearedCookies, ACCESS_COOKIE_NAME)).toBe(true);
    expect(hasClearedCookie(clearedCookies, REFRESH_COOKIE_NAME)).toBe(true);

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', deviceACookies)).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', deviceBCookies)).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', deviceACookies)).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', deviceBCookies)).status).toBe(401);
  });

  it('TC-ACC-008: enforces auth, validation, password check, and last-active-admin guard on DELETE /api/v1/users/me', async () => {
    const { uploadDir } = await createTempUploadSandbox();
    const { app, userRepo, cvRepo, usageQuotaRepo } = createTestHarness(uploadDir);

    const guestRes = await request(app).delete('/api/v1/users/me').send({ password: 'Password123!' });
    expect(guestRes.status).toBe(401);
    expect(guestRes.body.error.code).toBe('UNAUTHORIZED');

    const { userId: admin1Id, cookies: admin1Cookies } = await registerUser(app, {
      name: 'Primary Admin',
      email: 'admin1@example.com',
      password: 'Password123!',
    });
    userRepo.promoteToAdmin(admin1Id);

    const ownedPhotoPath = path.join(uploadDir, `${admin1Id}_avatar.png`);
    await fs.writeFile(ownedPhotoPath, 'fake-png-bytes');
    await createCvWithPhoto(cvRepo, admin1Id, 'Admin CV', `/uploads/${admin1Id}_avatar.png`);
    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({
      userId: admin1Id,
      monthKey,
      pdfExportCount: 2,
      aiSummaryCount: 1,
      aiBulletsCount: 0,
    });

    for (const invalidPayload of [{}, { password: '' }, { password: 'Password123!', role: 'admin' }]) {
      const res = await request(app)
        .delete('/api/v1/users/me')
        .set('Cookie', admin1Cookies)
        .send(invalidPayload);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const wrongPassRes = await request(app)
      .delete('/api/v1/users/me')
      .set('Cookie', admin1Cookies)
      .send({ password: 'WrongPassword123!' });
    expect(wrongPassRes.status).toBe(400);
    expect(wrongPassRes.body.error.code).toBe('BAD_REQUEST');
    expect(await userRepo.findById(admin1Id)).not.toBeNull();
    expect((await cvRepo.listByUser(admin1Id)).length).toBe(1);
    expect((await usageQuotaRepo.findByUserIdsAndMonth([admin1Id], monthKey))[admin1Id]).toBeDefined();
    expect(await pathExists(ownedPhotoPath)).toBe(true);

    const soleAdminRes = await request(app)
      .delete('/api/v1/users/me')
      .set('Cookie', admin1Cookies)
      .send({ password: 'Password123!' });
    expect(soleAdminRes.status).toBe(400);
    expect(soleAdminRes.body.error.code).toBe('BAD_REQUEST');
    expect(await userRepo.findById(admin1Id)).not.toBeNull();
    expect(await pathExists(ownedPhotoPath)).toBe(true);

    const { userId: admin2Id } = await registerUser(app, {
      name: 'Backup Admin',
      email: 'admin2@example.com',
      password: 'Password123!',
    });
    userRepo.promoteToAdmin(admin2Id);

    const allowedAdminDelete = await request(app)
      .delete('/api/v1/users/me')
      .set('Cookie', admin1Cookies)
      .send({ password: 'Password123!' });
    expect(allowedAdminDelete.status).toBe(200);
    expect(DeleteAccountResponseSchema.parse(allowedAdminDelete.body.data)).toEqual({
      deleted: true,
      userId: admin1Id,
      deletedCvsCount: 1,
      deletedQuotasCount: 1,
      deletedPhotoFilesCount: 1,
    });
    expect(await userRepo.findById(admin1Id)).toBeNull();
    expect(await userRepo.findById(admin2Id)).not.toBeNull();
    expect(await pathExists(ownedPhotoPath)).toBe(false);
  });

  it('TC-ACC-009: cascades user, CVs, quotas, and safely deletes only owned local upload files on DELETE /api/v1/users/me', async () => {
    const { rootDir, uploadDir } = await createTempUploadSandbox();
    const { app, userRepo, cvRepo, usageQuotaRepo } = createTestHarness(uploadDir);

    const { userId, cookies } = await registerUser(app, {
      name: 'Cascade User',
      email: 'cascade@example.com',
      password: 'Password123!',
    });
    const { userId: otherUserId } = await registerUser(app, {
      name: 'Other User',
      email: 'other@example.com',
      password: 'Password123!',
    });

    const ownedFilePath = path.join(uploadDir, `${userId}_avatar.png`);
    const otherUserFilePath = path.join(uploadDir, `${otherUserId}_photo.jpg`);
    const outsideSentinelPath = path.join(rootDir, 'outside.txt');
    const nonImageInsidePath = path.join(uploadDir, `${userId}_ignored.svg`);
    await Promise.all([
      fs.writeFile(ownedFilePath, 'owned-photo-data'),
      fs.writeFile(otherUserFilePath, 'other-user-photo-data'),
      fs.writeFile(outsideSentinelPath, 'do-not-delete-sentinel'),
      fs.writeFile(nonImageInsidePath, '<svg></svg>'),
    ]);

    const photoUrls = [
      `/uploads/${userId}_avatar.png`,
      `/api/v1/uploads/${userId}_avatar.png`,
      'https://example.com/pic.png',
      '/uploads/../../outside.txt',
      '/uploads/%2e%2e/outside.txt',
      `/uploads/${userId}_ignored.svg`,
      `/uploads/${userId}_missing.webp`,
    ];
    for (const [idx, photoUrl] of photoUrls.entries()) {
      await createCvWithPhoto(cvRepo, userId, `User CV ${idx + 1}`, photoUrl);
    }
    await createCvWithPhoto(cvRepo, otherUserId, 'Other User CV', `/uploads/${otherUserId}_photo.jpg`);

    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({ userId, monthKey, pdfExportCount: 4, aiSummaryCount: 2, aiBulletsCount: 3 });
    usageQuotaRepo.seedQuota({ userId, monthKey: '2025-01', pdfExportCount: 1, aiSummaryCount: 0, aiBulletsCount: 0 });

    const deleteRes = await request(app)
      .delete('/api/v1/users/me')
      .set('Cookie', cookies)
      .send({ password: 'Password123!' });

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(JSON.stringify(deleteRes.body)).not.toContain('passwordHash');
    expect(DeleteAccountResponseSchema.parse(deleteRes.body.data)).toEqual({
      deleted: true,
      userId,
      deletedCvsCount: photoUrls.length,
      deletedQuotasCount: 2,
      deletedPhotoFilesCount: 1,
    });

    const clearedCookies = extractCookies(deleteRes.headers['set-cookie']);
    expect(hasClearedCookie(clearedCookies, ACCESS_COOKIE_NAME)).toBe(true);
    expect(hasClearedCookie(clearedCookies, REFRESH_COOKIE_NAME)).toBe(true);

    expect(await userRepo.findById(userId)).toBeNull();
    expect(await cvRepo.listByUser(userId)).toHaveLength(0);
    expect(await usageQuotaRepo.findByUserIdsAndMonth([userId], monthKey)).toEqual({});

    expect(await pathExists(ownedFilePath)).toBe(false);
    expect(await pathExists(outsideSentinelPath)).toBe(true);
    expect(await fs.readFile(outsideSentinelPath, 'utf8')).toBe('do-not-delete-sentinel');
    expect(await pathExists(nonImageInsidePath)).toBe(true);
    expect(await pathExists(otherUserFilePath)).toBe(true);
    expect(await userRepo.findById(otherUserId)).not.toBeNull();
    expect(await cvRepo.listByUser(otherUserId)).toHaveLength(1);

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', cookies)).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies)).status).toBe(401);
    const loginAfter = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'cascade@example.com', password: 'Password123!' });
    expect(loginAfter.status).toBe(401);
  });

  it('deleteOwnedUploadFiles enforces ownerUserId prefix, safe paths, and case-insensitive extensions', async () => {
    const { rootDir, uploadDir } = await createTempUploadSandbox();
    const ownerId = 'user-123';
    const validFile = path.join(uploadDir, `${ownerId}_CasePhoto_1.JPG`);
    const foreignFile = path.join(uploadDir, 'other-456_CasePhoto_1.JPG');
    const nestedDir = path.join(uploadDir, 'sub');
    const nestedFile = path.join(nestedDir, `${ownerId}_nested.png`);
    await fs.mkdir(nestedDir, { recursive: true });
    await Promise.all([
      fs.writeFile(validFile, 'jpg-bytes'),
      fs.writeFile(foreignFile, 'foreign-bytes'),
      fs.writeFile(nestedFile, 'nested-bytes'),
    ]);

    expect(await deleteOwnedUploadFiles(path.join(rootDir, 'missing'), ownerId, [`/uploads/${ownerId}_a.png`])).toBe(0);
    expect(await deleteOwnedUploadFiles(uploadDir, '../bad', [`/uploads/${ownerId}_CasePhoto_1.JPG`])).toBe(0);
    expect(await deleteOwnedUploadFiles(uploadDir, '', [`/uploads/${ownerId}_CasePhoto_1.JPG`])).toBe(0);

    const deleted = await deleteOwnedUploadFiles(uploadDir, ownerId, [
      `/uploads/${ownerId}_CasePhoto_1.JPG`,
      '/uploads/other-456_CasePhoto_1.JPG',
      `/uploads/sub/${ownerId}_nested.png`,
      `/uploads/${ownerId}_index.html`,
      `http://localhost/uploads/${ownerId}_CasePhoto_1.JPG`,
    ]);
    expect(deleted).toBe(1);
    expect(await pathExists(validFile)).toBe(false);
    expect(await pathExists(foreignFile)).toBe(true);
    expect(await pathExists(nestedFile)).toBe(true);
  });

  it('TC-ACC-010: blocks cross-user IDOR, unscoped files, and still-referenced URLs on DELETE /api/v1/users/me', async () => {
    const { uploadDir } = await createTempUploadSandbox();
    const { app, cvRepo } = createTestHarness(uploadDir);

    const { userId: victimId } = await registerUser(app, { name: 'Victim User', email: 'victim@example.com', password: 'Password123!' });
    const { userId: attackerId, cookies: attackerCookies } = await registerUser(app, { name: 'Attacker User', email: 'attacker@example.com', password: 'Password123!' });

    const victimFilePath = path.join(uploadDir, `${victimId}_headshot.jpg`);
    const unscopedFilePath = path.join(uploadDir, 'unscoped-shared.jpg');
    const referencedFilePath = path.join(uploadDir, `${attackerId}_shared-ref.png`);
    await Promise.all([
      fs.writeFile(victimFilePath, 'victim-headshot-bytes'),
      fs.writeFile(unscopedFilePath, 'shared-file-bytes'),
      fs.writeFile(referencedFilePath, 'still-referenced-bytes'),
    ]);

    const attackerUrls = [
      `/uploads/${victimId}_headshot.jpg`,
      '/uploads/unscoped-shared.jpg',
      `/uploads/${attackerId}_shared-ref.png`,
    ];
    for (const [idx, photoUrl] of attackerUrls.entries()) {
      await createCvWithPhoto(cvRepo, attackerId, `Attacker CV ${idx + 1}`, photoUrl);
    }
    await createCvWithPhoto(cvRepo, victimId, 'Victim Shared Ref CV', `/uploads/${attackerId}_shared-ref.png`);

    const res = await request(app).delete('/api/v1/users/me').set('Cookie', attackerCookies).send({ password: 'Password123!' });
    expect(res.status).toBe(200);
    expect(DeleteAccountResponseSchema.parse(res.body.data)).toEqual({
      deleted: true,
      userId: attackerId,
      deletedCvsCount: 3,
      deletedQuotasCount: 0,
      deletedPhotoFilesCount: 0,
    });
    expect(await pathExists(victimFilePath)).toBe(true);
    expect(await pathExists(unscopedFilePath)).toBe(true);
    expect(await pathExists(referencedFilePath)).toBe(true);
  });

  it('TC-UPL-009: sweeps unreferenced canonical owner orphans alongside CV-referenced photos on DELETE /api/v1/users/me', async () => {
    const { uploadDir } = await createTempUploadSandbox();
    const { app, cvRepo } = createTestHarness(uploadDir);

    const { userId, cookies } = await registerUser(app, {
      name: 'Orphan Sweeper',
      email: 'orphan-sweeper@example.com',
      password: 'Password123!',
    });
    const { userId: otherUserId } = await registerUser(app, {
      name: 'Other Owner',
      email: 'other-owner@example.com',
      password: 'Password123!',
    });

    const cvPhotoName = `${userId}_550e8400-e29b-41d4-a716-446655440001.png`;
    const orphanPhotoName = `${userId}_550e8400-e29b-41d4-a716-446655440002.webp`;
    const stillReferencedName = `${userId}_550e8400-e29b-41d4-a716-446655440003.jpg`;
    const otherUserPhotoName = `${otherUserId}_550e8400-e29b-41d4-a716-446655440004.png`;

    await Promise.all([
      fs.writeFile(path.join(uploadDir, cvPhotoName), 'cv-photo-bytes'),
      fs.writeFile(path.join(uploadDir, orphanPhotoName), 'orphan-bytes'),
      fs.writeFile(path.join(uploadDir, stillReferencedName), 'referenced-bytes'),
      fs.writeFile(path.join(uploadDir, otherUserPhotoName), 'other-user-bytes'),
    ]);

    await createCvWithPhoto(cvRepo, userId, 'Owned CV', `/uploads/${cvPhotoName}`);
    await createCvWithPhoto(cvRepo, otherUserId, 'Other Ref CV', `/uploads/${stillReferencedName}`);

    const res = await request(app)
      .delete('/api/v1/users/me')
      .set('Cookie', cookies)
      .send({ password: 'Password123!' });

    expect(res.status).toBe(200);
    expect(DeleteAccountResponseSchema.parse(res.body.data)).toEqual({
      deleted: true,
      userId,
      deletedCvsCount: 1,
      deletedQuotasCount: 0,
      deletedPhotoFilesCount: 2,
    });

    expect(await pathExists(path.join(uploadDir, cvPhotoName))).toBe(false);
    expect(await pathExists(path.join(uploadDir, orphanPhotoName))).toBe(false);
    expect(await pathExists(path.join(uploadDir, stillReferencedName))).toBe(true);
    expect(await pathExists(path.join(uploadDir, otherUserPhotoName))).toBe(true);
  });

  it('completes DELETE /api/v1/users/me cleanly with deletedPhotoFilesCount: 0 when post-commit photo cleanup fails (ENOTDIR)', async () => {
    const { rootDir } = await createTempUploadSandbox();
    const fileAsUploadDir = path.join(rootDir, 'not-a-directory');
    await fs.writeFile(fileAsUploadDir, 'regular-file-blocking-readdir');

    const { app, userRepo, cvRepo, usageQuotaRepo } = createTestHarness(fileAsUploadDir);
    const { userId, cookies } = await registerUser(app, {
      name: 'Cleanup Failure User',
      email: 'cleanup-fail@example.com',
      password: 'Password123!',
    });

    await createCvWithPhoto(
      cvRepo,
      userId,
      'User CV',
      `/uploads/${userId}_550e8400-e29b-41d4-a716-446655440010.png`,
    );
    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({
      userId,
      monthKey,
      pdfExportCount: 1,
      aiSummaryCount: 0,
      aiBulletsCount: 0,
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const deleteRes = await request(app)
        .delete('/api/v1/users/me')
        .set('Cookie', cookies)
        .send({ password: 'Password123!' });

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
      expect(DeleteAccountResponseSchema.parse(deleteRes.body.data)).toEqual({
        deleted: true,
        userId,
        deletedCvsCount: 1,
        deletedQuotasCount: 1,
        deletedPhotoFilesCount: 0,
      });

      const clearedCookies = extractCookies(deleteRes.headers['set-cookie']);
      expect(hasClearedCookie(clearedCookies, ACCESS_COOKIE_NAME)).toBe(true);
      expect(hasClearedCookie(clearedCookies, REFRESH_COOKIE_NAME)).toBe(true);

      expect(warnSpy).toHaveBeenCalledWith(
        '[accountService] Post-delete photo cleanup failed',
        { code: 'ENOTDIR' },
      );
    } finally {
      warnSpy.mockRestore();
    }

    expect(await userRepo.findById(userId)).toBeNull();
    expect(await cvRepo.listByUser(userId)).toHaveLength(0);
    expect(await usageQuotaRepo.findByUserIdsAndMonth([userId], monthKey)).toEqual({});
  });
});
