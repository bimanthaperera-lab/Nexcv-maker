// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type AccountQuotaSummaryResponse,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { Link, MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRouteGuard } from '../auth/AuthRouteGuard';
import type { BuilderSavePayload } from '../builder/hooks/builderSyncQueue';
import { resetBuilderSyncForAuthChange, useBuilderSync } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { createNewDraft } from '../builder/store/types';
import { DashboardPage } from './DashboardPage';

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
          <Route
            path="/dashboard"
            element={
              <AuthRouteGuard>
                <DashboardPage />
              </AuthRouteGuard>
            }
          />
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
  mockToast.mockClear();
  mockToastError.mockClear();
  mockToast.success.mockClear();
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

    // Dashboard MUST immediately show the edited title & live thumbnail name without flashing 'Original Resume'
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

  it('TC-FIX-003 (TC-AUTH-NAV-006): guards /dashboard for guests and recovers guest /builder routes cleanly', async () => {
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

    // a. Unauthenticated guest visiting /dashboard redirects to /login
    renderApp(['/dashboard']);
    await screen.findByText('Login route');
    expect(screen.queryByText('No resumes yet')).toBeNull();

    cleanup();

    // b. Guest with 0 local drafts visiting /builder/<stale-id> creates 1 fresh draft and navigates to /builder/<newId>
    renderApp(['/builder/stale-draft-id']);
    await waitFor(() => {
      const state = useCvBuilderStore.getState();
      expect(state.drafts).toHaveLength(1);
      expect(state.drafts[0]!.title).toBe('Untitled Resume');
      expect(screen.getByTestId('builder-path').textContent).toBe(`/builder/${state.drafts[0]!.id}`);
      expect(screen.getByTestId('builder-title').textContent).toBe('Untitled Resume');
    });
    expect(screen.queryByText('Login route')).toBeNull();

    cleanup();

    // c. Guest with 1 local draft visiting /builder/<missing-id> selects existing draft and replaces URL
    const existingDraft = createNewDraft('Existing Local Draft');
    useCvBuilderStore.setState({
      drafts: [existingDraft],
      activeDraftId: existingDraft.id,
      syncStatus: 'local',
    });

    renderApp(['/builder/missing-draft-id']);
    await waitFor(() => {
      const state = useCvBuilderStore.getState();
      expect(state.drafts).toHaveLength(1);
      expect(state.activeDraftId).toBe(existingDraft.id);
      expect(screen.getByTestId('builder-path').textContent).toBe(`/builder/${existingDraft.id}`);
      expect(screen.getByTestId('builder-title').textContent).toBe('Existing Local Draft');
    });

    cleanup();

    // d. Guest with 0 local drafts visiting /builder under StrictMode creates exactly 1 fresh draft
    localStorage.clear();
    useCvBuilderStore.setState({
      drafts: [],
      activeDraftId: '',
      activeTemplateBundle: null,
      syncStatus: 'local',
      editRevision: 0,
    });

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

  it('deleting the last CV while an in-flight PATCH settles late does not resurrect it and clicking header Builder redirects cleanly without 404 toast', async () => {
    const user = userEvent.setup();
    let serverCvs: CvDocument[] = [makeServerCv('cv-last', 'Sole Resume', 'Alex Morgan')];
    const patchDeferred = createDeferred<Response>();
    let staleUpdatedDoc: CvDocument | null = null;
    let deleted = false;
    let getDeletedCvAfterDelete = 0;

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
        return Promise.resolve(jsonResponse({ success: true, data: [...serverCvs] }));
      }
      if (url.pathname === '/api/v1/cvs/cv-last' && method === 'GET') {
        if (deleted) {
          getDeletedCvAfterDelete += 1;
          return Promise.resolve(
            jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
          );
        }
        return Promise.resolve(jsonResponse({ success: true, data: serverCvs[0] }));
      }
      if (url.pathname === '/api/v1/cvs/cv-last' && method === 'PATCH') {
        const body = JSON.parse(String(init?.body ?? '{}')) as BuilderSavePayload;
        staleUpdatedDoc = {
          ...serverCvs[0]!,
          title: body.title ?? serverCvs[0]!.title,
          content: body.content ?? serverCvs[0]!.content,
          updatedAt: '2026-04-02T12:00:00.000Z',
        };
        return patchDeferred.promise;
      }
      if (url.pathname === '/api/v1/cvs/cv-last' && method === 'DELETE') {
        deleted = true;
        serverCvs = [];
        return Promise.resolve(jsonResponse({ success: true, data: { deleted: true } }));
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404),
      );
    });

    renderApp(['/dashboard']);
    await screen.findByText('Sole Resume');

    // Open in Builder, edit, and go back to Dashboard so PATCH is in-flight
    await user.click(screen.getByRole('link', { name: /Open/i }));
    await waitFor(() => {
      expect(screen.getByTestId('builder-title').textContent).toBe('Sole Resume');
    });
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    await user.click(screen.getByRole('link', { name: 'Back to Dashboard' }));
    await screen.findByText('Staff Engineer Resume');

    // Delete the CV on Dashboard while PATCH is still pending
    await user.click(screen.getByRole('button', { name: 'More actions for Staff Engineer Resume' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await screen.findByText('No resumes yet');

    // Settle the late in-flight PATCH with stale 200 OK data -> must be ignored, never resurrecting cv-last
    await act(async () => {
      patchDeferred.resolve(jsonResponse({ success: true, data: staleUpdatedDoc }));
    });
    await new Promise((resolve) => setTimeout(resolve, 25));

    expect(screen.getByText('No resumes yet')).toBeTruthy();
    expect(screen.queryByText('Staff Engineer Resume')).toBeNull();
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(mockToastError).not.toHaveBeenCalled();

    // Click header "Builder" link (/builder) -> must redirect cleanly to /dashboard with friendly toast
    await user.click(screen.getByRole('link', { name: 'Builder' }));

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith('Create a new resume first to open the CV builder.', {
        id: 'builder-no-resume',
      });
    });
    await screen.findByText('No resumes yet');
    expect(mockToastError).not.toHaveBeenCalled();
    expect(getDeletedCvAfterDelete).toBe(0);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
  });

  it('deleting 1 of 2 CVs with a late-failing in-flight PATCH opens the remaining live CV cleanly when clicking header Builder', async () => {
    const user = userEvent.setup();
    let serverCvs: CvDocument[] = [
      makeServerCv('cv-first', 'First Resume', 'Alex Morgan'),
      makeServerCv('cv-second', 'Second Resume', 'Alex Morgan'),
    ];
    const patchDeferred = createDeferred<Response>();
    let deletedFirst = false;
    let getFirstAfterDelete = 0;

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
        return Promise.resolve(jsonResponse({ success: true, data: [...serverCvs] }));
      }
      if (url.pathname === '/api/v1/cvs/cv-first' && method === 'GET') {
        if (deletedFirst) {
          getFirstAfterDelete += 1;
          return Promise.resolve(
            jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
          );
        }
        return Promise.resolve(jsonResponse({ success: true, data: serverCvs.find((c) => c.id === 'cv-first') }));
      }
      if (url.pathname === '/api/v1/cvs/cv-second' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: serverCvs.find((c) => c.id === 'cv-second') }));
      }
      if (url.pathname === '/api/v1/cvs/cv-first' && method === 'PATCH') {
        return patchDeferred.promise;
      }
      if (url.pathname === '/api/v1/cvs/cv-first' && method === 'DELETE') {
        deletedFirst = true;
        serverCvs = serverCvs.filter((c) => c.id !== 'cv-first');
        return Promise.resolve(jsonResponse({ success: true, data: { deleted: true } }));
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404),
      );
    });

    renderApp(['/dashboard']);
    await screen.findByText('First Resume');
    expect(screen.getByText('Second Resume')).toBeTruthy();

    // Open First Resume, edit it, return to Dashboard with deferred PATCH in-flight
    const openLinks = screen.getAllByRole('link', { name: /Open/i });
    await user.click(openLinks[0]!);
    await waitFor(() => {
      expect(screen.getByTestId('builder-path').textContent).toBe('/builder/cv-first');
    });
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    await user.click(screen.getByRole('link', { name: 'Back to Dashboard' }));
    await screen.findByText('Staff Engineer Resume');

    // Delete the edited CV on Dashboard
    await user.click(screen.getByRole('button', { name: 'More actions for Staff Engineer Resume' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(screen.queryByText('Staff Engineer Resume')).toBeNull();
    });
    expect(screen.getByText('Second Resume')).toBeTruthy();

    // Late in-flight PATCH fails with 404 after delete -> must NOT show bogus save failure toast
    await act(async () => {
      patchDeferred.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Resume not found' } }, 404),
      );
    });
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(mockToastError).not.toHaveBeenCalled();

    // Click header "Builder" -> opens remaining live CV (/builder/cv-second) cleanly without 404
    await user.click(screen.getByRole('link', { name: 'Builder' }));
    await waitFor(() => {
      expect(screen.getByTestId('builder-path').textContent).toBe('/builder/cv-second');
      expect(screen.getByTestId('builder-title').textContent).toBe('Second Resume');
    });
    expect(getFirstAfterDelete).toBe(0);
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it('recovers Dashboard CV list via onSettled refetch when DELETE fails with 500 after onMutate cancels initial GET /cvs', async () => {
    const user = userEvent.setup();
    const serverDoc = makeServerCv('cv-fail-delete', 'Resilient Resume', 'Alex Morgan');
    const patchDeferred = createDeferred<Response>();
    let getCvsCalls = 0;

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
        getCvsCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: [serverDoc] }));
      }
      if (url.pathname === '/api/v1/cvs/cv-fail-delete' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: serverDoc }));
      }
      if (url.pathname === '/api/v1/cvs/cv-fail-delete' && method === 'PATCH') {
        return patchDeferred.promise;
      }
      if (url.pathname === '/api/v1/cvs/cv-fail-delete' && method === 'DELETE') {
        return Promise.resolve(
          jsonResponse(
            { success: false, error: { code: 'INTERNAL_ERROR', message: 'Delete failed on server' } },
            500,
          ),
        );
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404),
      );
    });

    // Start directly on /builder/:id so Dashboard's ['cvs', userId] query cache starts empty
    renderApp(['/builder/cv-fail-delete']);
    await waitFor(() => {
      expect(screen.getByTestId('builder-title').textContent).toBe('Resilient Resume');
    });

    // Edit in Builder and navigate to Dashboard while PATCH is deferred -> initial GET /cvs is active/waiting
    await user.click(screen.getByRole('button', { name: 'Edit First' }));
    await user.click(screen.getByRole('link', { name: 'Back to Dashboard' }));
    await screen.findByText('Staff Engineer Resume');
    expect(getCvsCalls).toBe(0);

    // Trigger DELETE which fails with 500 after onMutate discards the pending save and cancels initial GET /cvs
    await user.click(screen.getByRole('button', { name: 'More actions for Staff Engineer Resume' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith('Delete failed on server');
    });

    // Close delete modal and verify Dashboard refetched GET /cvs via onSettled and shows the live CV (never stuck empty)
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(getCvsCalls).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Resilient Resume')).toBeTruthy();
    });
    expect(screen.queryByText('No resumes yet')).toBeNull();
  });
});
