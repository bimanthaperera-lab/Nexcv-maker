import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  AdminDeleteUserResponseSchema,
  AdminResetQuotaResponseSchema,
  AdminRevokeSessionsResponseSchema,
  AdminUserSummarySchema,
  CV_PHOTO_FIELD_NAME,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '@nexcv/shared';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { getCurrentUtcMonthKey } from '../src/repositories/usageQuotaRepository.js';
import { AdminUsersService } from '../src/services/adminUsersService.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUsageQuotaRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

const MISSING_ID = '507f1f77bcf86cd799439011';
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
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nexcv-admin-users-uploads-'));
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

const pathExists = async (targetPath: string): Promise<boolean> =>
  fs.access(targetPath).then(() => true).catch(() => false);

function createHarness(uploadDir?: string) {
  const env = parseEnv({
    NODE_ENV: 'test',
    ...(uploadDir ? { UPLOAD_DIR: uploadDir } : {}),
  });
  const userRepo = new InMemoryUserRepository();
  const templateRepo = new InMemoryTemplateRepository();
  const cvRepo = new InMemoryCvRepository();
  const usageQuotaRepo = new InMemoryUsageQuotaRepository();
  const app = createApp(env, { userRepo, templateRepo, cvRepo, usageQuotaRepo, bypassDbCheck: true });
  const service = new AdminUsersService({ userRepo, cvRepo, usageQuotaRepo });
  return { app, service, userRepo, cvRepo, usageQuotaRepo };
}

const getCookies = (h: string | string[] | undefined): string[] => (!h ? [] : Array.isArray(h) ? h : [h]);

async function registerUser(app: ReturnType<typeof createApp>, name: string, email: string) {
  const res = await request(app).post('/api/v1/auth/register').send({ name, email, password: 'Password123!' });
  return { userId: res.body.data.user.id as string, cookies: getCookies(res.headers['set-cookie']) };
}

async function createAdmin(app: ReturnType<typeof createApp>, userRepo: InMemoryUserRepository, email = 'admin@example.com') {
  const reg = await registerUser(app, 'Primary Admin', email);
  userRepo.promoteToAdmin(reg.userId);
  const login = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123!' });
  return { userId: reg.userId, cookies: getCookies(login.headers['set-cookie']) };
}

const seedCv = (cvRepo: InMemoryCvRepository, userId: string, title: string) =>
  cvRepo.create({ userId, title, templateSlug: null, design: createDefaultCvDesign(), content: createEmptyCvContent() });

