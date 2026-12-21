// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type AccountQuotaSummaryResponse,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { Link, MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BuilderSavePayload } from '../builder/hooks/builderSyncQueue';
import { resetBuilderSyncForAuthChange, useBuilderSync } from '../builder/hooks/useBuilderSync';
import { STORAGE_KEY, useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { createNewDraft } from '../builder/store/types';
import { DashboardPage } from './DashboardPage';

const SIGNED_IN_USER: UserProfile = {
  id: 'user-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const QUOTA_SUMMARY: AccountQuotaSummaryResponse = {
  user: SIGNED_IN_USER,
  quota: {
    monthKey: '2026-04',
    pdfExportCount: 1,
    aiSummaryCount: 2,
    aiBulletsCount: 3,
    limits: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
  },
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    'http://localhost',
  );

function makeServerCv(id: string, title: string, fullName: string): CvDocument {
  const content = createEmptyCvContent();
  content.personal.fullName = fullName;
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
  };
}

function BuilderTestHarness() {
  const { id } = useParams<{ id?: string }>();
  const location = useLocation();
  useBuilderSync(id);
  const draft = useCvBuilderStore((s) => s.getActiveDraft());
  const updateTitle = useCvBuilderStore((s) => s.updateTitle);
  const updatePersonal = useCvBuilderStore((s) => s.updatePersonal);

  return (
    <div>
      <div data-testid="builder-path">{location.pathname}</div>
      <div data-testid="builder-title">{draft.title}</div>
      <div data-testid="builder-fullname">{draft.content.personal.fullName}</div>
      <button
        type="button"
        onClick={() => {
          updateTitle('Staff Engineer Resume');
          updatePersonal({ fullName: 'Updated Name' });
        }}
      >
        Edit First
      </button>
      <button type="button" onClick={() => updateTitle('Principal Engineer Resume')}>
        Edit Second
      </button>
      <Link to="/dashboard">Back to Dashboard</Link>
    </div>
  );
}

function renderApp(initialEntries: string[] = ['/dashboard'], strict = false) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  const tree = (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/builder" element={<BuilderTestHarness />} />
          <Route path="/builder/:id" element={<BuilderTestHarness />} />
          <Route path="/login" element={<div>Login route</div>} />
          <Route path="/" element={<div>Landing route</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { ...view, queryClient };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetBuilderSyncForAuthChange();
  localStorage.clear();
  useCvBuilderStore.setState({
    drafts: [],
    activeDraftId: '',
    activeTemplateBundle: null,
    syncStatus: 'local',
    editRevision: 0,
  });
});

