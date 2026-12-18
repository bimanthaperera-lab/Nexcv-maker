import {
  AdminStatsResponseSchema,
  createDefaultCvDesign,
  createEmptyCvContent,
} from '@nexcv/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { getCurrentUtcMonthKey } from '../src/repositories/usageQuotaRepository.js';
import {
  InMemoryCvRepository,
  InMemoryTemplateRepository,
  InMemoryUsageQuotaRepository,
  InMemoryUserRepository,
} from './helpers/inMemoryRepos.js';

function createHarness() {
  const env = parseEnv({ NODE_ENV: 'test' });
  const userRepo = new InMemoryUserRepository();
  const templateRepo = new InMemoryTemplateRepository();
  const cvRepo = new InMemoryCvRepository();
  const usageQuotaRepo = new InMemoryUsageQuotaRepository();

  const app = createApp(env, {
    userRepo,
    templateRepo,
    cvRepo,
    usageQuotaRepo,
    bypassDbCheck: true,
  });

  return { app, userRepo, templateRepo, cvRepo, usageQuotaRepo };
}

function getCookies(header: string | string[] | undefined): string[] {
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  name: string,
  email: string,
): Promise<{ userId: string; cookies: string[] }> {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return {
    userId: res.body.data.user.id as string,
    cookies: getCookies(res.headers['set-cookie']),
  };
}

describe('Admin Stats API (GET /api/v1/admin/stats)', () => {
  it('returns 401 for unauthenticated guests and 403 for non-admin users', async () => {
    const { app } = createHarness();
    const regular = await registerUser(app, 'Regular User', 'regular@example.com');

    const guestRes = await request(app).get('/api/v1/admin/stats');
    expect(guestRes.status).toBe(401);
    expect(guestRes.body.error.code).toBe('UNAUTHORIZED');

    const memberRes = await request(app)
      .get('/api/v1/admin/stats')
      .set('Cookie', regular.cookies);
    expect(memberRes.status).toBe(403);
    expect(memberRes.body.error.code).toBe('FORBIDDEN');
  });

  it('aggregates user, CV, template, current-month quota stats and latest 5 signups without leaking sensitive fields', async () => {
    const { app, userRepo, templateRepo, cvRepo, usageQuotaRepo } = createHarness();

    // Seed 7 users total (2 admins, 2 pro, 5 free, 1 suspended)
    const admin1 = await registerUser(app, 'Admin One', 'admin1@example.com');
    userRepo.promoteToAdmin(admin1.userId);
    await userRepo.updateRoleAndPlan(admin1.userId, { plan: 'pro' });

    const admin2 = await registerUser(app, 'Admin Two', 'admin2@example.com');
    userRepo.promoteToAdmin(admin2.userId);

    const proUser = await registerUser(app, 'Pro Member', 'pro@example.com');
    await userRepo.updateRoleAndPlan(proUser.userId, { plan: 'pro' });

    const suspendedUser = await registerUser(app, 'Suspended Member', 'suspended@example.com');
    await userRepo.setSuspended(suspendedUser.userId, true);

    await registerUser(app, 'Free User A', 'free-a@example.com');
    await registerUser(app, 'Free User B', 'free-b@example.com');
    await registerUser(app, 'Free User C', 'free-c@example.com');

    // Re-login admin1 so JWT carries fresh role/plan
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin1@example.com',
      password: 'Password123!',
    });
    const adminCookies = getCookies(adminLogin.headers['set-cookie']);

    // Seed 3 CVs across users
    await cvRepo.create({
      userId: admin1.userId,
      title: 'Admin CV',
      templateSlug: 'classic-ats',
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
    });
    await cvRepo.create({
      userId: proUser.userId,
      title: 'Pro CV 1',
      templateSlug: 'classic-ats',
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
    });
    await cvRepo.create({
      userId: proUser.userId,
      title: 'Pro CV 2',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
    });

    // Seed 3 templates (2 active, 1 inactive)
    await templateRepo.create({
      slug: 'classic-ats',
      name: 'Classic ATS',
      description: 'Clean ATS layout',
      category: 'ats',
      tier: 'free',
      version: '1.0.0',
      previewImageUrl: null,
      tags: ['ats'],
      html: '<main>Classic</main>',
      css: 'main {}',
      isActive: true,
    });
    await templateRepo.create({
      slug: 'modern-pro',
      name: 'Modern Pro',
      description: 'Modern layout',
      category: 'modern',
      tier: 'pro',
      version: '1.0.0',
      previewImageUrl: null,
      tags: ['modern'],
      html: '<main>Modern</main>',
      css: 'main {}',
      isActive: true,
    });
    await templateRepo.create({
      slug: 'draft-layout',
      name: 'Draft Layout',
      description: 'Inactive draft',
      category: 'tech',
      tier: 'free',
      version: '0.1.0',
      previewImageUrl: null,
      tags: ['draft'],
      html: '<main>Draft</main>',
      css: 'main {}',
      isActive: false,
    });

    // Seed current-month quotas and a prior-month quota (prior month must be excluded)
    const currentMonthKey = getCurrentUtcMonthKey();
    usageQuotaRepo.seedQuota({
      userId: admin1.userId,
      monthKey: currentMonthKey,
      pdfExportCount: 4,
      aiSummaryCount: 2,
      aiBulletsCount: 7,
    });
    usageQuotaRepo.seedQuota({
      userId: proUser.userId,
      monthKey: currentMonthKey,
      pdfExportCount: 9,
      aiSummaryCount: 5,
      aiBulletsCount: 11,
    });
    usageQuotaRepo.seedQuota({
      userId: proUser.userId,
      monthKey: '2020-01',
      pdfExportCount: 99,
      aiSummaryCount: 88,
      aiBulletsCount: 77,
    });

    const res = await request(app)
      .get('/api/v1/admin/stats')
      .set('Cookie', adminCookies);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Validate response strictly matches locked shared contract
    const parsed = AdminStatsResponseSchema.safeParse(res.body.data);
    expect(parsed.success).toBe(true);

    expect(res.body.data.users).toEqual({
      total: 7,
      active: 6,
      suspended: 1,
      admins: 2,
      freePlan: 5,
      proPlan: 2,
    });

    expect(res.body.data.cvs).toEqual({ total: 3 });

    expect(res.body.data.templates).toEqual({
      total: 3,
      active: 2,
      inactive: 1,
    });

    expect(res.body.data.monthlyUsage).toEqual({
      monthKey: currentMonthKey,
      pdfExportCount: 13,
      aiSummaryCount: 7,
      aiBulletsCount: 18,
    });

    // Latest 5 signups only, and zero passwordHash / tokenVersion leakage
    const recentSignups = res.body.data.recentSignups as Array<Record<string, unknown>>;
    expect(recentSignups).toHaveLength(5);
    const allowedKeys = ['id', 'name', 'email', 'plan', 'role', 'isSuspended', 'createdAt'].sort();
    for (const signup of recentSignups) {
      expect(Object.keys(signup).sort()).toEqual(allowedKeys);
      expect(signup.passwordHash).toBeUndefined();
      expect(signup.tokenVersion).toBeUndefined();
    }
    expect(JSON.stringify(res.body.data)).not.toContain('passwordHash');
    expect(JSON.stringify(res.body.data)).not.toContain('tokenVersion');
  });
});
