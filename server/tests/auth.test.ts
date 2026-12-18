import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { AuthService } from '../src/services/authService.js';
import { ACCESS_COOKIE_NAME, verifyAccessToken } from '../src/utils/jwt.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

function createTestHarness(authRateLimit?: { windowMs?: number; limit?: number }) {
  const env = parseEnv({ NODE_ENV: 'test' });
  const userRepo = new InMemoryUserRepository();
  const app = createApp(env, {
    userRepo,
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo: new InMemoryCvRepository(),
    bypassDbCheck: true,
    authRateLimit,
  });
  return { app, userRepo, env };
}

function extractCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

describe('Auth API (/api/v1/auth)', () => {
  it('registers a user with httpOnly cookies, strips privileged fields, and serves /me', async () => {
    const { app } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Kasun Perera',
      email: 'Kasun@Example.com',
      password: 'Password123!',
      role: 'admin',
      plan: 'pro',
    });

    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.data.user.email).toBe('kasun@example.com');
    expect(reg.body.data.user.role).toBe('user');
    expect(reg.body.data.user.plan).toBe('free');
    expect(reg.body.data.user.passwordHash).toBeUndefined();

    const cookies = extractCookies(reg.headers['set-cookie']);
    expect(cookies.some((c) => c.startsWith('nexcv_access=') && c.includes('HttpOnly'))).toBe(
      true,
    );
    expect(cookies.some((c) => c.startsWith('nexcv_refresh=') && c.includes('HttpOnly'))).toBe(
      true,
    );

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('kasun@example.com');

    // Duplicate email rejected with 409 CONFLICT
    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Kasun Copy',
      email: 'kasun@example.com',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid credentials with generic 401 and authenticates valid login', async () => {
    const { app } = createTestHarness();

    await request(app).post('/api/v1/auth/register').send({
      name: 'Nimali Silva',
      email: 'nimali@example.com',
      password: 'StrongPassword99',
    });

    const badPassword = await request(app).post('/api/v1/auth/login').send({
      email: 'nimali@example.com',
      password: 'WrongPassword',
    });
    expect(badPassword.status).toBe(401);
    expect(badPassword.body.error.code).toBe('UNAUTHORIZED');

    const unknownUser = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'StrongPassword99',
    });
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body.error.message).toBe(badPassword.body.error.message);

    const goodLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'nimali@example.com',
      password: 'StrongPassword99',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.data.user.email).toBe('nimali@example.com');
  });

  it('rotates refresh tokens atomically and rejects replayed or logged-out refresh tokens', async () => {
    const { app } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Amal Fernando',
      email: 'amal@example.com',
      password: 'Password123!',
    });
    const firstCookies = extractCookies(reg.headers['set-cookie']);

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookies);
    expect(refreshed.status).toBe(200);
    const secondCookies = extractCookies(refreshed.headers['set-cookie']);
    expect(secondCookies.length).toBeGreaterThanOrEqual(2);

    // Replaying the old refresh cookie must fail
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookies);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('UNAUTHORIZED');

    // Logging out invalidates the active refresh token too
    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', secondCookies);
    expect(logout.status).toBe(200);
    expect(logout.body.data.loggedOut).toBe(true);

    const afterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', secondCookies);
    expect(afterLogout.status).toBe(401);
  });

  it('enforces auth rate limiting and returns 503 when DB is disconnected', async () => {
    const { app } = createTestHarness({ windowMs: 60_000, limit: 2 });

    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'password123' });
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'password123' });

    const limited = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'password123' });
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');

    // Disconnected DB check
    const env = parseEnv({ NODE_ENV: 'test' });
    const liveCheckApp = createApp(env);
    const noDb = await request(liveCheckApp).get('/api/v1/templates');
    expect(noDb.status).toBe(503);
    expect(noDb.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('prevents status enumeration on suspended login and returns 403 only after password matches', async () => {
    const { app, userRepo } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Suspended User',
      email: 'suspended@example.com',
      password: 'CorrectPassword1!',
    });
    const userId = reg.body.data.user.id as string;
    await userRepo.setSuspended(userId, true);

    // Wrong password must return generic 401 identical to unknown account
    const wrongPass = await request(app).post('/api/v1/auth/login').send({
      email: 'suspended@example.com',
      password: 'WrongPassword1!',
    });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error.code).toBe('UNAUTHORIZED');
    expect(wrongPass.body.error.message).toBe('Invalid email or password');

    // Correct password reveals 403 Account suspended without setting auth cookies
    const correctPass = await request(app).post('/api/v1/auth/login').send({
      email: 'suspended@example.com',
      password: 'CorrectPassword1!',
    });
    expect(correctPass.status).toBe(403);
    expect(correctPass.body.error.code).toBe('FORBIDDEN');
    expect(correctPass.body.error.message).toBe('Account suspended');
    expect(extractCookies(correctPass.headers['set-cookie'])).toHaveLength(0);
  });

  it('immediately blocks suspended users on protected routes and refresh without rotating tokenVersion', async () => {
    const { app, userRepo, env } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Active User',
      email: 'active-to-suspended@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const cookies = extractCookies(reg.headers['set-cookie']);

    // Verify access works prior to suspension
    const meBefore = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(meBefore.status).toBe(200);

    // Suspend user (sets isSuspended = true and increments tokenVersion to 1)
    const suspendedRecord = await userRepo.setSuspended(userId, true);
    expect(suspendedRecord?.isSuspended).toBe(true);
    expect(suspendedRecord?.tokenVersion).toBe(1);

    // Existing cookies immediately rejected on protected routes
    const meAfter = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(meAfter.status).toBe(401);
    expect(meAfter.body.error.code).toBe('UNAUTHORIZED');

    const cvsAfter = await request(app).get('/api/v1/cvs').set('Cookie', cookies);
    expect(cvsAfter.status).toBe(401);
    expect(cvsAfter.body.error.code).toBe('UNAUTHORIZED');

    // Access token matching current tv for a suspended user gets explicit 403 Account suspended
    const matchingTvToken = jwt.sign(
      { sub: userId, role: 'user', plan: 'free', tv: 1, typ: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m', algorithm: 'HS256' },
    );
    const matchingTvMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', [`${ACCESS_COOKIE_NAME}=${matchingTvToken}`]);
    expect(matchingTvMe.status).toBe(403);
    expect(matchingTvMe.body.error.code).toBe('FORBIDDEN');
    expect(matchingTvMe.body.error.message).toBe('Account suspended');

    // AuthService.getCurrentUser enforces 403 defense-in-depth
    const authService = new AuthService(userRepo, env);
    await expect(authService.getCurrentUser(userId)).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'Account suspended',
    });

    // Refresh returns 403 Account suspended, clears auth cookies, and does NOT rotate tokenVersion
    const refreshAfter = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies);
    expect(refreshAfter.status).toBe(403);
    expect(refreshAfter.body.error.code).toBe('FORBIDDEN');
    expect(refreshAfter.body.error.message).toBe('Account suspended');
    const clearedCookies = extractCookies(refreshAfter.headers['set-cookie']);
    expect(clearedCookies.some((c) => c.startsWith('nexcv_access=;'))).toBe(true);
    expect(clearedCookies.some((c) => c.startsWith('nexcv_refresh=;'))).toBe(true);

    const recordAfterRefresh = await userRepo.findById(userId);
    expect(recordAfterRefresh?.tokenVersion).toBe(1);
  });

  it('immediately revokes existing access tokens when tokenVersion is incremented', async () => {
    const { app, userRepo } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Revoke Target',
      email: 'revoke@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const cookies = extractCookies(reg.headers['set-cookie']);

    await userRepo.incrementTokenVersion(userId);

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('UNAUTHORIZED');
    expect(me.body.error.message).toBe('Authentication expired or revoked');

    const cvs = await request(app).get('/api/v1/cvs').set('Cookie', cookies);
    expect(cvs.status).toBe(401);
    expect(cvs.body.error.code).toBe('UNAUTHORIZED');
  });

  it('applies live role and plan updates immediately without re-login', async () => {
    const { app, userRepo } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Live Role User',
      email: 'liverole@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const cookies = extractCookies(reg.headers['set-cookie']);

    const templatePayload = {
      slug: 'live-role-template',
      name: 'Live Role Template',
      description: 'Testing live RBAC enforcement.',
      category: 'ats',
      tier: 'free',
      version: '1.0.0',
      tags: ['ats'],
      html: '<main><h1>{{personal.fullName}}</h1></main>',
      css: 'main { padding: 24px; }',
      isActive: true,
    };

    // Regular user initially forbidden from admin route
    const beforePromote = await request(app)
      .post('/api/v1/admin/templates')
      .set('Cookie', cookies)
      .send(templatePayload);
    expect(beforePromote.status).toBe(403);

    // Promote user in DB without re-login
    await userRepo.updateRoleAndPlan(userId, { role: 'admin', plan: 'pro' });

    // Existing cookies immediately gain admin access
    const afterPromote = await request(app)
      .post('/api/v1/admin/templates')
      .set('Cookie', cookies)
      .send(templatePayload);
    expect(afterPromote.status).toBe(201);

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(me.status).toBe(200);
    expect(me.body.data.user.role).toBe('admin');
    expect(me.body.data.user.plan).toBe('pro');

    // Demote back to regular user -> existing cookies immediately lose admin access
    await userRepo.updateRoleAndPlan(userId, { role: 'user' });
    const afterDemote = await request(app)
      .delete('/api/v1/admin/templates/live-role-template')
      .set('Cookie', cookies);
    expect(afterDemote.status).toBe(403);
  });

  it('immediately rejects deleted users with 401 on protected routes', async () => {
    const { app, userRepo } = createTestHarness();

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Deleted User',
      email: 'deleted@example.com',
      password: 'Password123!',
    });
    const userId = reg.body.data.user.id as string;
    const cookies = extractCookies(reg.headers['set-cookie']);

    await userRepo.deleteById(userId);

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('UNAUTHORIZED');
    expect(me.body.error.message).toBe('Authentication expired or revoked');

    const cvs = await request(app).get('/api/v1/cvs').set('Cookie', cookies);
    expect(cvs.status).toBe(401);
    expect(cvs.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects access tokens missing or carrying invalid tv claims', async () => {
    const { env } = createTestHarness();
    const invalidPayloads = [
      { sub: '507f1f77bcf86cd799439011', role: 'user', plan: 'free', typ: 'access' },
      { sub: '507f1f77bcf86cd799439011', role: 'user', plan: 'free', tv: -1, typ: 'access' },
      { sub: '507f1f77bcf86cd799439011', role: 'user', plan: 'free', tv: 1.5, typ: 'access' },
      { sub: '507f1f77bcf86cd799439011', role: 'user', plan: 'free', tv: '0', typ: 'access' },
    ];

    for (const payload of invalidPayloads) {
      const token = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
        expiresIn: '15m',
        algorithm: 'HS256',
      });
      expect(() => verifyAccessToken(token, env)).toThrow(/Invalid access token/);
    }
  });
});
