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
  const app = createApp(env, {
    userRepo: new InMemoryUserRepository(),
    templateRepo: new InMemoryTemplateRepository(),
    cvRepo: new InMemoryCvRepository(),
    bypassDbCheck: true,
  });
  return { app };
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
});
