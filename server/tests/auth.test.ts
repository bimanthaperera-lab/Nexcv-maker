import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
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
  return { app, userRepo };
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
});
