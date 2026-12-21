import {
  AccountQuotaSummaryResponseSchema,
  PLAN_MONTHLY_LIMITS,
  UpdateAccountResponseSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '@nexcv/shared';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { getCurrentUtcMonthKey } from '../src/repositories/usageQuotaRepository.js';
import { AccountService } from '../src/services/accountService.js';
import { ACCESS_COOKIE_NAME } from '../src/utils/jwt.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUsageQuotaRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

function createTestHarness() {
  const env = parseEnv({ NODE_ENV: 'test' });
  const userRepo = new InMemoryUserRepository();
  const cvRepo = new InMemoryCvRepository();
  const usageQuotaRepo = new InMemoryUsageQuotaRepository();
  const app = createApp(env, {
    userRepo,
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo,
    usageQuotaRepo,
    bypassDbCheck: true,
  });
  return { app, userRepo, cvRepo, usageQuotaRepo, env };
}

function extractCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  input: { name: string; email: string; password: string },
) {
  const res = await request(app).post('/api/v1/auth/register').send(input);
  expect(res.status).toBe(201);
  return {
    userId: res.body.data.user.id as string,
    cookies: extractCookies(res.headers['set-cookie']),
  };
}

describe('Account API (/api/v1/users)', () => {
  it('TC-ACC-001: rejects unauthenticated guests with 401 and suspended users with 403', async () => {
    const { app, userRepo, usageQuotaRepo, env } = createTestHarness();

    const guestGet = await request(app).get('/api/v1/users/me');
    expect(guestGet.status).toBe(401);
    expect(guestGet.body.error.code).toBe('UNAUTHORIZED');

    const guestPatch = await request(app)
      .patch('/api/v1/users/me')
      .send({ name: 'Guest Name' });
    expect(guestPatch.status).toBe(401);
    expect(guestPatch.body.error.code).toBe('UNAUTHORIZED');

    const { userId } = await registerUser(app, {
      name: 'Suspended Member',
      email: 'suspended-acc@example.com',
      password: 'Password123!',
    });
    const suspended = await userRepo.setSuspended(userId, true);
    expect(suspended?.isSuspended).toBe(true);

    const matchingTvToken = jwt.sign(
      { sub: userId, role: 'user', plan: 'free', tv: suspended?.tokenVersion ?? 1, typ: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m', algorithm: 'HS256' },
    );

    const suspendedGet = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', [`${ACCESS_COOKIE_NAME}=${matchingTvToken}`]);
    expect(suspendedGet.status).toBe(403);
    expect(suspendedGet.body.error.code).toBe('FORBIDDEN');

    const suspendedPatch = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', [`${ACCESS_COOKIE_NAME}=${matchingTvToken}`])
      .send({ name: 'Should Not Work' });
    expect(suspendedPatch.status).toBe(403);
    expect(suspendedPatch.body.error.code).toBe('FORBIDDEN');

    // Service-level defense-in-depth for suspended and missing users
    const accountService = new AccountService({ userRepo, usageQuotaRepo });
    await expect(accountService.getAccountSummary(userId)).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
    });
    await expect(
      accountService.getAccountSummary('507f1f77bcf86cd799439011'),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
    await expect(
      accountService.updateDisplayName('507f1f77bcf86cd799439011', { name: 'Missing' }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  });

  it('TC-ACC-002: returns user profile without passwordHash, zero-default and populated current-month quota, and plan limits', async () => {
    const { app, userRepo, usageQuotaRepo } = createTestHarness();
    const monthKey = getCurrentUtcMonthKey();

    const { userId, cookies } = await registerUser(app, {
      name: 'Nadia Jayawardena',
      email: 'nadia@example.com',
      password: 'Password123!',
    });

    // Zero-default quota for free user
    const initialRes = await request(app).get('/api/v1/users/me').set('Cookie', cookies);
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.success).toBe(true);
    expect(JSON.stringify(initialRes.body)).not.toContain('passwordHash');
    expect(initialRes.body.data.user.passwordHash).toBeUndefined();

    const parsedInitial = AccountQuotaSummaryResponseSchema.parse(initialRes.body.data);
    expect(parsedInitial.user.id).toBe(userId);
    expect(parsedInitial.user.name).toBe('Nadia Jayawardena');
    expect(parsedInitial.user.email).toBe('nadia@example.com');
    expect(parsedInitial.user.plan).toBe('free');
    expect(parsedInitial.quota).toEqual({
      monthKey,
      pdfExportCount: 0,
      aiSummaryCount: 0,
      aiBulletsCount: 0,
      limits: PLAN_MONTHLY_LIMITS.free,
    });

    // Seed current-month quota and an unrelated prior-month quota
    usageQuotaRepo.seedQuota({
      userId,
      monthKey,
      pdfExportCount: 3,
      aiSummaryCount: 7,
      aiBulletsCount: 11,
    });
    usageQuotaRepo.seedQuota({
      userId,
      monthKey: '2020-01',
      pdfExportCount: 99,
      aiSummaryCount: 99,
      aiBulletsCount: 99,
    });

    const populatedRes = await request(app).get('/api/v1/users/me').set('Cookie', cookies);
    expect(populatedRes.status).toBe(200);
    expect(populatedRes.body.data.quota).toEqual({
      monthKey,
      pdfExportCount: 3,
      aiSummaryCount: 7,
      aiBulletsCount: 11,
      limits: PLAN_MONTHLY_LIMITS.free,
    });

    // Upgrade to pro plan and confirm live plan limits update immediately
    await userRepo.updateRoleAndPlan(userId, { plan: 'pro' });
    const proRes = await request(app).get('/api/v1/users/me').set('Cookie', cookies);
    expect(proRes.status).toBe(200);
    expect(proRes.body.data.user.plan).toBe('pro');
    expect(proRes.body.data.quota.limits).toEqual(PLAN_MONTHLY_LIMITS.pro);
    expect(proRes.body.data.quota.pdfExportCount).toBe(3);
  });

  it('TC-ACC-003: trims and persists display name via PATCH /api/v1/users/me', async () => {
    const { app } = createTestHarness();

    const { cookies } = await registerUser(app, {
      name: 'Original Name',
      email: 'rename@example.com',
      password: 'Password123!',
    });

    const patchRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', cookies)
      .send({ name: '  Kavindu Silva  ' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.success).toBe(true);
    expect(JSON.stringify(patchRes.body)).not.toContain('passwordHash');

    const parsedPatch = UpdateAccountResponseSchema.parse(patchRes.body.data);
    expect(parsedPatch.user.name).toBe('Kavindu Silva');

    const usersMe = await request(app).get('/api/v1/users/me').set('Cookie', cookies);
    expect(usersMe.status).toBe(200);
    expect(usersMe.body.data.user.name).toBe('Kavindu Silva');

    const authMe = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(authMe.status).toBe(200);
    expect(authMe.body.data.user.name).toBe('Kavindu Silva');

    // Invalid short/whitespace display name rejected with 422
    const invalidRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', cookies)
      .send({ name: ' A ' });
    expect(invalidRes.status).toBe(422);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('TC-ACC-004: rejects mass-assignment fields with 422 and leaves DB record unchanged', async () => {
    const { app, userRepo } = createTestHarness();

    const { userId, cookies } = await registerUser(app, {
      name: 'Safe User',
      email: 'mass-assign@example.com',
      password: 'Password123!',
    });

    const attackRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', cookies)
      .send({
        name: 'Hack',
        role: 'admin',
        plan: 'pro',
        isSuspended: false,
      });

    expect(attackRes.status).toBe(422);
    expect(attackRes.body.error.code).toBe('VALIDATION_ERROR');

    const stored = await userRepo.findById(userId);
    expect(stored).not.toBeNull();
    expect(stored?.name).toBe('Safe User');
    expect(stored?.role).toBe('user');
    expect(stored?.plan).toBe('free');
    expect(stored?.isSuspended).toBe(false);
  });

  it('supports new UserRepository and CvRepository methods for upcoming account flows', async () => {
    const { app, userRepo, cvRepo } = createTestHarness();

    const { userId } = await registerUser(app, {
      name: 'Repo Check',
      email: 'repo-check@example.com',
      password: 'Password123!',
    });

    // findById stays hash-free while findByIdWithPassword includes passwordHash
    const withoutHash = await userRepo.findById(userId);
    expect(withoutHash?.passwordHash).toBe('');

    const withHash = await userRepo.findByIdWithPassword(userId);
    expect(withHash?.passwordHash.length).toBeGreaterThan(20);

    // updateName modifies only name
    const renamed = await userRepo.updateName(userId, 'Repo Renamed');
    expect(renamed?.name).toBe('Repo Renamed');
    expect(renamed?.role).toBe('user');
    expect(renamed?.plan).toBe('free');

    // updatePasswordAndIncrementTokenVersion updates passwordHash & increments tokenVersion atomically
    const updatedAuth = await userRepo.updatePasswordAndIncrementTokenVersion(
      userId,
      '$2a$04$newFakeHashValueForTestingOnly0123456789012345678901',
    );
    expect(updatedAuth?.tokenVersion).toBe(1);
    const reloadedWithHash = await userRepo.findByIdWithPassword(userId);
    expect(reloadedWithHash?.passwordHash).toBe(
      '$2a$04$newFakeHashValueForTestingOnly0123456789012345678901',
    );
    expect(reloadedWithHash?.tokenVersion).toBe(1);

    // findPhotoUrlsByUserId returns non-empty photo URLs across all CVs for the user
    const contentWithPhoto1 = createEmptyCvContent();
    contentWithPhoto1.personal.photoUrl = 'https://cdn.example.com/photos/one.jpg';
    const contentWithPhoto2 = createEmptyCvContent();
    contentWithPhoto2.personal.photoUrl = 'https://cdn.example.com/photos/two.png';
    const contentNoPhoto = createEmptyCvContent();
    contentNoPhoto.personal.photoUrl = '';

    await cvRepo.create({
      userId,
      title: 'CV 1',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: contentWithPhoto1,
    });
    await cvRepo.create({
      userId,
      title: 'CV 2',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: contentWithPhoto2,
    });
    await cvRepo.create({
      userId,
      title: 'CV 3',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: contentNoPhoto,
    });

    const otherContent = createEmptyCvContent();
    otherContent.personal.photoUrl = 'https://cdn.example.com/photos/other.jpg';
    await cvRepo.create({
      userId: '507f1f77bcf86cd799439012',
      title: 'Other User CV',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: otherContent,
    });

    const photoUrls = await cvRepo.findPhotoUrlsByUserId(userId);
    expect(photoUrls.sort()).toEqual([
      'https://cdn.example.com/photos/one.jpg',
      'https://cdn.example.com/photos/two.png',
    ]);
  });
});