afterEach(() => {
  resetBuilderSyncForAuthChange();
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('DashboardPage — Sync Race Elimination, Guest Empty State & Focus Refresh', () => {
  it('TC-FIX-001: delays GET /cvs until deferred PATCH settles, overlays pending edits, and preserves base on reopen', async () => {
    const user = userEvent.setup();
    let serverDoc = makeServerCv('cv-1', 'Original Resume', 'Old Name');
    const firstPatchDeferred = createDeferred<Response>();
    const patchPayloads: BuilderSavePayload[] = [];
    let getCvsCount = 0;
    let patchCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.pathname === '/api/v1/health') {
        return Promise.resolve(jsonResponse({ success: true, data: { status: 'ok' } }));
      }
      if (url.pathname === '/api/v1/auth/me') {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SIGNED_IN_USER } }));
      }
      if (url.pathname === '/api/v1/users/me') {
        return Promise.resolve(jsonResponse({ success: true, data: QUOTA_SUMMARY }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        getCvsCount += 1;
        return Promise.resolve(jsonResponse({ success: true, data: [serverDoc] }));
      }
      if (url.pathname === '/api/v1/cvs/cv-1' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: serverDoc }));
      }
      if (url.pathname === '/api/v1/cvs/cv-1' && method === 'PATCH') {
        patchCount += 1;
        const body = JSON.parse(String(init?.body ?? '{}')) as BuilderSavePayload;
        patchPayloads.push(body);
        const updated: CvDocument = {
          ...serverDoc,
          title: body.title ?? serverDoc.title,
          content: body.content ?? serverDoc.content,
          design: body.design ?? serverDoc.design,
          updatedAt: `2026-04-02T10:00:0${patchCount}.000Z`,
        };
        if (patchCount === 1) {
          serverDoc = updated;
          return firstPatchDeferred.promise;
        }
        serverDoc = updated;
        return Promise.resolve(jsonResponse({ success: true, data: updated }));
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404),
      );
    });

    renderApp(['/dashboard']);

    await screen.findByText('Original Resume');
    expect(getCvsCount).toBe(1);

    await user.click(screen.getByRole('link', { name: /Open/i }));
    await waitFor(() => {
      expect(screen.getByTestId('builder-title').textContent).toBe('Original Resume');
    });

    // Edit in Builder and immediately navigate back to Dashboard while PATCH is deferred
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    await user.click(screen.getByRole('link', { name: 'Back to Dashboard' }));

    // Dashboard MUST immediately show the edited title & name without flashing 'Original Resume'
    await screen.findByText('Staff Engineer Resume');
    expect(screen.getByText('Updated Name')).toBeTruthy();
    expect(screen.queryByText('Original Resume')).toBeNull();
    expect(patchCount).toBe(1);
    expect(patchPayloads[0]?.title).toBe('Staff Engineer Resume');
    expect(patchPayloads[0]?.content?.personal.fullName).toBe('Updated Name');

    // GET /api/v1/cvs MUST wait while PATCH is still in-flight
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(getCvsCount).toBe(1);

    // Resolve deferred PATCH -> GET /api/v1/cvs runs strictly after PATCH settles
    await act(async () => {
      firstPatchDeferred.resolve(jsonResponse({ success: true, data: serverDoc }));
    });

    await waitFor(() => {
      expect(getCvsCount).toBe(2);
    });
    expect(screen.getByText('Staff Engineer Resume')).toBeTruthy();
    expect(screen.getByText('Updated Name')).toBeTruthy();

    // Reopen /builder/cv-1 without page refresh -> loads updated data & edits on updated base
    await user.click(screen.getByRole('link', { name: /Open/i }));
    await waitFor(() => {
      expect(screen.getByTestId('builder-title').textContent).toBe('Staff Engineer Resume');
      expect(screen.getByTestId('builder-fullname').textContent).toBe('Updated Name');
    });

    await user.click(screen.getByRole('button', { name: 'Edit Second' }));
    await user.click(screen.getByRole('link', { name: 'Back to Dashboard' }));

    await waitFor(() => {
      expect(patchCount).toBe(2);
    });
    expect(patchPayloads[1]?.title).toBe('Principal Engineer Resume');
    expect(patchPayloads[1]?.content?.personal.fullName).toBe('Updated Name');
  });

  it('TC-FIX-003: deleting last guest draft persists 0 drafts and visiting /builder safely creates 1 fresh draft', async () => {
    const user = userEvent.setup();
    const onlyDraft = createNewDraft('Sole Local Draft');
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 2, drafts: [onlyDraft], activeDraftId: onlyDraft.id }),
    );
    useCvBuilderStore.setState({
      drafts: [onlyDraft],
      activeDraftId: onlyDraft.id,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') {
        return jsonResponse({ success: true, data: { status: 'ok' } });
      }
      return jsonResponse(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } },
        401,
      );
    });

    renderApp(['/dashboard']);
    await screen.findByText('Sole Local Draft');

    await user.click(screen.getByRole('button', { name: 'Delete Sole Local Draft' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await screen.findByText('No resumes yet');
    expect(screen.getByText('Showing 0 of 0')).toBeTruthy();

    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      drafts?: unknown[];
      activeDraftId?: string;
    };
    expect(persisted.drafts).toEqual([]);
    expect(persisted.activeDraftId).toBe('');

    cleanup();

    // Visiting /builder/<deleted-id> with 0 drafts redirects to /dashboard (no ghost fallback)
    renderApp([`/builder/${onlyDraft.id}`]);
    await screen.findByText('No resumes yet');
    expect(useCvBuilderStore.getState().drafts).toHaveLength(0);

    cleanup();

    // Visiting /builder directly with 0 drafts (even under StrictMode) creates exactly 1 fresh draft
    renderApp(['/builder'], true);
    await waitFor(() => {
      const state = useCvBuilderStore.getState();
      expect(state.drafts).toHaveLength(1);
      expect(screen.getByTestId('builder-path').textContent).toBe(`/builder/${state.drafts[0]!.id}`);
      expect(screen.getByTestId('builder-title').textContent).toBe('Untitled Resume');
    });
  });

  it('TC-FIX-004: window focus refetches Dashboard CVs and clean Builder CV while skipping dirty Builder CV', async () => {
    const user = userEvent.setup();
    let serverDoc = makeServerCv('cv-1', 'Tab 1 Title', 'Alice');
    let getCvsCount = 0;
    let getCvByIdCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.pathname === '/api/v1/health') {
        return Promise.resolve(jsonResponse({ success: true, data: { status: 'ok' } }));
      }
      if (url.pathname === '/api/v1/auth/me') {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SIGNED_IN_USER } }));
      }
      if (url.pathname === '/api/v1/users/me') {
        return Promise.resolve(jsonResponse({ success: true, data: QUOTA_SUMMARY }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        getCvsCount += 1;
        return Promise.resolve(jsonResponse({ success: true, data: [serverDoc] }));
      }
      if (url.pathname === '/api/v1/cvs/cv-1' && method === 'GET') {
        getCvByIdCount += 1;
        return Promise.resolve(jsonResponse({ success: true, data: serverDoc }));
      }
      if (url.pathname === '/api/v1/cvs/cv-1' && method === 'PATCH') {
        return new Promise<Response>(() => {
          // Intentionally keep PATCH pending to verify dirty focus skip
        });
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404),
      );
    });

    // 1. Dashboard window focus refetches latest server CVs
    renderApp(['/dashboard']);
    await screen.findByText('Tab 1 Title');
    expect(getCvsCount).toBe(1);

    serverDoc = makeServerCv('cv-1', 'Updated In Other Tab', 'Alice');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await screen.findByText('Updated In Other Tab');
    expect(getCvsCount).toBeGreaterThanOrEqual(2);

    // 2. Navigate to Builder: clean window focus refetches latest server CV
    await user.click(screen.getByRole('link', { name: /Open/i }));
    await waitFor(() => {
      expect(screen.getByTestId('builder-title').textContent).toBe('Updated In Other Tab');
    });
    const countAfterMount = getCvByIdCount;

    serverDoc = makeServerCv('cv-1', 'Fresh Cross-Tab Title', 'Bob');
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('builder-title').textContent).toBe('Fresh Cross-Tab Title');
      expect(screen.getByTestId('builder-fullname').textContent).toBe('Bob');
    });
    expect(getCvByIdCount).toBe(countAfterMount + 1);

    // 3. Edit locally (dirty/pending save): window focus MUST skip refetch and NOT clobber edits
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    expect(screen.getByTestId('builder-title').textContent).toBe('Staff Engineer Resume');

    serverDoc = makeServerCv('cv-1', 'Should Not Clobber', 'Stale');
    const countBeforeDirtyFocus = getCvByIdCount;
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(getCvByIdCount).toBe(countBeforeDirtyFocus);
    expect(screen.getByTestId('builder-title').textContent).toBe('Staff Engineer Resume');
  });
});
