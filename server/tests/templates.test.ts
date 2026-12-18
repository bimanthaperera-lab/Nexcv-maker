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

  it('serves admin template list with status/category/tier filters and omits html/css', async () => {
    const { app, userRepo, templateRepo } = createHarness();

    const regular = await registerAndGetCookies(app, 'member-list@example.com');
    const admin = await registerAndGetCookies(app, 'admin-list@example.com');
    userRepo.promoteToAdmin(admin.userId);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin-list@example.com',
      password: 'Password123!',
    });
    const adminCookies = getCookies(adminLogin.headers['set-cookie']);

    await templateRepo.create({
      slug: 'active-ats-free',
      name: 'Active ATS Free',
      description: 'Active free ATS template',
      category: 'ats',
      tier: 'free',
      version: '1.0.0',
      previewImageUrl: null,
      tags: ['ats'],
      html: '<main>Active ATS</main>',
      css: 'main { color: #111; }',
      isActive: true,
    });
    await templateRepo.create({
      slug: 'inactive-modern-pro',
      name: 'Inactive Modern Pro',
      description: 'Draft pro modern template',
      category: 'modern',
      tier: 'pro',
      version: '0.9.0',
      previewImageUrl: null,
      tags: ['modern'],
      html: '<main>Inactive Modern</main>',
      css: 'main { color: #222; }',
      isActive: false,
    });
    await templateRepo.create({
      slug: 'active-tech-pro',
      name: 'Active Tech Pro',
      description: 'Active pro tech template',
      category: 'tech',
      tier: 'pro',
      version: '1.2.0',
      previewImageUrl: null,
      tags: ['tech'],
      html: '<main>Active Tech</main>',
      css: 'main { color: #333; }',
      isActive: true,
    });

    // Unauthenticated gets 401
    const unauth = await request(app).get('/api/v1/admin/templates');
    expect(unauth.status).toBe(401);

    // Non-admin gets 403
    const forbidden = await request(app)
      .get('/api/v1/admin/templates')
      .set('Cookie', regular.cookies);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    // Default (status=all) returns both active and inactive templates without html/css
    const allRes = await request(app)
      .get('/api/v1/admin/templates')
      .set('Cookie', adminCookies);
    expect(allRes.status).toBe(200);
    expect(allRes.body.success).toBe(true);
    expect(allRes.body.data).toHaveLength(3);
    const allSlugs = (allRes.body.data as Array<{ slug: string }>).map((t) => t.slug);
    expect(allSlugs).toEqual(
      expect.arrayContaining(['active-ats-free', 'inactive-modern-pro', 'active-tech-pro']),
    );
    for (const item of allRes.body.data as Array<Record<string, unknown>>) {
      expect(item.html).toBeUndefined();
      expect(item.css).toBeUndefined();
    }

    // status=active returns only active templates
    const activeRes = await request(app)
      .get('/api/v1/admin/templates?status=active')
      .set('Cookie', adminCookies);
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data).toHaveLength(2);
    expect(
      (activeRes.body.data as Array<{ isActive: boolean }>).every((t) => t.isActive === true),
    ).toBe(true);

    // status=inactive returns only inactive templates
    const inactiveRes = await request(app)
      .get('/api/v1/admin/templates?status=inactive')
      .set('Cookie', adminCookies);
    expect(inactiveRes.status).toBe(200);
    expect(inactiveRes.body.data).toHaveLength(1);
    expect(inactiveRes.body.data[0].slug).toBe('inactive-modern-pro');
    expect(inactiveRes.body.data[0].isActive).toBe(false);

    // Combined category + tier + status=all filter
    const filteredRes = await request(app)
      .get('/api/v1/admin/templates?status=all&category=modern&tier=pro')
      .set('Cookie', adminCookies);
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toHaveLength(1);
    expect(filteredRes.body.data[0].slug).toBe('inactive-modern-pro');

    // Invalid status query rejected with 422
    const invalidQuery = await request(app)
      .get('/api/v1/admin/templates?status=archived')
      .set('Cookie', adminCookies);
    expect(invalidQuery.status).toBe(422);
    expect(invalidQuery.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns inactive template bundles to admins by slug and 404 for unknown slug', async () => {
    const { app, userRepo, templateRepo } = createHarness();

    const regular = await registerAndGetCookies(app, 'member-slug@example.com');
    const admin = await registerAndGetCookies(app, 'admin-slug@example.com');
    userRepo.promoteToAdmin(admin.userId);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin-slug@example.com',
      password: 'Password123!',
    });
    const adminCookies = getCookies(adminLogin.headers['set-cookie']);

    await templateRepo.create({
      slug: 'draft-executive',
      name: 'Draft Executive',
      description: 'Unpublished executive layout',
      category: 'executive',
      tier: 'pro',
      version: '0.1.0',
      previewImageUrl: null,
      tags: ['executive'],
      html: '<article><h1>{{personal.fullName}}</h1></article>',
      css: 'article { font-family: Georgia, serif; }',
      isActive: false,
    });

    // Unauthenticated gets 401
    const unauth = await request(app).get('/api/v1/admin/templates/draft-executive');
    expect(unauth.status).toBe(401);

    // Non-admin gets 403
    const forbidden = await request(app)
      .get('/api/v1/admin/templates/draft-executive')
      .set('Cookie', regular.cookies);
    expect(forbidden.status).toBe(403);

    // Public route hides inactive template
    const publicRes = await request(app).get('/api/v1/templates/draft-executive');
    expect(publicRes.status).toBe(404);

    // Admin route returns full inactive bundle including html/css
    const adminRes = await request(app)
      .get('/api/v1/admin/templates/draft-executive')
      .set('Cookie', adminCookies);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data.slug).toBe('draft-executive');
    expect(adminRes.body.data.isActive).toBe(false);
    expect(adminRes.body.data.html).toContain('{{personal.fullName}}');
    expect(adminRes.body.data.css).toContain('Georgia');

    // Unknown slug returns 404
    const notFound = await request(app)
      .get('/api/v1/admin/templates/does-not-exist')
      .set('Cookie', adminCookies);
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');

    // Invalid slug format returns 422
    const invalidSlug = await request(app)
      .get('/api/v1/admin/templates/Invalid_Slug!')
      .set('Cookie', adminCookies);
    expect(invalidSlug.status).toBe(422);
    expect(invalidSlug.body.error.code).toBe('VALIDATION_ERROR');
  });
});
