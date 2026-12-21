import { ChangePasswordResponseSchema } from '@nexcv/shared';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { AccountService } from '../src/services/accountService.js';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  verifyAccessToken,
} from '../src/utils/jwt.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUsageQuotaRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

function createTestHarness(authRateLimit?: { windowMs?: number; limit?: number }) {
  const env = parseEnv({ NODE_ENV: 'test' });
  const userRepo = new InMemoryUserRepository();
  const usageQuotaRepo = new InMemoryUsageQuotaRepository();
  const app = createApp(env, {
    userRepo,
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo: new InMemoryCvRepository(),
    usageQuotaRepo,
    bypassDbCheck: true,
    authRateLimit,
  });
  return { app, userRepo, usageQuotaRepo, env };
}

function extractCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

function extractCookieValue(cookies: string[], name: string): string | undefined {
  const prefix = `${name}=`;
  const match = cookies.find((cookie) => cookie.startsWith(prefix));
  if (!match) return undefined;
  return match.slice(prefix.length).split(';')[0];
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

describe('Account Security API (PATCH /api/v1/users/me/password)', () => {
  it('TC-ACC-005: updates password, reissues cookies for active device, revokes other devices, and enforces new password on login', async () => {
    const { app, userRepo, env } = createTestHarness();
    const email = 'security-user@example.com';
    const oldPassword = 'OldPassword123!';
    const newPassword = 'NewPassword456!';

    // Device A registers and gets session cookies (tv = 0)
    const deviceA = await registerUser(app, {
      name: 'Dinithi Perera',
      email,
      password: oldPassword,
    });

    // Device B logs in independently and gets its own session cookies (tv = 0)
    const loginB = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword });
    expect(loginB.status).toBe(200);
    const deviceBCookies = extractCookies(loginB.headers['set-cookie']);

    // Sanity check: both devices are initially authenticated
    expect(
      (await request(app).get('/api/v1/auth/me').set('Cookie', deviceA.cookies)).status,
    ).toBe(200);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Cookie', deviceBCookies)).status,
    ).toBe(200);

    // Device A changes password
    const changeRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Cookie', deviceA.cookies)
      .send({
        currentPassword: oldPassword,
        newPassword,
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.success).toBe(true);
    expect(JSON.stringify(changeRes.body)).not.toContain('passwordHash');
    expect(changeRes.body.data.user.passwordHash).toBeUndefined();

    const parsed = ChangePasswordResponseSchema.parse(changeRes.body.data);
    expect(parsed.passwordUpdated).toBe(true);
    expect(parsed.user.id).toBe(deviceA.userId);
    expect(parsed.user.email).toBe(email);

    // Fresh httpOnly cookies reissued to Device A with incremented tokenVersion
    const reissuedCookies = extractCookies(changeRes.headers['set-cookie']);
    expect(
      reissuedCookies.some(
        (c) =>
          c.startsWith(`${ACCESS_COOKIE_NAME}=`) &&
          c.includes('HttpOnly') &&
          c.includes('SameSite=Lax'),
      ),
    ).toBe(true);
    expect(
      reissuedCookies.some(
        (c) =>
          c.startsWith(`${REFRESH_COOKIE_NAME}=`) &&
          c.includes('HttpOnly') &&
          c.includes('SameSite=Lax'),
      ),
    ).toBe(true);

    const newAccessToken = extractCookieValue(reissuedCookies, ACCESS_COOKIE_NAME);
    expect(newAccessToken).toBeDefined();
    expect(verifyAccessToken(newAccessToken as string, env).tv).toBe(1);

    const updatedRecord = await userRepo.findByIdWithPassword(deviceA.userId);
    expect(updatedRecord?.tokenVersion).toBe(1);

    // Device A remains authenticated with reissued cookies
    const deviceAAuthMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', reissuedCookies);
    expect(deviceAAuthMe.status).toBe(200);
    expect(deviceAAuthMe.body.data.user.id).toBe(deviceA.userId);

    const deviceAUsersMe = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', reissuedCookies);
    expect(deviceAUsersMe.status).toBe(200);
    expect(deviceAUsersMe.body.data.user.id).toBe(deviceA.userId);

    // Device B old access cookie immediately fails with 401
    const deviceBAuthMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', deviceBCookies);
    expect(deviceBAuthMe.status).toBe(401);
    expect(deviceBAuthMe.body.error.code).toBe('UNAUTHORIZED');

    const deviceBUsersMe = await request(app)
      .get('/api/v1/users/me')
      .set('Cookie', deviceBCookies);
    expect(deviceBUsersMe.status).toBe(401);
    expect(deviceBUsersMe.body.error.code).toBe('UNAUTHORIZED');

    // Device B old refresh cookie immediately fails with 401
    const deviceBRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', deviceBCookies);
    expect(deviceBRefresh.status).toBe(401);
    expect(deviceBRefresh.body.error.code).toBe('UNAUTHORIZED');

    // Login fails with old password and succeeds with new password
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: oldPassword });
    expect(oldLogin.status).toBe(401);
    expect(oldLogin.body.error.code).toBe('UNAUTHORIZED');

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: newPassword });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.user.id).toBe(deviceA.userId);
  });

  it('TC-ACC-006: rejects wrong current password with 400 without mutating state, invalid payloads with 422, and guests with 401', async () => {
    const { app, userRepo } = createTestHarness();
    const email = 'wrong-current@example.com';
    const initialPassword = 'InitialPassword123!';

    // Unauthenticated caller receives 401
    const guestRes = await request(app)
      .patch('/api/v1/users/me/password')
      .send({
        currentPassword: initialPassword,
        newPassword: 'AnotherPassword456!',
      });
    expect(guestRes.status).toBe(401);
    expect(guestRes.body.error.code).toBe('UNAUTHORIZED');

    const { userId, cookies } = await registerUser(app, {
      name: 'Tharindu Silva',
      email,
      password: initialPassword,
    });

    const beforeRecord = await userRepo.findByIdWithPassword(userId);
    expect(beforeRecord).not.toBeNull();

    // Wrong currentPassword returns 400 BAD_REQUEST and sets no auth cookies
    const wrongCurrentRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Cookie', cookies)
      .send({
        currentPassword: 'WrongCurrentPassword!',
        newPassword: 'NewValidPassword456!',
      });
    expect(wrongCurrentRes.status).toBe(400);
    expect(wrongCurrentRes.body.error.code).toBe('BAD_REQUEST');
    expect(wrongCurrentRes.headers['set-cookie']).toBeUndefined();

    // Password hash and tokenVersion remain unchanged
    const afterWrongRecord = await userRepo.findByIdWithPassword(userId);
    expect(afterWrongRecord?.passwordHash).toBe(beforeRecord?.passwordHash);
    expect(afterWrongRecord?.tokenVersion).toBe(beforeRecord?.tokenVersion);

    // Existing cookies still work and old password still logs in
    expect(
      (await request(app).get('/api/v1/users/me').set('Cookie', cookies)).status,
    ).toBe(200);
    expect(
      (await request(app).post('/api/v1/auth/login').send({ email, password: initialPassword }))
        .status,
    ).toBe(200);

    // Same newPassword as currentPassword returns 422 VALIDATION_ERROR
    const samePassRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Cookie', cookies)
      .send({
        currentPassword: initialPassword,
        newPassword: initialPassword,
      });
    expect(samePassRes.status).toBe(422);
    expect(samePassRes.body.error.code).toBe('VALIDATION_ERROR');

    // Weak newPassword (<8 chars) returns 422 VALIDATION_ERROR
    const weakPassRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Cookie', cookies)
      .send({
        currentPassword: initialPassword,
        newPassword: 'short',
      });
    expect(weakPassRes.status).toBe(422);
    expect(weakPassRes.body.error.code).toBe('VALIDATION_ERROR');

    // Unknown extra fields rejected by .strict() with 422 VALIDATION_ERROR
    const extraFieldsRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Cookie', cookies)
      .send({
        currentPassword: initialPassword,
        newPassword: 'NewValidPassword789!',
        role: 'admin',
      });
    expect(extraFieldsRes.status).toBe(422);
    expect(extraFieldsRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces auth rate limiting and rejects suspended or missing users', async () => {
    const { app, userRepo, usageQuotaRepo, env } = createTestHarness({
      windowMs: 60_000,
      limit: 2,
    });

    const { userId } = await registerUser(app, {
      name: 'Suspended Security User',
      email: 'suspended-sec@example.com',
      password: 'Password123!',
    });

    const suspended = await userRepo.setSuspended(userId, true);
    const suspendedToken = jwt.sign(
      {
        sub: userId,
        role: 'user',
        plan: 'free',
        tv: suspended?.tokenVersion ?? 1,
        typ: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m', algorithm: 'HS256' },
    );

    const suspendedRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Cookie', [`${ACCESS_COOKIE_NAME}=${suspendedToken}`])
      .send({
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      });
    expect(suspendedRes.status).toBe(403);
    expect(suspendedRes.body.error.code).toBe('FORBIDDEN');

    // Service-level defense-in-depth for suspended and missing users
    const accountService = new AccountService({ userRepo, usageQuotaRepo, env });
    await expect(
      accountService.changePassword(userId, {
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });

    await expect(
      accountService.changePassword('507f1f77bcf86cd799439011', {
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });

    // Auth rate limiter fires on PATCH /api/v1/users/me/password
    const limitedRes = await request(app)
      .patch('/api/v1/users/me/password')
      .send({
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body.error.code).toBe('RATE_LIMITED');
  });
});
