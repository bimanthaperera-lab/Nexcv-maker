import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { CV_PHOTO_FIELD_NAME, createEmptyCvContent } from '@nexcv/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

const tempDirs: string[] = [];

async function createTempUploadDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcv-cvs-uploads-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

function createHarness(uploadDir?: string) {
  const env = parseEnv({
    NODE_ENV: 'test',
    ...(uploadDir ? { UPLOAD_DIR: uploadDir } : {}),
  });
  const cvRepo = new InMemoryCvRepository();
  const app = createApp(env, {
    userRepo: new InMemoryUserRepository(),
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo,
    bypassDbCheck: true,
  });
  return { app, cvRepo };
}

async function pathExists(targetPath: string): Promise<boolean> {
  return fs
    .access(targetPath)
    .then(() => true)
    .catch(() => false);
}

async function uploadUserPhoto(
  app: ReturnType<typeof createApp>,
  cookies: string[],
  bytes: Buffer,
  filename: string,
  contentType: string,
): Promise<{ filename: string; photoUrl: string }> {
  const res = await request(app)
    .post('/api/v1/uploads/photo')
    .set('Cookie', cookies)
    .attach(CV_PHOTO_FIELD_NAME, bytes, { filename, contentType });
  expect(res.status).toBe(201);
  return res.body.data as { filename: string; photoUrl: string };
}

function getCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  email: string,
): Promise<string[]> {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Studio User',
    email,
    password: 'Password123!',
  });
  return getCookies(res.headers['set-cookie']);
}

