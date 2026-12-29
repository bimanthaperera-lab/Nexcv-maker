// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvDocument,
  type TemplateBundle,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../../auth/useAuth';
import { BuilderPage } from '../layout/BuilderPage';
import { STORAGE_KEY, useCvBuilderStore } from '../store/cvBuilderStore';
import { createNewDraft, type StudioCvDraft } from '../store/types';
import { resetBuilderSyncForAuthChange } from './useBuilderSync';

const { mockToast, mockToastError } = vi.hoisted(() => {
  const error = vi.fn();
  const base = vi.fn();
  return {
    mockToast: Object.assign(base, { error, success: vi.fn(), dismiss: vi.fn() }),
    mockToastError: error,
  };
});

vi.mock('react-hot-toast', () => ({
  default: mockToast,
}));

const SIGNED_IN_USER: UserProfile = {
  id: 'user-handoff-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const EMPTY_STORAGE_PAYLOAD = JSON.stringify({ drafts: [], activeDraftId: '' });

const MODERN_BUNDLE: TemplateBundle = {
  id: 'tpl-modern-1',
  slug: 'modern-two-column',
  name: 'Modern Two-Column',
  description: 'Clean split layout for modern teams.',
  category: 'modern',
  tier: 'free',
  tags: ['modern', 'clean'],
  version: '1.0.0',
  isActive: true,
  previewImageUrl: null,
  defaultDesign: {
    accentColor: '#0F766E',
    fontFamily: 'Plus Jakarta Sans',
    fontScale: 1,
    lineHeight: 1.45,
    sectionGap: 18,
  },
  html: '<main class="cv-modern"><h1>{{personal.fullName}}</h1></main>',
  css: '.cv-modern { font-family: sans-serif; }',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const EXECUTIVE_BUNDLE: TemplateBundle = {
  id: 'tpl-exec-1',
  slug: 'executive-serif',
  name: 'Executive Serif',
  description: 'Authoritative serif layout for leadership roles.',
  category: 'executive',
  tier: 'free',
  tags: ['executive', 'serif'],
  version: '1.2.0',
  isActive: true,
  previewImageUrl: null,
  defaultDesign: {
    accentColor: '#1E3A8A',
    fontFamily: 'Merriweather',
    fontScale: 1.05,
    lineHeight: 1.5,
    sectionGap: 20,
  },
  html: '<main class="cv-exec"><h1>{{personal.fullName}}</h1></main>',
  css: '.cv-exec { font-family: Georgia, serif; }',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseUrl(input: RequestInfo | URL): URL {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, 'http://localhost');
}

function makeServerCv(id: string, title: string, overrides?: Partial<CvDocument>): CvDocument {
  const content = createEmptyCvContent();
  content.personal.fullName = 'Alex Morgan';
  return {
    id,
    userId: SIGNED_IN_USER.id,
    title,
    templateSlug: null,
    design: createDefaultCvDesign(),
    content,
    isPublic: false,
    shareSlug: null,
    createdAt: '2026-04-01T10:00:00.000Z',
    updatedAt: '2026-04-01T10:00:00.000Z',
    ...overrides,
  };
}

function RouteProbe({ label }: { label: string }) {
  const location = useLocation();
  return (
    <div data-testid="route-probe">
      {label}:{location.pathname}
      {location.search}
    </div>
  );
}

function BuilderLocationProbe() {
  const location = useLocation();
  return (
    <>
      <div data-testid="builder-location">
        {location.pathname}
        {location.search}
      </div>
      <BuilderPage />
    </>
  );
}

function renderBuilder(initialPath: string, user: UserProfile | null, strict = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  queryClient.setQueryData(AUTH_QUERY_KEY, user);

  const tree = (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/dashboard" element={<RouteProbe label="dashboard" />} />
          <Route path="/builder" element={<BuilderLocationProbe />} />
          <Route path="/builder/:id" element={<BuilderLocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

beforeEach(() => {
  localStorage.clear();
  resetBuilderSyncForAuthChange();
  mockToast.mockClear();
  mockToastError.mockClear();
  useCvBuilderStore.setState({
    drafts: [],
    activeDraftId: '',
    activeSection: 'personal',
    activeTab: 'content',
    previewZoom: 0.75,
    activeTemplateBundle: null,
    syncStatus: 'local',
    lastSavedAt: null,
    editRevision: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useBuilderSync — ?template=<slug> handoff (TC-UI-002, TC-UI-011, TC-UI-012, TC-UI-013)', () => {
  it('TC-UI-002: guest visiting /builder?template=modern-two-column applies template + defaultDesign and strips ?template from URL', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/templates/modern-two-column') {
        return Promise.resolve(jsonResponse({ success: true, data: MODERN_BUNDLE }));
      }
      if (url.pathname === '/api/v1/templates') {
        return Promise.resolve(jsonResponse({ success: true, data: [MODERN_BUNDLE] }));
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401),
      );
    });

    renderBuilder('/builder?template=modern-two-column', null);

    await waitFor(() => {
      const state = useCvBuilderStore.getState();
      const active = state.getActiveDraft();
      expect(active.templateSlug).toBe('modern-two-column');
      expect(active.design.accentColor).toBe('#0F766E');
      expect(active.design.fontFamily).toBe('Plus Jakarta Sans');
      expect(state.activeTemplateBundle?.slug).toBe('modern-two-column');
    });

    await waitFor(() => {
      const loc = screen.getByTestId('builder-location').textContent ?? '';
      expect(loc.startsWith('/builder/')).toBe(true);
      expect(loc).not.toContain('template=');
    });

    expect(mockToast).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it('TC-UI-011 (malformed): rejects malformed ?template=../../etc/passwd client-side without calling template API and strips param', async () => {
    const guestDraft = createNewDraft('Local Resume');
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      syncStatus: 'local',
    });

    const templateRequests: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = parseUrl(input);
      if (url.pathname.startsWith('/api/v1/templates/')) {
        templateRequests.push(url.pathname);
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilder('/builder?template=../../etc/passwd&keep=1', null);

    await waitFor(() => {
      const loc = screen.getByTestId('builder-location').textContent ?? '';
      expect(loc).toBe('/builder?keep=1');
    });

    expect(templateRequests).toEqual([]);
    expect(useCvBuilderStore.getState().getActiveDraft().templateSlug).toBeNull();
  });

  it('TC-UI-011 (404 guest): shows toast, strips ?template, and never persists unknown slug for guests', async () => {
    const guestDraft = createNewDraft('Guest Starter');
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: [guestDraft], activeDraftId: guestDraft.id }),
    );
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/templates/nonexistent-slug') {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilder('/builder?template=nonexistent-slug', null);

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith('Template unavailable — opened default studio.', {
        id: 'builder-template-unavailable',
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('builder-location').textContent).toBe('/builder');
    });

    expect(useCvBuilderStore.getState().getActiveDraft().templateSlug).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY) ?? '').not.toContain('nonexistent-slug');
  });

  it('TC-UI-011 (404 authenticated): shows toast, strips ?template, never creates a CV, and falls back to normal /builder resolution', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    let createCvCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/templates/nonexistent-slug') {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
        );
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        createCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: makeServerCv('unexpected', 'Unexpected') }, 201));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilder('/builder?template=nonexistent-slug', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(mockToast).toHaveBeenCalledWith('Template unavailable.', {
      id: 'builder-template-unavailable',
    });
    expect(createCvCalls).toBe(0);
  });

  it('TC-UI-012 (0 CVs, StrictMode): authenticated user on /builder?template=executive-serif fires exactly 1 createCvApi call and replaces URL to /builder/:newId', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const createdBodies: Array<Record<string, unknown>> = [];
    const createdCv = makeServerCv('cv-created-exec-1', 'Executive Serif Resume', {
      templateSlug: EXECUTIVE_BUNDLE.slug,
      design: { ...createDefaultCvDesign(), ...EXECUTIVE_BUNDLE.defaultDesign },
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/templates/executive-serif' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: EXECUTIVE_BUNDLE }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        const parsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        createdBodies.push(parsed);
        return Promise.resolve(jsonResponse({ success: true, data: createdCv }, 201));
      }
      if (url.pathname === `/api/v1/cvs/${createdCv.id}` && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: createdCv }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: [createdCv] }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilder('/builder?template=executive-serif', SIGNED_IN_USER, true);

    await waitFor(() => {
      expect(screen.getByTestId('builder-location').textContent).toBe(`/builder/${createdCv.id}`);
    });

    expect(createdBodies).toHaveLength(1);
    expect(createdBodies[0]?.templateSlug).toBe('executive-serif');
    expect((createdBodies[0]?.design as Record<string, unknown>)?.accentColor).toBe('#1E3A8A');
    expect((createdBodies[0]?.design as Record<string, unknown>)?.fontFamily).toBe('Merriweather');
    expect(useCvBuilderStore.getState().activeTemplateBundle?.slug).toBe('executive-serif');
  });

  it('TC-UI-012 (2 existing CVs, StrictMode): creates a fresh cloud CV without overwriting existing CVs', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const existing1 = makeServerCv('cv-existing-1', 'Existing CV 1');
    const existing2 = makeServerCv('cv-existing-2', 'Existing CV 2');
    useCvBuilderStore.getState().hydrateServerDrafts([existing1, existing2]);

    const createdCv = makeServerCv('cv-created-exec-2', 'Executive Serif Resume', {
      templateSlug: EXECUTIVE_BUNDLE.slug,
      design: { ...createDefaultCvDesign(), ...EXECUTIVE_BUNDLE.defaultDesign },
    });
    let postCalls = 0;
    let patchCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/templates/executive-serif' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: EXECUTIVE_BUNDLE }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        postCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: createdCv }, 201));
      }
      if (url.pathname.startsWith('/api/v1/cvs/') && method === 'PATCH') {
        patchCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: existing1 }));
      }
      if (url.pathname === `/api/v1/cvs/${createdCv.id}` && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: createdCv }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: [createdCv, existing1, existing2] }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilder('/builder?template=executive-serif', SIGNED_IN_USER, true);

    await waitFor(() => {
      expect(screen.getByTestId('builder-location').textContent).toBe(`/builder/${createdCv.id}`);
    });

    expect(postCalls).toBe(1);
    expect(patchCalls).toBe(0);
    const storeDrafts = useCvBuilderStore.getState().drafts;
    expect(storeDrafts.some((d) => d.id === existing1.id && d.title === 'Existing CV 1')).toBe(true);
    expect(storeDrafts.some((d) => d.id === existing2.id && d.title === 'Existing CV 2')).toBe(true);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(createdCv.id);
  });

  it('TC-UI-013: guest with customized local draft preserves custom accentColor and content when applying ?template=<slug>', async () => {
    const customDraft: StudioCvDraft = createNewDraft('Custom Designer CV');
    customDraft.id = 'guest-custom-1';
    customDraft.content.personal.fullName = 'Samira Chen';
    customDraft.design.accentColor = '#DC2626';
    customDraft.hasCustomDesign = true;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: [customDraft], activeDraftId: customDraft.id }),
    );
    useCvBuilderStore.setState({
      drafts: [customDraft],
      activeDraftId: customDraft.id,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/templates/modern-two-column') {
        return Promise.resolve(jsonResponse({ success: true, data: MODERN_BUNDLE }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilder('/builder?template=modern-two-column', null);

    await waitFor(() => {
      const active = useCvBuilderStore.getState().getActiveDraft();
      expect(active.templateSlug).toBe('modern-two-column');
      expect(active.design.accentColor).toBe('#DC2626');
      expect(active.content.personal.fullName).toBe('Samira Chen');
    });

    await waitFor(() => {
      expect(screen.getByTestId('builder-location').textContent).toBe('/builder');
    });
  });
});
