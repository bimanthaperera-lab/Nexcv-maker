import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

function createHarness() {
  const env = parseEnv({ NODE_ENV: 'test' });
  const userRepo = new InMemoryUserRepository();
  const templateRepo = new InMemoryTemplateRepository();
  const app = createApp(env, {
    userRepo,
    templateRepo,
    cvRepo: new InMemoryCvRepository(),
    bypassDbCheck: true,
  });
  return { app, userRepo, templateRepo };
}

function getCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

async function registerAndGetCookies(
  app: ReturnType<typeof createApp>,
  email: string,
): Promise<{ userId: string; cookies: string[] }> {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Test User',
    email,
    password: 'Password123!',
  });
  return {
    userId: res.body.data.user.id as string,
    cookies: getCookies(res.headers['set-cookie']),
  };
}

describe('Dynamic Templates API (/api/v1/templates & /api/v1/admin/templates)', () => {
  it('blocks non-admin writes and allows admin CRUD while serving public active templates', async () => {
    const { app, userRepo } = createHarness();

    const regular = await registerAndGetCookies(app, 'member@example.com');
    const admin = await registerAndGetCookies(app, 'admin@example.com');
    userRepo.promoteToAdmin(admin.userId);

    // Re-login admin so JWT carries role: 'admin'
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123!',
    });
    const adminCookies = getCookies(adminLogin.headers['set-cookie']);

    const templatePayload = {
      slug: 'clean-ats',
      name: 'Clean ATS',
      description: 'Single-column minimalist ATS resume.',
      category: 'ats',
      tier: 'free',
      version: '1.0.0',
      tags: ['ats', 'minimal'],
      html: '<main><h1>{{personal.fullName}}</h1></main>',
      css: 'main { padding: 32px; }',
      isActive: true,
    };

    // Unauthenticated blocked
    const unauth = await request(app)
      .post('/api/v1/admin/templates')
      .send(templatePayload);
    expect(unauth.status).toBe(401);

    // Regular member blocked with 403
    const forbidden = await request(app)
      .post('/api/v1/admin/templates')
      .set('Cookie', regular.cookies)
      .send(templatePayload);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    // Admin creates dynamic template
    const created = await request(app)
      .post('/api/v1/admin/templates')
      .set('Cookie', adminCookies)
      .send(templatePayload);
    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBe('clean-ats');

    // Duplicate slug rejected
    const dup = await request(app)
      .post('/api/v1/admin/templates')
      .set('Cookie', adminCookies)
      .send(templatePayload);
    expect(dup.status).toBe(409);

    // Public list omits heavy html/css
    const listRes = await request(app).get('/api/v1/templates?category=ats');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].slug).toBe('clean-ats');
    expect(listRes.body.data[0].html).toBeUndefined();
    expect(listRes.body.data[0].css).toBeUndefined();

    // Public bundle by slug includes html & css
    const bundleRes = await request(app).get('/api/v1/templates/clean-ats');
    expect(bundleRes.status).toBe(200);
    expect(bundleRes.body.data.html).toContain('{{personal.fullName}}');
    expect(bundleRes.body.data.css).toContain('padding: 32px');

    // Admin deactivates template -> hidden from public endpoints
    const patchRes = await request(app)
      .patch('/api/v1/admin/templates/clean-ats')
      .set('Cookie', adminCookies)
      .send({ isActive: false, version: '1.1.0' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.version).toBe('1.1.0');

    const hiddenBundle = await request(app).get('/api/v1/templates/clean-ats');
    expect(hiddenBundle.status).toBe(404);

    // Admin deletes template
    const delRes = await request(app)
      .delete('/api/v1/admin/templates/clean-ats')
      .set('Cookie', adminCookies);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });
});