describe('CV CRUD & Ownership Enforcement (/api/v1/cvs)', () => {
  it('requires authentication for all CV endpoints', async () => {
    const { app } = createHarness();
    const res = await request(app).get('/api/v1/cvs');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('supports create, list, get, update, duplicate, and delete for the owning user', async () => {
    const { app } = createHarness();
    const cookies = await registerUser(app, 'owner@example.com');

    const created = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', cookies)
      .send({
        title: 'Senior Backend Engineer',
        templateSlug: null,
      });
    expect(created.status).toBe(201);
    const cvId = created.body.data.id as string;
    expect(created.body.data.title).toBe('Senior Backend Engineer');
    expect(created.body.data.templateSlug).toBeNull();

    const updated = await request(app)
      .patch(`/api/v1/cvs/${cvId}`)
      .set('Cookie', cookies)
      .send({
        title: 'Staff MERN Engineer',
        design: {
          accentColor: '#0F766E',
          hiddenSections: ['personal', 'references'],
          sectionOrder: ['summary', 'experience'],
        },
        content: {
          personal: {
            fullName: 'Dinithi Jayawardena',
            email: 'dinithi@example.com',
          },
          projects: [
            {
              id: 'proj-original-1',
              name: 'NexCV Studio',
              technologies: ['TypeScript', 'MongoDB'],
            },
          ],
        },
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe('Staff MERN Engineer');
    // Personal is always pinned first and cannot be hidden
    expect(updated.body.data.design.sectionOrder[0]).toBe('personal');
    expect(updated.body.data.design.hiddenSections).toEqual(['references']);
    expect(updated.body.data.content.personal.fullName).toBe('Dinithi Jayawardena');

    // Partial content.personal PATCH preserves omitted personal fields
    const partialPersonal = await request(app)
      .patch(`/api/v1/cvs/${cvId}`)
      .set('Cookie', cookies)
      .send({
        content: {
          personal: {
            headline: 'Principal Engineer',
          },
        },
      });
    expect(partialPersonal.status).toBe(200);
    expect(partialPersonal.body.data.content.personal.headline).toBe('Principal Engineer');
    expect(partialPersonal.body.data.content.personal.fullName).toBe('Dinithi Jayawardena');
    expect(partialPersonal.body.data.content.personal.email).toBe('dinithi@example.com');

    // Duplicate generates fresh nested IDs
    const dup = await request(app)
      .post(`/api/v1/cvs/${cvId}/duplicate`)
      .set('Cookie', cookies);
    expect(dup.status).toBe(201);
    expect(dup.body.data.title).toBe('Staff MERN Engineer (Copy)');
    expect(dup.body.data.content.projects[0].id).not.toBe('proj-original-1');

    const list = await request(app).get('/api/v1/cvs').set('Cookie', cookies);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);

    // Invalid ID returns 400 BAD_REQUEST
    const invalid = await request(app)
      .get('/api/v1/cvs/not-a-valid-object-id')
      .set('Cookie', cookies);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('BAD_REQUEST');

    const del = await request(app)
      .delete(`/api/v1/cvs/${cvId}`)
      .set('Cookie', cookies);
    expect(del.status).toBe(200);
    expect(del.body.data.deleted).toBe(true);
  });

  it('prevents cross-user IDOR across read, update, duplicate, delete, and list', async () => {
    const { app } = createHarness();
    const userACookies = await registerUser(app, 'alice@example.com');
    const userBCookies = await registerUser(app, 'bob@example.com');

    const created = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', userACookies)
      .send({ title: 'Alice Private Resume' });
    expect(created.status).toBe(201);
    const aliceCvId = created.body.data.id as string;

    // Bob's list must NOT include Alice's CV
    const bobList = await request(app).get('/api/v1/cvs').set('Cookie', userBCookies);
    expect(bobList.status).toBe(200);
    expect(bobList.body.data).toHaveLength(0);

    // Bob cannot GET, PATCH, DUPLICATE, or DELETE Alice's CV
    const bobGet = await request(app)
      .get(`/api/v1/cvs/${aliceCvId}`)
      .set('Cookie', userBCookies);
    expect(bobGet.status).toBe(404);

    const bobPatch = await request(app)
      .patch(`/api/v1/cvs/${aliceCvId}`)
      .set('Cookie', userBCookies)
      .send({ title: 'Hacked Title' });
    expect(bobPatch.status).toBe(404);

    const bobDup = await request(app)
      .post(`/api/v1/cvs/${aliceCvId}/duplicate`)
      .set('Cookie', userBCookies);
    expect(bobDup.status).toBe(404);

    const bobDel = await request(app)
      .delete(`/api/v1/cvs/${aliceCvId}`)
      .set('Cookie', userBCookies);
    expect(bobDel.status).toBe(404);

    // Verify Alice's CV is completely untouched
    const aliceGet = await request(app)
      .get(`/api/v1/cvs/${aliceCvId}`)
      .set('Cookie', userACookies);
    expect(aliceGet.status).toBe(200);
    expect(aliceGet.body.data.title).toBe('Alice Private Resume');
  });

  it('TC-UPL-009: removes previous photo on PATCH replace and keeps the new photo', async () => {
    const uploadDir = await createTempUploadDir();
    const { app } = createHarness(uploadDir);
    const cookies = await registerUser(app, 'replace-photo@example.com');

    const first = await uploadUserPhoto(app, cookies, VALID_PNG, 'first.png', 'image/png');
    const second = await uploadUserPhoto(app, cookies, VALID_JPEG, 'second.jpg', 'image/jpeg');

    const created = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', cookies)
      .send({
        title: 'Photo Resume',
        content: {
          ...createEmptyCvContent(),
          personal: { ...createEmptyCvContent().personal, photoUrl: first.photoUrl },
        },
      });
    expect(created.status).toBe(201);
    const cvId = created.body.data.id as string;

    const replaced = await request(app)
      .patch(`/api/v1/cvs/${cvId}`)
      .set('Cookie', cookies)
      .send({ content: { personal: { photoUrl: second.photoUrl } } });
    expect(replaced.status).toBe(200);
    expect(replaced.body.data.content.personal.photoUrl).toBe(second.photoUrl);

    expect(await pathExists(path.join(uploadDir, first.filename))).toBe(false);
    expect(await pathExists(path.join(uploadDir, second.filename))).toBe(true);
  });

  it('TC-UPL-009: preserves previous photo on PATCH replace when a duplicated CV still references it', async () => {
    const uploadDir = await createTempUploadDir();
    const { app } = createHarness(uploadDir);
    const cookies = await registerUser(app, 'dup-replace@example.com');

    const first = await uploadUserPhoto(app, cookies, VALID_PNG, 'shared.png', 'image/png');
    const second = await uploadUserPhoto(app, cookies, VALID_JPEG, 'next.jpg', 'image/jpeg');

    const created = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', cookies)
      .send({
        title: 'Original Shared CV',
        content: {
          ...createEmptyCvContent(),
          personal: { ...createEmptyCvContent().personal, photoUrl: first.photoUrl },
        },
      });
    expect(created.status).toBe(201);
    const cvId = created.body.data.id as string;

    const dup = await request(app)
      .post(`/api/v1/cvs/${cvId}/duplicate`)
      .set('Cookie', cookies);
    expect(dup.status).toBe(201);

    const replaced = await request(app)
      .patch(`/api/v1/cvs/${cvId}`)
      .set('Cookie', cookies)
      .send({ content: { personal: { photoUrl: second.photoUrl } } });
    expect(replaced.status).toBe(200);

    expect(await pathExists(path.join(uploadDir, first.filename))).toBe(true);
    expect(await pathExists(path.join(uploadDir, second.filename))).toBe(true);
  });

  it('TC-UPL-009: removes unreferenced photo when personal.photoUrl is cleared to empty string via PATCH', async () => {
    const uploadDir = await createTempUploadDir();
    const { app } = createHarness(uploadDir);
    const cookies = await registerUser(app, 'clear-photo@example.com');

    const uploaded = await uploadUserPhoto(app, cookies, VALID_PNG, 'clear.png', 'image/png');

    const created = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', cookies)
      .send({
        title: 'Clearable Photo CV',
        content: {
          ...createEmptyCvContent(),
          personal: { ...createEmptyCvContent().personal, photoUrl: uploaded.photoUrl },
        },
      });
    expect(created.status).toBe(201);
    const cvId = created.body.data.id as string;

    const cleared = await request(app)
      .patch(`/api/v1/cvs/${cvId}`)
      .set('Cookie', cookies)
      .send({ content: { personal: { photoUrl: '' } } });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.content.personal.photoUrl).toBe('');
    expect(await pathExists(path.join(uploadDir, uploaded.filename))).toBe(false);
  });

  it('TC-UPL-009: DELETE /api/v1/cvs/:id removes owned photo when unreferenced and preserves it while referenced by duplicate CV', async () => {
    const uploadDir = await createTempUploadDir();
    const { app } = createHarness(uploadDir);
    const cookies = await registerUser(app, 'delete-cv-photo@example.com');

    const uploaded = await uploadUserPhoto(app, cookies, VALID_PNG, 'del.png', 'image/png');
    const created = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', cookies)
      .send({
        title: 'Primary CV',
        content: {
          ...createEmptyCvContent(),
          personal: { ...createEmptyCvContent().personal, photoUrl: uploaded.photoUrl },
        },
      });
    expect(created.status).toBe(201);
    const cv1Id = created.body.data.id as string;

    const dup = await request(app)
      .post(`/api/v1/cvs/${cv1Id}/duplicate`)
      .set('Cookie', cookies);
    expect(dup.status).toBe(201);
    const cv2Id = dup.body.data.id as string;

    // Delete first CV -> duplicate still references photo, so file stays
    const delFirst = await request(app)
      .delete(`/api/v1/cvs/${cv1Id}`)
      .set('Cookie', cookies);
    expect(delFirst.status).toBe(200);
    expect(await pathExists(path.join(uploadDir, uploaded.filename))).toBe(true);

    // Delete duplicate CV -> no CV references photo, so file is removed
    const delSecond = await request(app)
      .delete(`/api/v1/cvs/${cv2Id}`)
      .set('Cookie', cookies);
    expect(delSecond.status).toBe(200);
    expect(await pathExists(path.join(uploadDir, uploaded.filename))).toBe(false);
  });

  it('TC-UPL-009: blocks cross-user /uploads photoUrl (403) and traversal/invalid upload paths (400) on POST and PATCH while allowing external https URLs', async () => {
    const uploadDir = await createTempUploadDir();
    const { app } = createHarness(uploadDir);
    const userACookies = await registerUser(app, 'photo-owner@example.com');
    const userBCookies = await registerUser(app, 'photo-attacker@example.com');

    const photoA = await uploadUserPhoto(app, userACookies, VALID_PNG, 'a.png', 'image/png');

    // User B cannot create a CV pointing to User A's uploaded photo
    const postForeign = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', userBCookies)
      .send({
        title: 'Spoofed CV',
        content: {
          ...createEmptyCvContent(),
          personal: { ...createEmptyCvContent().personal, photoUrl: photoA.photoUrl },
        },
      });
    expect(postForeign.status).toBe(403);
    expect(postForeign.body.error.code).toBe('FORBIDDEN');

    // User B creates a valid CV with external HTTPS URL
    const validCreate = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', userBCookies)
      .send({
        title: 'Legit CV',
        content: {
          ...createEmptyCvContent(),
          personal: {
            ...createEmptyCvContent().personal,
            photoUrl: 'https://cdn.example.com/avatar.png',
          },
        },
      });
    expect(validCreate.status).toBe(201);
    const bobCvId = validCreate.body.data.id as string;

    // User B cannot PATCH to User A's uploaded photo
    const patchForeign = await request(app)
      .patch(`/api/v1/cvs/${bobCvId}`)
      .set('Cookie', userBCookies)
      .send({ content: { personal: { photoUrl: photoA.photoUrl } } });
    expect(patchForeign.status).toBe(403);
    expect(patchForeign.body.error.code).toBe('FORBIDDEN');

    // Traversal and non-canonical upload paths return 400 on POST and PATCH
    for (const badUrl of [
      '/uploads/../../.env',
      '/uploads/%2e%2e/.env',
      `/api/v1${photoA.photoUrl}`,
      '/uploads/not-a-uuid.png',
      '../secret.png',
    ]) {
      const postBad = await request(app)
        .post('/api/v1/cvs')
        .set('Cookie', userBCookies)
        .send({
          title: 'Bad Path CV',
          content: {
            ...createEmptyCvContent(),
            personal: { ...createEmptyCvContent().personal, photoUrl: badUrl },
          },
        });
      expect(postBad.status).toBe(400);
      expect(postBad.body.error.code).toBe('BAD_REQUEST');

      const patchBad = await request(app)
        .patch(`/api/v1/cvs/${bobCvId}`)
        .set('Cookie', userBCookies)
        .send({ content: { personal: { photoUrl: badUrl } } });
      expect(patchBad.status).toBe(400);
      expect(patchBad.body.error.code).toBe('BAD_REQUEST');
    }

    // User A's photo file remains completely intact
    expect(await pathExists(path.join(uploadDir, photoA.filename))).toBe(true);
  });

  it('enforces a strict photoUrl allowlist on POST and PATCH /api/v1/cvs', async () => {
    const uploadDir = await createTempUploadDir();
    const { app } = createHarness(uploadDir);
    const ownerCookies = await registerUser(app, 'allowlist-owner@example.com');
    const attackerCookies = await registerUser(app, 'allowlist-attacker@example.com');

    const victimPhoto = await uploadUserPhoto(app, ownerCookies, VALID_PNG, 'victim.png', 'image/png');
    const attackerPhoto = await uploadUserPhoto(app, attackerCookies, VALID_JPEG, 'own.jpg', 'image/jpeg');

    // Valid external https URL and owned canonical /uploads/ URL succeed
    const validHttpsCreate = await request(app)
      .post('/api/v1/cvs')
      .set('Cookie', attackerCookies)
      .send({
        title: 'Valid HTTPS Photo CV',
        content: {
          ...createEmptyCvContent(),
          personal: {
            ...createEmptyCvContent().personal,
            photoUrl: 'https://example.com/photo.jpg',
          },
        },
      });
    expect(validHttpsCreate.status).toBe(201);
    const cvId = validHttpsCreate.body.data.id as string;

    const validOwnedPatch = await request(app)
      .patch(`/api/v1/cvs/${cvId}`)
      .set('Cookie', attackerCookies)
      .send({
        content: {
          personal: {
            photoUrl: attackerPhoto.photoUrl,
          },
        },
      });
    expect(validOwnedPatch.status).toBe(200);
    expect(validOwnedPatch.body.data.content.personal.photoUrl).toBe(attackerPhoto.photoUrl);

    const rejectedUrls = [
      `./uploads/${victimPhoto.filename}`,
      `api/v1/uploads/${victimPhoto.filename}`,
      'javascript:alert(1)',
      'data:image/svg+xml,<svg onload=alert(1)>',
      'data:application/xhtml+xml,<html/>',
      'file:///etc/passwd',
    ];

    for (const badUrl of rejectedUrls) {
      const postRes = await request(app)
        .post('/api/v1/cvs')
        .set('Cookie', attackerCookies)
        .send({
          title: 'Rejected Photo CV',
          content: {
            ...createEmptyCvContent(),
            personal: {
              ...createEmptyCvContent().personal,
              photoUrl: badUrl,
            },
          },
        });
      expect(postRes.status).toBe(400);
      expect(postRes.body.error.code).toBe('BAD_REQUEST');

      const patchRes = await request(app)
        .patch(`/api/v1/cvs/${cvId}`)
        .set('Cookie', attackerCookies)
        .send({
          content: {
            personal: {
              photoUrl: badUrl,
            },
          },
        });
      expect(patchRes.status).toBe(400);
      expect(patchRes.body.error.code).toBe('BAD_REQUEST');
    }
  });

  it('rejects duplicating a legacy CV with a foreign /uploads photoUrl (403) or invalid photoUrl (400)', async () => {
    const uploadDir = await createTempUploadDir();
    const { app, cvRepo } = createHarness(uploadDir);
    const victimCookies = await registerUser(app, 'legacy-victim@example.com');
    const attackerCookies = await registerUser(app, 'legacy-attacker@example.com');

    const victimPhoto = await uploadUserPhoto(app, victimCookies, VALID_PNG, 'victim.png', 'image/png');

    const meRes = await request(app).get('/api/v1/auth/me').set('Cookie', attackerCookies);
    expect(meRes.status).toBe(200);
    const attackerId = meRes.body.data.user.id as string;

    const foreignContent = createEmptyCvContent();
    foreignContent.personal.photoUrl = victimPhoto.photoUrl;
    const legacyForeignCv = await cvRepo.create({
      userId: attackerId,
      title: 'Legacy Foreign Photo CV',
      templateSlug: null,
      design: (await request(app)
        .post('/api/v1/cvs')
        .set('Cookie', attackerCookies)
        .send({ title: 'Seed Design' })).body.data.design,
      content: foreignContent,
    });

    const invalidContent = createEmptyCvContent();
    invalidContent.personal.photoUrl = 'file:///etc/passwd';
    const legacyInvalidCv = await cvRepo.create({
      userId: attackerId,
      title: 'Legacy Invalid Photo CV',
      templateSlug: null,
      design: legacyForeignCv.design,
      content: invalidContent,
    });

    const countBefore = (await cvRepo.listByUser(attackerId)).length;

    const dupForeign = await request(app)
      .post(`/api/v1/cvs/${legacyForeignCv.id}/duplicate`)
      .set('Cookie', attackerCookies);
    expect(dupForeign.status).toBe(403);
    expect(dupForeign.body.error.code).toBe('FORBIDDEN');

    const dupInvalid = await request(app)
      .post(`/api/v1/cvs/${legacyInvalidCv.id}/duplicate`)
      .set('Cookie', attackerCookies);
    expect(dupInvalid.status).toBe(400);
    expect(dupInvalid.body.error.code).toBe('BAD_REQUEST');

    expect((await cvRepo.listByUser(attackerId)).length).toBe(countBefore);
  });
});