describe('Admin User Management API (/api/v1/admin/users)', () => {
  it('rejects unauthenticated guests (401) and non-admin users (403) across all endpoints', async () => {
    const { app } = createHarness();
    const member = await registerUser(app, 'Regular User', 'member@example.com');
    const id = member.userId;

    const cases: Array<{ method: 'get' | 'patch' | 'post' | 'delete'; path: string; body?: Record<string, unknown> }> = [
      { method: 'get', path: '/api/v1/admin/users' },
      { method: 'patch', path: `/api/v1/admin/users/${id}`, body: { plan: 'pro' } },
      { method: 'post', path: `/api/v1/admin/users/${id}/suspend`, body: { suspended: true } },
      { method: 'post', path: `/api/v1/admin/users/${id}/revoke-sessions` },
      { method: 'post', path: `/api/v1/admin/users/${id}/reset-quota` },
      { method: 'delete', path: `/api/v1/admin/users/${id}` },
    ];

    for (const c of cases) {
      const gReq = request(app)[c.method](c.path);
      const gRes = c.body ? await gReq.send(c.body) : await gReq;
      expect(gRes.status).toBe(401);
      expect(gRes.body.error.code).toBe('UNAUTHORIZED');

      const mReq = request(app)[c.method](c.path).set('Cookie', member.cookies);
      const mRes = c.body ? await mReq.send(c.body) : await mReq;
      expect(mRes.status).toBe(403);
      expect(mRes.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('lists users with pagination, regex-safe search, filters, batch-joined counts/quotas, and zero sensitive fields', async () => {
    const { app, userRepo, cvRepo, usageQuotaRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const special = await registerUser(app, 'Alice (Ops)', 'a+b.c@example.com');
    await userRepo.updateRoleAndPlan(special.userId, { plan: 'pro' });
    const suspended = await registerUser(app, 'Bob Suspended', 'bob@example.com');
    await userRepo.setSuspended(suspended.userId, true);
    const free = await registerUser(app, 'Charlie Free', 'charlie@example.com');

    await seedCv(cvRepo, special.userId, 'Alice CV 1');
    await seedCv(cvRepo, special.userId, 'Alice CV 2');
    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({ userId: special.userId, monthKey, pdfExportCount: 5, aiSummaryCount: 3, aiBulletsCount: 8 });
    usageQuotaRepo.seedQuota({ userId: free.userId, monthKey: '2020-01', pdfExportCount: 99, aiSummaryCount: 99, aiBulletsCount: 99 });

    const cvBatchSpy = vi.spyOn(cvRepo, 'countByUserIds');
    const quotaBatchSpy = vi.spyOn(usageQuotaRepo, 'findByUserIdsAndMonth');

    const page1 = await request(app).get('/api/v1/admin/users?page=1&limit=2').set('Cookie', admin.cookies);
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.pagination).toEqual({ page: 1, pageSize: 2, totalItems: 4, totalPages: 2 });
    expect(cvBatchSpy).toHaveBeenCalledTimes(1);
    expect(quotaBatchSpy).toHaveBeenCalledTimes(1);

    const allRes = await request(app).get('/api/v1/admin/users?page=1&limit=20').set('Cookie', admin.cookies);
    expect(allRes.status).toBe(200);
    expect(JSON.stringify(allRes.body)).not.toContain('passwordHash');
    expect(JSON.stringify(allRes.body)).not.toContain('tokenVersion');
    const items = allRes.body.data as Array<Record<string, unknown>>;
    for (const item of items) {
      expect(AdminUserSummarySchema.safeParse(item).success).toBe(true);
    }

    expect(items.find((u) => u.id === special.userId)).toMatchObject({
      cvCount: 2,
      currentMonthQuota: { monthKey, pdfExportCount: 5, aiSummaryCount: 3, aiBulletsCount: 8 },
    });
    expect(items.find((u) => u.id === free.userId)).toMatchObject({
      cvCount: 0,
      currentMonthQuota: { monthKey, pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 },
    });

    const searchRes = await request(app).get('/api/v1/admin/users').query({ search: 'a+b.c' }).set('Cookie', admin.cookies);
    expect(searchRes.body.data.map((u: { id: string }) => u.id)).toEqual([special.userId]);

    expect((await request(app).get('/api/v1/admin/users?role=admin').set('Cookie', admin.cookies)).body.data).toHaveLength(1);
    expect((await request(app).get('/api/v1/admin/users?plan=pro').set('Cookie', admin.cookies)).body.data).toHaveLength(1);
    expect((await request(app).get('/api/v1/admin/users?status=suspended').set('Cookie', admin.cookies)).body.data).toHaveLength(1);
    expect((await request(app).get('/api/v1/admin/users?status=active').set('Cookie', admin.cookies)).body.data).toHaveLength(3);
    expect((await request(app).get('/api/v1/admin/users?limit=101').set('Cookie', admin.cookies)).status).toBe(422);
  });

  it('updates role/plan via PATCH /:id, validates inputs, blocks self-demotion & last-active-admin demotion', async () => {
    const { app, service, userRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const member = await registerUser(app, 'Target User', 'target@example.com');

    expect((await request(app).patch(`/api/v1/admin/users/${member.userId}`).set('Cookie', admin.cookies).send({})).status).toBe(422);
    expect((await request(app).patch('/api/v1/admin/users/bad-id').set('Cookie', admin.cookies).send({ plan: 'pro' })).status).toBe(400);
    expect((await request(app).patch(`/api/v1/admin/users/${MISSING_ID}`).set('Cookie', admin.cookies).send({ plan: 'pro' })).status).toBe(404);

    const promoted = await request(app).patch(`/api/v1/admin/users/${member.userId}`).set('Cookie', admin.cookies).send({ role: 'admin', plan: 'pro' });
    expect(promoted.status).toBe(200);
    expect(AdminUserSummarySchema.safeParse(promoted.body.data).success).toBe(true);
    expect(promoted.body.data).toMatchObject({ role: 'admin', plan: 'pro' });

    // Self-demotion blocked even with 2 active admins
    const selfDemote = await request(app).patch(`/api/v1/admin/users/${admin.userId}`).set('Cookie', admin.cookies).send({ role: 'user' });
    expect(selfDemote.status).toBe(400);
    expect(selfDemote.body.error.code).toBe('BAD_REQUEST');

    // Suspend second admin so only 1 active admin remains -> last-active-admin demotion blocked!
    await userRepo.setSuspended(member.userId, true);
    await expect(service.updateUser(member.userId, admin.userId, { role: 'user' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
    });

    // Suspended admin is NOT active, so demoting the suspended admin succeeds
    const demoteSuspended = await request(app).patch(`/api/v1/admin/users/${member.userId}`).set('Cookie', admin.cookies).send({ role: 'user' });
    expect(demoteSuspended.status).toBe(200);
    expect(demoteSuspended.body.data.role).toBe('user');
  });

  it('suspends/unsuspends target, invalidates active session immediately, and blocks self & last-active-admin suspend', async () => {
    const { app, service, userRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const secondAdmin = await registerUser(app, 'Second Admin', 'admin2@example.com');
    userRepo.promoteToAdmin(secondAdmin.userId);
    await userRepo.setSuspended(secondAdmin.userId, true);
    const target = await registerUser(app, 'Suspend Target', 'suspend@example.com');

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', target.cookies)).status).toBe(200);

    // Self-suspend & last-active-admin suspend blocked
    const selfSuspend = await request(app).post(`/api/v1/admin/users/${admin.userId}/suspend`).set('Cookie', admin.cookies).send({ suspended: true });
    expect(selfSuspend.status).toBe(400);
    await expect(service.setUserSuspended(secondAdmin.userId, admin.userId, true)).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
    });

    // Suspend target -> existing access cookie rejected (401), refresh & login rejected (403 Account suspended)
    const suspendRes = await request(app).post(`/api/v1/admin/users/${target.userId}/suspend`).set('Cookie', admin.cookies).send({ suspended: true });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.isSuspended).toBe(true);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', target.cookies)).status).toBe(401);

    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', target.cookies);
    expect(refreshRes.status).toBe(403);
    expect(refreshRes.body.error.message).toBe('Account suspended');

    const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'suspend@example.com', password: 'Password123!' });
    expect(loginRes.status).toBe(403);

    // Unsuspend -> login works again
    const unsuspendRes = await request(app).post(`/api/v1/admin/users/${target.userId}/suspend`).set('Cookie', admin.cookies).send({ suspended: false });
    expect(unsuspendRes.status).toBe(200);
    expect(unsuspendRes.body.data.isSuspended).toBe(false);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'suspend@example.com', password: 'Password123!' })).status).toBe(200);
  });

  it('revokes target sessions by incrementing tokenVersion and invalidating access cookies (401)', async () => {
    const { app, userRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const target = await registerUser(app, 'Session Target', 'sessions@example.com');

    expect((await request(app).post('/api/v1/admin/users/bad-id/revoke-sessions').set('Cookie', admin.cookies)).status).toBe(400);
    expect((await request(app).post(`/api/v1/admin/users/${MISSING_ID}/revoke-sessions`).set('Cookie', admin.cookies)).status).toBe(404);

    const res = await request(app).post(`/api/v1/admin/users/${target.userId}/revoke-sessions`).set('Cookie', admin.cookies);
    expect(res.status).toBe(200);
    expect(AdminRevokeSessionsResponseSchema.safeParse(res.body.data).success).toBe(true);
    expect(res.body.data).toEqual({ userId: target.userId, revoked: true, tokenVersion: 1 });
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', target.cookies)).status).toBe(401);
  });

  it('resets current-month quota counters to zero via POST /:id/reset-quota', async () => {
    const { app, userRepo, usageQuotaRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const target = await registerUser(app, 'Quota Target', 'quota@example.com');
    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({ userId: target.userId, monthKey, pdfExportCount: 12, aiSummaryCount: 6, aiBulletsCount: 15 });

    const res = await request(app).post(`/api/v1/admin/users/${target.userId}/reset-quota`).set('Cookie', admin.cookies);
    expect(res.status).toBe(200);
    expect(AdminResetQuotaResponseSchema.safeParse(res.body.data).success).toBe(true);
    expect(res.body.data).toEqual({
      userId: target.userId,
      quota: { monthKey, pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 },
    });
  });

  it('TC-ADM-020: rejects DELETE /api/v1/admin/users/:id for an active non-self user while keeping user, CVs, and quotas intact', async () => {
    const { app, userRepo, cvRepo, usageQuotaRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const activeTarget = await registerUser(app, 'Active Target', 'active-target@example.com');

    await seedCv(cvRepo, activeTarget.userId, 'Active Target CV 1');
    await seedCv(cvRepo, activeTarget.userId, 'Active Target CV 2');
    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({
      userId: activeTarget.userId,
      monthKey,
      pdfExportCount: 3,
      aiSummaryCount: 2,
      aiBulletsCount: 4,
    });

    const res = await request(app)
      .delete(`/api/v1/admin/users/${activeTarget.userId}`)
      .set('Cookie', admin.cookies);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toBe('Suspend this account before deleting it permanently');

    const storedUser = await userRepo.findById(activeTarget.userId);
    expect(storedUser).not.toBeNull();
    expect(storedUser?.isSuspended).toBe(false);
    expect(await cvRepo.listByUser(activeTarget.userId)).toHaveLength(2);
    const quotas = await usageQuotaRepo.findByUserIdsAndMonth([activeTarget.userId], monthKey);
    expect(quotas[activeTarget.userId]).toMatchObject({
      pdfExportCount: 3,
      aiSummaryCount: 2,
      aiBulletsCount: 4,
    });
  });

  it('TC-ADM-021: deletes suspended user first then cascades CVs & quotas, blocking self-delete and last-active-admin delete', async () => {
    const { app, service, userRepo, cvRepo, usageQuotaRepo } = createHarness();
    const admin = await createAdmin(app, userRepo);
    const suspendedAdmin = await registerUser(app, 'Suspended Admin', 'admin-s@example.com');
    userRepo.promoteToAdmin(suspendedAdmin.userId);
    await userRepo.setSuspended(suspendedAdmin.userId, true);
    const target = await registerUser(app, 'Delete Target', 'delete-me@example.com');
    const bystander = await registerUser(app, 'Bystander', 'stay@example.com');

    // Self-delete & last-active-admin delete blocked before suspend-before-delete guard
    const selfDeleteRes = await request(app)
      .delete(`/api/v1/admin/users/${admin.userId}`)
      .set('Cookie', admin.cookies);
    expect(selfDeleteRes.status).toBe(400);
    expect(selfDeleteRes.body.error.code).toBe('BAD_REQUEST');
    expect(selfDeleteRes.body.error.message).toBe('You cannot delete your own account');

    await expect(service.deleteUser(suspendedAdmin.userId, admin.userId)).rejects.toMatchObject({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Cannot delete the last active administrator',
    });

    await seedCv(cvRepo, target.userId, 'Target CV 1');
    await seedCv(cvRepo, target.userId, 'Target CV 2');
    await seedCv(cvRepo, bystander.userId, 'Bystander CV');
    const monthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({ userId: target.userId, monthKey, pdfExportCount: 2, aiSummaryCount: 1, aiBulletsCount: 3 });
    usageQuotaRepo.seedQuota({ userId: target.userId, monthKey: '2025-01', pdfExportCount: 4, aiSummaryCount: 2, aiBulletsCount: 1 });
    usageQuotaRepo.seedQuota({ userId: bystander.userId, monthKey, pdfExportCount: 7, aiSummaryCount: 0, aiBulletsCount: 0 });

    const suspendRes = await request(app)
      .post(`/api/v1/admin/users/${target.userId}/suspend`)
      .set('Cookie', admin.cookies)
      .send({ suspended: true });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.isSuspended).toBe(true);

    const callOrder: string[] = [];
    const origDeleteUser = userRepo.deleteById.bind(userRepo);
    const origDeleteCvs = cvRepo.deleteManyByUserId.bind(cvRepo);
    const origDeleteQuotas = usageQuotaRepo.deleteManyByUserId.bind(usageQuotaRepo);
    vi.spyOn(userRepo, 'deleteById').mockImplementation(async (id) => {
      callOrder.push('user');
      return origDeleteUser(id);
    });
    vi.spyOn(cvRepo, 'deleteManyByUserId').mockImplementation(async (id) => {
      callOrder.push('cv');
      return origDeleteCvs(id);
    });
    vi.spyOn(usageQuotaRepo, 'deleteManyByUserId').mockImplementation(async (id) => {
      callOrder.push('quota');
      return origDeleteQuotas(id);
    });

    const res = await request(app).delete(`/api/v1/admin/users/${target.userId}`).set('Cookie', admin.cookies);
    expect(res.status).toBe(200);
    expect(AdminDeleteUserResponseSchema.safeParse(res.body.data).success).toBe(true);
    expect(res.body.data).toEqual({ deleted: true, userId: target.userId, deletedCvsCount: 2, deletedQuotasCount: 2 });
    expect(callOrder[0]).toBe('user');
    expect(await userRepo.findById(target.userId)).toBeNull();
    expect(await cvRepo.listByUser(target.userId)).toHaveLength(0);
    expect(await cvRepo.listByUser(bystander.userId)).toHaveLength(1);
    const targetQuotasAfter = await usageQuotaRepo.findByUserIdsAndMonth([target.userId], monthKey);
    expect(targetQuotasAfter[target.userId]).toBeUndefined();
    const bystanderQuotasAfter = await usageQuotaRepo.findByUserIdsAndMonth([bystander.userId], monthKey);
    expect(bystanderQuotasAfter[bystander.userId]).toMatchObject({ pdfExportCount: 7 });
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', target.cookies)).status).toBe(401);
  });

  it('TC-UPL-009: DELETE /api/v1/admin/users/:id removes target CV photos and unreferenced canonical orphans while keeping bystander photos and response shape intact', async () => {
    const uploadDir = await createTempUploadDir();
    const { app, userRepo, cvRepo } = createHarness(uploadDir);
    const admin = await createAdmin(app, userRepo);
    const target = await registerUser(app, 'Photo Target', 'photo-target@example.com');
    const bystander = await registerUser(app, 'Photo Bystander', 'photo-bystander@example.com');

    const targetCvPhotoRes = await request(app)
      .post('/api/v1/uploads/photo')
      .set('Cookie', target.cookies)
      .attach(CV_PHOTO_FIELD_NAME, VALID_PNG, { filename: 'cv-photo.png', contentType: 'image/png' });
    expect(targetCvPhotoRes.status).toBe(201);
    const targetCvPhoto = targetCvPhotoRes.body.data as { filename: string; photoUrl: string };

    // Upload a second photo for target that is NEVER saved to any CV (unreferenced canonical orphan)
    const targetOrphanRes = await request(app)
      .post('/api/v1/uploads/photo')
      .set('Cookie', target.cookies)
      .attach(CV_PHOTO_FIELD_NAME, VALID_JPEG, { filename: 'orphan.jpg', contentType: 'image/jpeg' });
    expect(targetOrphanRes.status).toBe(201);
    const targetOrphan = targetOrphanRes.body.data as { filename: string; photoUrl: string };

    // Upload a photo for bystander
    const bystanderPhotoRes = await request(app)
      .post('/api/v1/uploads/photo')
      .set('Cookie', bystander.cookies)
      .attach(CV_PHOTO_FIELD_NAME, VALID_PNG, { filename: 'bystander.png', contentType: 'image/png' });
    expect(bystanderPhotoRes.status).toBe(201);
    const bystanderPhoto = bystanderPhotoRes.body.data as { filename: string; photoUrl: string };

    const targetContent = createEmptyCvContent();
    targetContent.personal.photoUrl = targetCvPhoto.photoUrl;
    await cvRepo.create({
      userId: target.userId,
      title: 'Target Photo CV',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: targetContent,
    });

    const bystanderContent = createEmptyCvContent();
    bystanderContent.personal.photoUrl = bystanderPhoto.photoUrl;
    await cvRepo.create({
      userId: bystander.userId,
      title: 'Bystander Photo CV',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: bystanderContent,
    });

    const suspendRes = await request(app)
      .post(`/api/v1/admin/users/${target.userId}/suspend`)
      .set('Cookie', admin.cookies)
      .send({ suspended: true });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.isSuspended).toBe(true);

    const res = await request(app)
      .delete(`/api/v1/admin/users/${target.userId}`)
      .set('Cookie', admin.cookies);

    expect(res.status).toBe(200);
    expect(AdminDeleteUserResponseSchema.safeParse(res.body.data).success).toBe(true);
    expect(res.body.data).toEqual({
      deleted: true,
      userId: target.userId,
      deletedCvsCount: 1,
      deletedQuotasCount: 0,
    });

    expect(await pathExists(path.join(uploadDir, targetCvPhoto.filename))).toBe(false);
    expect(await pathExists(path.join(uploadDir, targetOrphan.filename))).toBe(false);
    expect(await pathExists(path.join(uploadDir, bystanderPhoto.filename))).toBe(true);
  });
});
