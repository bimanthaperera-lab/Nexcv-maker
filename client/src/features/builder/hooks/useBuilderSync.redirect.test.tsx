// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../../auth/useAuth';
import { useSignOutWithDraftGuard } from '../../auth/useSignOutWithDraftGuard';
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
  id: 'user-redirect-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const EMPTY_STORAGE_PAYLOAD = JSON.stringify({ drafts: [], activeDraftId: '' });

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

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

function makeServerCv(id: string, title: string, fullName = 'Alex Morgan'): CvDocument {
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

function makeMeaningfulGuestDraft(id: string, title: string, fullName: string): StudioCvDraft {
  const draft = createNewDraft(title);
  draft.id = id;
  draft.content.personal.fullName = fullName;
  return draft;
}

function RouteProbe({ label }: { label: string }) {
  const location = useLocation();
  return (
    <div data-testid="route-probe">
      {label}:{location.pathname}
    </div>
  );
}

function BuilderWithLocationProbe() {
  const location = useLocation();
  return (
    <>
      <div data-testid="builder-pathname">{location.pathname}</div>
      <BuilderPage />
    </>
  );
}

function renderBuilderRoute(initialPath: string, user: UserProfile | null) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  queryClient.setQueryData(AUTH_QUERY_KEY, user);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/dashboard" element={<RouteProbe label="dashboard" />} />
          <Route path="/builder" element={<BuilderWithLocationProbe />} />
          <Route path="/builder/:id" element={<BuilderWithLocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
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

describe('useBuilderSync — authenticated /builder redirect & guardrails', () => {
  it('TC-RDR-001: redirects signed-in user with 0 cloud CVs and empty local storage to /dashboard with friendly toast, never flashing editor or calling createCvApi', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const listDeferred = createDeferred<Response>();
    let createCvCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return listDeferred.promise;
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        createCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: makeServerCv('unexpected', 'Unexpected') }, 201));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    expect(screen.getByRole('status').textContent).toContain('Opening studio...');
    expect(screen.queryByRole('tablist', { name: 'Builder workspace mode' })).toBeNull();
    expect(screen.queryByLabelText('Resume title')).toBeNull();

    await act(async () => {
      listDeferred.resolve(jsonResponse({ success: true, data: [] }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(mockToast).toHaveBeenCalledWith('Create a new resume first to open the CV builder.', {
      id: 'builder-no-resume',
    });
    expect(mockToastError).not.toHaveBeenCalled();
    expect(createCvCalls).toBe(0);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
  });

  it('TC-GSB-006: signed-in user visiting /builder with 0 cloud CVs and meaningful local draft stays on /builder, hydrates local draft without API calls, preserves storage, and persists subsequent edits locally', async () => {
    const guestDraft = makeMeaningfulGuestDraft('guest-unsaved-1', 'Frontend Engineer CV', 'Jordan Guest');
    const initialStorageRaw = JSON.stringify({ drafts: [guestDraft], activeDraftId: guestDraft.id });
    localStorage.setItem(STORAGE_KEY, initialStorageRaw);

    let listCvCalls = 0;
    let createCvCalls = 0;
    let updateCvCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        listCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        createCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: makeServerCv('unexpected', 'Unexpected') }, 201));
      }
      if (url.pathname.startsWith('/api/v1/cvs/') && method === 'PATCH') {
        updateCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: makeServerCv('unexpected', 'Unexpected') }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByRole('tablist', { name: 'Builder workspace mode' })).not.toBeNull();
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Frontend Engineer CV');
    });

    expect(screen.getByTestId('builder-pathname').textContent).toBe('/builder');
    expect(screen.queryByTestId('route-probe')).toBeNull();
    expect(listCvCalls).toBe(0);
    expect(createCvCalls).toBe(0);
    expect(updateCvCalls).toBe(0);
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(initialStorageRaw);

    const storeState = useCvBuilderStore.getState();
    expect(storeState.activeDraftId).toBe(guestDraft.id);
    expect(storeState.syncStatus).toBe('local');
    expect(storeState.getActiveDraft().isServerBacked).toBeFalsy();

    // Subsequent edits persist to STORAGE_KEY without server autosave or kicking user out
    act(() => {
      useCvBuilderStore.getState().updatePersonal({ fullName: 'Jordan Edited' });
    });

    expect(screen.getByTestId('builder-pathname').textContent).toBe('/builder');
    expect(screen.getByRole('tablist', { name: 'Builder workspace mode' })).not.toBeNull();
    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      drafts: StudioCvDraft[];
      activeDraftId: string;
    };
    expect(persisted.activeDraftId).toBe(guestDraft.id);
    expect(persisted.drafts[0]?.content.personal.fullName).toBe('Jordan Edited');
    expect(useCvBuilderStore.getState().syncStatus).toBe('local');
    expect(updateCvCalls).toBe(0);
    expect(listCvCalls).toBe(0);
  });

  it('TC-GSB-007: signed-in user with cloud CVs AND meaningful local drafts stays on /builder with preferred local draft active (including after hard refresh)', async () => {
    const draftA = makeMeaningfulGuestDraft('guest-a', 'Draft Alpha', 'Alice Local');
    const draftB = makeMeaningfulGuestDraft('guest-b', 'Draft Beta', 'Bob Local');
    const initialRaw = JSON.stringify({ drafts: [draftA, draftB], activeDraftId: draftB.id });
    localStorage.setItem(STORAGE_KEY, initialRaw);

    const cloudCv = makeServerCv('cv-cloud-99', 'Cloud Principal CV', 'Alex Morgan');
    useCvBuilderStore.getState().hydrateServerDrafts([cloudCv]);

    let listCvCalls = 0;
    let createCvCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        listCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: [cloudCv] }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        createCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: cloudCv }, 201));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    const firstMount = renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Draft Beta');
    });

    expect(screen.getByTestId('builder-pathname').textContent).toBe('/builder');
    expect(useCvBuilderStore.getState().activeDraftId).toBe(draftB.id);
    expect(useCvBuilderStore.getState().getActiveDraft().isServerBacked).toBeFalsy();
    expect(listCvCalls).toBe(0);
    expect(createCvCalls).toBe(0);

    // Simulate hard refresh while signed in: unmount, clear in-memory store, re-mount /builder
    firstMount.unmount();
    useCvBuilderStore.setState({ drafts: [], activeDraftId: '', activeTemplateBundle: null, syncStatus: 'local' });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Draft Beta');
    });

    expect(screen.getByTestId('builder-pathname').textContent).toBe('/builder');
    expect(useCvBuilderStore.getState().activeDraftId).toBe(draftB.id);
    expect(listCvCalls).toBe(0);
    expect(createCvCalls).toBe(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(initialRaw);
  });

  it('TC-GSB-008: untouched starter draft in storage redirects signed-in user to /dashboard (0 cloud CVs) or /builder/:latestId (1+ cloud CVs) without editor flash', async () => {
    const untouchedStarter = createNewDraft('Software Engineer Resume');
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: [untouchedStarter], activeDraftId: untouchedStarter.id }),
    );

    const listDeferred = createDeferred<Response>();
    let createCvCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return listDeferred.promise;
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        createCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: makeServerCv('unexpected', 'Unexpected') }, 201));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    // (a) 0 cloud CVs
    const firstRender = renderBuilderRoute('/builder', SIGNED_IN_USER);
    expect(screen.getByRole('status').textContent).toContain('Opening studio...');
    expect(screen.queryByRole('tablist', { name: 'Builder workspace mode' })).toBeNull();

    await act(async () => {
      listDeferred.resolve(jsonResponse({ success: true, data: [] }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });
    expect(mockToast).toHaveBeenCalledWith('Create a new resume first to open the CV builder.', {
      id: 'builder-no-resume',
    });
    expect(createCvCalls).toBe(0);

    // (b) 1+ cloud CVs
    firstRender.unmount();
    mockToast.mockClear();
    useCvBuilderStore.setState({ drafts: [], activeDraftId: '' });

    const latestCv = makeServerCv('cv-latest-7', 'Latest Cloud Resume', 'Alex Morgan');
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: [latestCv] }));
      }
      if (url.pathname === `/api/v1/cvs/${latestCv.id}` && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: latestCv }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('builder-pathname').textContent).toBe(`/builder/${latestCv.id}`);
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Latest Cloud Resume');
    });
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('TC-GSB-009: after discarding local draft on dashboard (empty sentinel) with 0 cloud CVs, navigating to /builder redirects to /dashboard with zero createCvApi calls and no reappeared draft', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    let createCvCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.pathname === '/api/v1/cvs' && method === 'POST') {
        createCvCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: makeServerCv('unexpected', 'Unexpected') }, 201));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(mockToast).toHaveBeenCalledWith('Create a new resume first to open the CV builder.', {
      id: 'builder-no-resume',
    });
    expect(createCvCalls).toBe(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_PAYLOAD);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
  });

  it('TC-RDR-003: redirects signed-in user with existing cloud CVs from /builder to /builder/:id and opens live Builder editor with existingCv.title', async () => {
    const existingCv = makeServerCv('cv-cloud-42', 'Staff Platform Engineer', 'Alex Morgan');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: [existingCv] }));
      }
      if (url.pathname === `/api/v1/cvs/${existingCv.id}` && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: existingCv }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('builder-pathname').textContent).toBe(`/builder/${existingCv.id}`);
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe(existingCv.title);
    });

    expect(screen.getByRole('tablist', { name: 'Builder workspace mode' })).not.toBeNull();
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it('TC-GSB-010: guards signed-in Browser Back to /builder/guest-123 (404), never selects local guest draft or re-persists STORAGE_KEY, shows error toast, and redirects to /dashboard', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const staleGuestDraft = makeMeaningfulGuestDraft('guest-123', 'Discarded Guest CV', 'Secret Guest Name');
    useCvBuilderStore.setState({
      drafts: [staleGuestDraft],
      activeDraftId: '',
    });

    const getCvDeferred = createDeferred<Response>();

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs/guest-123' && method === 'GET') {
        return getCvDeferred.promise;
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder/guest-123', SIGNED_IN_USER);

    expect(screen.getByRole('status').textContent).toContain('Opening studio...');
    expect(screen.queryByDisplayValue('Discarded Guest CV')).toBeNull();
    expect(screen.queryByText('Secret Guest Name')).toBeNull();
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_PAYLOAD);

    await act(async () => {
      getCvDeferred.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(mockToastError).toHaveBeenCalledWith('Resume not found or inaccessible.', {
      id: 'builder-missing-resume',
    });
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_PAYLOAD);
  });

  it('TC-GSB-011: shows error toast and redirects to /dashboard when listCvsApi fails with 500 on /builder', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        return Promise.resolve(
          jsonResponse(
            { success: false, error: { code: 'INTERNAL_ERROR', message: 'Database unavailable' } },
            500,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(mockToastError).toHaveBeenCalledWith('Unable to load your resumes. Please try again.', {
      id: 'builder-no-resume',
    });
    expect(screen.queryByRole('tablist', { name: 'Builder workspace mode' })).toBeNull();
  });

  it('TC-RDR-006: renders normal Builder editor immediately in local draft mode for guest users with no redirect and no toast', async () => {
    const guestDraft = createNewDraft('Guest Starter Resume');
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Unauthenticated' } }, 401),
      ),
    );

    renderBuilderRoute('/builder', null);

    expect(screen.getByRole('tablist', { name: 'Builder workspace mode' })).not.toBeNull();
    const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
    expect(titleInput.value).toBe('Guest Starter Resume');
    expect(screen.queryByTestId('route-probe')).toBeNull();
    expect(screen.getByTestId('builder-pathname').textContent).toBe('/builder');
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it('signs out from /builder/:id, lands on /, and navigating back to /builder without refresh opens a blank Untitled Resume with reset UI state', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const serverCv = makeServerCv('cv-cloud-signout', 'Kasun Cloud Resume', 'Kasun Perera');
    serverCv.content.summary = 'Senior engineer with 10 years of MERN experience.';

    let signedOut = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === `/api/v1/cvs/${serverCv.id}` && method === 'GET') {
        return Promise.resolve(jsonResponse({ success: true, data: serverCv }));
      }
      if (url.pathname === '/api/v1/auth/logout' && method === 'POST') {
        signedOut = true;
        return Promise.resolve(jsonResponse({ success: true, data: { loggedOut: true } }));
      }
      if (url.pathname === '/api/v1/auth/me' && method === 'GET') {
        return Promise.resolve(
          signedOut
            ? jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401)
            : jsonResponse({ success: true, data: { user: SIGNED_IN_USER } }),
        );
      }
      if (url.pathname === '/api/v1/auth/refresh' && method === 'POST') {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    function BuilderWithSignOutButton() {
      const { requestSignOut } = useSignOutWithDraftGuard();
      const location = useLocation();
      return (
        <>
          <div data-testid="builder-pathname">{location.pathname}</div>
          <button type="button" onClick={() => void requestSignOut()}>
            Trigger Sign Out
          </button>
          <BuilderPage />
        </>
      );
    }

    function HomeWithBuilderLink() {
      const location = useLocation();
      return (
        <div data-testid="home-screen">
          <span data-testid="home-pathname">{location.pathname}</span>
          <Link to="/builder">Open Builder</Link>
        </div>
      );
    }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, SIGNED_IN_USER);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/builder/${serverCv.id}`]}>
          <Routes>
            <Route path="/" element={<HomeWithBuilderLink />} />
            <Route path="/dashboard" element={<RouteProbe label="dashboard" />} />
            <Route path="/builder" element={<BuilderWithLocationProbe />} />
            <Route path="/builder/:id" element={<BuilderWithSignOutButton />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Kasun Cloud Resume');
    });

    // Put workspace in non-default UI state before sign-out
    act(() => {
      useCvBuilderStore.getState().setActiveSection('experience');
      useCvBuilderStore.getState().setActiveTab('design');
      useCvBuilderStore.getState().setPreviewZoom(1.1);
    });

    // Sign out from /builder/:id -> must land cleanly on / without racing into /builder/:newId
    fireEvent.click(screen.getByRole('button', { name: 'Trigger Sign Out' }));

    await waitFor(() => {
      expect(screen.getByTestId('home-pathname').textContent).toBe('/');
    });

    // Navigate from Home / to /builder WITHOUT refreshing the page
    fireEvent.click(screen.getByRole('link', { name: 'Open Builder' }));

    await waitFor(() => {
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Untitled Resume');
    });

    const state = useCvBuilderStore.getState();
    expect(state.activeTab).toBe('content');
    expect(state.activeSection).toBe('personal');
    expect(state.previewZoom).toBe(0.75);
    expect(state.getActiveDraft().content.personal.fullName).toBe('');
    expect(state.getActiveDraft().content.summary).toBe('');
    expect(state.drafts.some((d) => d.isServerBacked)).toBe(false);
    expect(screen.queryByDisplayValue('Kasun Cloud Resume')).toBeNull();
  });

  it('reconciles stale in-memory local draft against empty STORAGE_KEY on guest /builder mount and opens blank Untitled Resume', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const staleDraft = makeMeaningfulGuestDraft('stale-local-1', 'Stale In-Memory CV', 'Old Person');
    useCvBuilderStore.setState({
      drafts: [staleDraft],
      activeDraftId: staleDraft.id,
      activeSection: 'experience',
      activeTab: 'design',
      previewZoom: 1.15,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401),
      ),
    );

    renderBuilderRoute('/builder', null);

    await waitFor(() => {
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Untitled Resume');
    });

    const state = useCvBuilderStore.getState();
    expect(state.getActiveDraft().content.personal.fullName).toBe('');
    expect(state.drafts.some((d) => d.id === staleDraft.id)).toBe(false);
    expect(state.activeTab).toBe('content');
    expect(state.activeSection).toBe('personal');
    expect(state.previewZoom).toBe(0.75);
  });

  it('purges client auth state and clears server CV when window focus refresh receives 401, while keeping non-401 errors non-fatal', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const serverCv = makeServerCv('cv-focus-401', 'Focus Sync Resume', 'Alex Morgan');
    let getCvCount = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === `/api/v1/cvs/${serverCv.id}` && method === 'GET') {
        getCvCount += 1;
        if (getCvCount === 1) {
          return Promise.resolve(jsonResponse({ success: true, data: serverCv }));
        }
        if (getCvCount === 2) {
          return Promise.resolve(
            jsonResponse({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Temporary outage' } }, 500),
          );
        }
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Session revoked' } }, 401),
        );
      }
      if (url.pathname === '/api/v1/auth/refresh' && method === 'POST') {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Revoked' } }, 401),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, SIGNED_IN_USER);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/builder/${serverCv.id}`]}>
          <Routes>
            <Route path="/dashboard" element={<RouteProbe label="dashboard" />} />
            <Route path="/builder" element={<BuilderWithLocationProbe />} />
            <Route path="/builder/:id" element={<BuilderWithLocationProbe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      const titleInput = screen.getByLabelText('Resume title') as HTMLInputElement;
      expect(titleInput.value).toBe('Focus Sync Resume');
    });

    // 1st focus -> 500 error stays non-fatal
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitFor(() => {
      expect(getCvCount).toBe(2);
    });
    expect(queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY)?.id).toBe(SIGNED_IN_USER.id);
    expect(useCvBuilderStore.getState().drafts.some((d) => d.id === serverCv.id)).toBe(true);

    // 2nd focus -> 401 after refresh fails purges auth state and clears server CV
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitFor(() => {
      expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
    });
    expect(useCvBuilderStore.getState().drafts.some((d) => d.isServerBacked)).toBe(false);
  });

  it('verifies stale in-memory server draft against listCvsApi on /builder, cleans Zustand, and redirects cleanly without 404 when server returns []', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const staleDeletedCv = makeServerCv('cv-stale-deleted', 'Deleted Cloud CV', 'Alex Morgan');
    useCvBuilderStore.getState().hydrateServerDrafts([staleDeletedCv]);
    expect(useCvBuilderStore.getState().drafts.some((d) => d.id === staleDeletedCv.id && d.isServerBacked)).toBe(true);

    let getDeletedCvCalls = 0;
    let listCvsCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/cvs' && method === 'GET') {
        listCvsCalls += 1;
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.pathname === `/api/v1/cvs/${staleDeletedCv.id}` && method === 'GET') {
        getDeletedCvCalls += 1;
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    renderBuilderRoute('/builder', SIGNED_IN_USER);

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(listCvsCalls).toBe(1);
    expect(getDeletedCvCalls).toBe(0);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(mockToast).toHaveBeenCalledWith('Create a new resume first to open the CV builder.', {
      id: 'builder-no-resume',
    });
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it('purges 404 deleted CV from Zustand store and React Query cache when visiting /builder/<deleted-id> directly', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
    const deletedCv = makeServerCv('cv-deleted-direct', 'Deleted Direct CV', 'Alex Morgan');
    const liveCv = makeServerCv('cv-live-direct', 'Live Cloud CV', 'Alex Morgan');
    useCvBuilderStore.getState().hydrateServerDrafts([deletedCv, liveCv]);

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === `/api/v1/cvs/${deletedCv.id}` && method === 'GET') {
        return Promise.resolve(
          jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: [] }));
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 60_000 } },
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, SIGNED_IN_USER);
    queryClient.setQueryData<CvDocument[]>(['cvs', SIGNED_IN_USER.id], [deletedCv, liveCv]);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/builder/${deletedCv.id}`]}>
          <Routes>
            <Route path="/dashboard" element={<RouteProbe label="dashboard" />} />
            <Route path="/builder" element={<BuilderWithLocationProbe />} />
            <Route path="/builder/:id" element={<BuilderWithLocationProbe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('dashboard:/dashboard');
    });

    expect(mockToastError).toHaveBeenCalledWith('Resume not found or inaccessible.', {
      id: 'builder-missing-resume',
    });
    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([liveCv.id]);
    expect(queryClient.getQueryData<CvDocument[]>(['cvs', SIGNED_IN_USER.id])?.map((d) => d.id)).toEqual([
      liveCv.id,
    ]);
  });
});
