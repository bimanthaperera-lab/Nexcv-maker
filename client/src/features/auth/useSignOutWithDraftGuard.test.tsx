// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CreateCvInput,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetBuilderSyncForAuthChange, useBuilderSync } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import {
  getGuestPhoto,
  resetGuestPhotoStoreForTests,
  saveGuestPhoto,
} from '../builder/store/guestPhotoStore';
import { STORAGE_KEY } from '../builder/store/persistence';
import { createNewDraft, type StudioCvDraft } from '../builder/store/types';
import { readMeaningfulGuestDrafts } from '../dashboard/guestDraftStorage';
import { AUTH_QUERY_KEY } from './useAuth';
import { useSignOutWithDraftGuard } from './useSignOutWithDraftGuard';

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

const EMPTY_STORAGE_SENTINEL = JSON.stringify({ drafts: [], activeDraftId: '' });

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

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function makeMeaningfulDraft(id: string, title: string, fullName: string): StudioCvDraft {
  const draft = createNewDraft(title);
  return {
    ...draft,
    id,
    templateSlug: 'modern-minimal',
    design: { ...createDefaultCvDesign(), accentColor: '#0F766E' },
    content: {
      ...createEmptyCvContent(),
      personal: { ...createEmptyCvContent().personal, fullName },
      summary: `Summary for ${fullName}`,
    },
  };
}

function makeServerDoc(id: string, input: CreateCvInput): CvDocument {
  return {
    id,
    userId: SIGNED_IN_USER.id,
    title: input.title,
    templateSlug: input.templateSlug ?? null,
    design: { ...createDefaultCvDesign(), ...input.design },
    content: input.content ?? createEmptyCvContent(),
    isPublic: false,
    shareSlug: null,
    createdAt: '2026-04-05T10:00:00.000Z',
    updatedAt: '2026-04-05T10:00:00.000Z',
  };
}

function seedLocalDrafts(drafts: StudioCvDraft[]): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ drafts, activeDraftId: drafts[0]?.id ?? '' }),
  );
}

interface MockFetchOptions {
  onCreatePost?: (body: CreateCvInput, callIndex: number) => Promise<Response> | Response;
  onLogoutPost?: () => Promise<Response> | Response;
}

function setupMockFetch(options: MockFetchOptions = {}) {
  const postedTitles: string[] = [];
  let logoutCalls = 0;

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = parseUrl(input);
    const method = (init?.method ?? 'GET').toUpperCase();

    if (url.pathname === '/api/v1/auth/me' && method === 'GET') {
      return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
    }
    if (url.pathname === '/api/v1/auth/logout' && method === 'POST') {
      logoutCalls += 1;
      if (options.onLogoutPost) {
        return options.onLogoutPost();
      }
      return jsonResponse({ success: true, data: { loggedOut: true } });
    }
    if (url.pathname === '/api/v1/cvs' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
      postedTitles.push(body.title);
      const callIndex = postedTitles.length;
      if (options.onCreatePost) {
        return options.onCreatePost(body, callIndex);
      }
      return jsonResponse({ success: true, data: makeServerDoc(`srv-${callIndex}`, body) }, 201);
    }

    return jsonResponse(
      { success: false, error: { code: 'NOT_FOUND', message: 'Not found' } },
      404,
    );
  });

  return {
    postedTitles,
    getLogoutCalls: () => logoutCalls,
  };
}

function renderGuardHook(initialEntry = '/dashboard') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, SIGNED_IN_USER);

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(MemoryRouter, { initialEntries: [initialEntry] }, children),
    );

  const rendered = renderHook(
    () => ({
      guard: useSignOutWithDraftGuard(),
      location: useLocation(),
    }),
    { wrapper },
  );

  return { ...rendered, queryClient };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetBuilderSyncForAuthChange();
  resetGuestPhotoStoreForTests();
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
  resetGuestPhotoStoreForTests();
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('useSignOutWithDraftGuard', () => {
  it('TC-SOG-001: fast path with 0 drafts and with untouched starter draft signs out directly without opening modal', async () => {
    const successToast = vi.spyOn(toast, 'success').mockImplementation(() => '');
    const mock1 = setupMockFetch();
    const view1 = renderGuardHook('/dashboard');

    let opened = true;
    await act(async () => {
      opened = await view1.result.current.guard.requestSignOut();
    });

    expect(opened).toBe(false);
    expect(view1.result.current.guard.isOpen).toBe(false);
    expect(mock1.postedTitles).toEqual([]);
    expect(mock1.getLogoutCalls()).toBe(1);
    expect(view1.result.current.location.pathname).toBe('/');
    expect(successToast).toHaveBeenCalledWith('Signed out.');

    view1.unmount();
    vi.restoreAllMocks();

    const successToast2 = vi.spyOn(toast, 'success').mockImplementation(() => '');
    seedLocalDrafts([createNewDraft('Software Engineer Resume')]);
    const mock2 = setupMockFetch();
    const view2 = renderGuardHook('/builder');

    let openedStarter = true;
    await act(async () => {
      openedStarter = await view2.result.current.guard.requestSignOut();
    });

    expect(openedStarter).toBe(false);
    expect(view2.result.current.guard.isOpen).toBe(false);
    expect(mock2.postedTitles).toEqual([]);
    expect(mock2.getLogoutCalls()).toBe(1);
    expect(view2.result.current.location.pathname).toBe('/');
    expect(successToast2).toHaveBeenCalledWith('Signed out.');
  });

  it('TC-SOG-002: Save & Sign out uploads 2 drafts sequentially with progress, empties storage, avoids store server-flip mid-upload, then signs out', async () => {
    const draft1 = makeMeaningfulDraft('local-1', 'Frontend Resume', 'Maya Lin');
    const draft2 = makeMeaningfulDraft('local-2', 'Staff Resume', 'Devon Park');
    seedLocalDrafts([draft1, draft2]);
    useCvBuilderStore.getState().hydrateLocalDrafts([draft1, draft2], draft1.id);

    const firstDeferred = createDeferred<Response>();
    let activeCalls = 0;
    let maxConcurrentCalls = 0;

    const mock = setupMockFetch({
      onCreatePost: async (body, callIndex) => {
        activeCalls += 1;
        maxConcurrentCalls = Math.max(maxConcurrentCalls, activeCalls);
        try {
          if (callIndex === 1) {
            return await firstDeferred.promise;
          }
          return jsonResponse({ success: true, data: makeServerDoc(`srv-${callIndex}`, body) }, 201);
        } finally {
          activeCalls -= 1;
        }
      },
    });

    const { result } = renderGuardHook('/builder');

    let opened = false;
    await act(async () => {
      opened = await result.current.guard.requestSignOut();
    });

    expect(opened).toBe(true);
    expect(result.current.guard.isOpen).toBe(true);
    expect(result.current.guard.drafts.map((d) => d.id)).toEqual(['local-1', 'local-2']);
    expect(mock.getLogoutCalls()).toBe(0);

    let savePromise!: Promise<void>;
    act(() => {
      savePromise = result.current.guard.handleSaveAndSignOut();
    });

    await waitFor(() => {
      expect(result.current.guard.phase).toBe('saving');
      expect(result.current.guard.activeAction).toBe('save');
      expect(result.current.guard.isBusy).toBe(true);
      expect(result.current.guard.progress).toEqual({ current: 1, total: 2 });
    });

    // Store must remain local (not flipped to server drafts) while saving to prevent /builder unmount
    expect(useCvBuilderStore.getState().drafts.some((d) => d.isServerBacked)).toBe(false);

    await act(async () => {
      firstDeferred.resolve(
        jsonResponse(
          { success: true, data: makeServerDoc('srv-1', { title: draft1.title, templateSlug: null }) },
          201,
        ),
      );
      await savePromise;
    });

    expect(maxConcurrentCalls).toBe(1);
    expect(mock.postedTitles).toEqual(['Frontend Resume', 'Staff Resume']);
    expect(mock.getLogoutCalls()).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(result.current.guard.isOpen).toBe(false);
    expect(result.current.guard.isBusy).toBe(false);
    expect(result.current.location.pathname).toBe('/');
  });

  it('TC-SOG-004: Discard & Sign out wipes STORAGE_KEY synchronously before logout, makes 0 createCvApi calls, empties Zustand drafts, and navigates /', async () => {
    const draft = makeMeaningfulDraft('local-discard', 'Private PII Resume', 'Ada Lovelace');
    seedLocalDrafts([draft]);
    useCvBuilderStore.getState().hydrateLocalDrafts([draft], draft.id);

    const logoutDeferred = createDeferred<Response>();
    let storageDuringLogout: string | null = null;

    const mock = setupMockFetch({
      onLogoutPost: () => {
        storageDuringLogout = localStorage.getItem(STORAGE_KEY);
        return logoutDeferred.promise;
      },
    });

    const { result } = renderGuardHook('/builder');

    await act(async () => {
      await result.current.guard.requestSignOut();
    });

    let discardPromise!: Promise<void>;
    act(() => {
      discardPromise = result.current.guard.handleDiscardAndSignOut();
    });

    await waitFor(() => {
      expect(result.current.guard.phase).toBe('signing-out');
      expect(result.current.guard.activeAction).toBe('discard');
      expect(storageDuringLogout).toBe(EMPTY_STORAGE_SENTINEL);
    });

    await act(async () => {
      logoutDeferred.resolve(jsonResponse({ success: true, data: { loggedOut: true } }));
      await discardPromise;
    });

    expect(mock.postedTitles).toEqual([]);
    expect(mock.getLogoutCalls()).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(result.current.guard.isOpen).toBe(false);
    expect(result.current.location.pathname).toBe('/');
  });

  it('TC-SOG-005: Cancel while idle closes modal without logout or touching drafts; Cancel is ignored while busy', async () => {
    const draft = makeMeaningfulDraft('local-cancel', 'Cancel Resume', 'Grace Hopper');
    seedLocalDrafts([draft]);
    const initialRaw = localStorage.getItem(STORAGE_KEY);

    const postDeferred = createDeferred<Response>();
    const mock = setupMockFetch({
      onCreatePost: () => postDeferred.promise,
    });

    const { result } = renderGuardHook('/dashboard');

    await act(async () => {
      await result.current.guard.requestSignOut();
    });
    expect(result.current.guard.isOpen).toBe(true);

    act(() => {
      result.current.guard.handleCancel();
    });
    expect(result.current.guard.isOpen).toBe(false);
    expect(mock.getLogoutCalls()).toBe(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(initialRaw);

    // Re-open and start saving; handleCancel must be ignored while busy
    await act(async () => {
      await result.current.guard.requestSignOut();
    });

    let savePromise!: Promise<void>;
    act(() => {
      savePromise = result.current.guard.handleSaveAndSignOut();
    });

    await waitFor(() => {
      expect(result.current.guard.isBusy).toBe(true);
    });

    act(() => {
      result.current.guard.handleCancel();
    });
    expect(result.current.guard.isOpen).toBe(true);
    expect(result.current.guard.isBusy).toBe(true);

    await act(async () => {
      postDeferred.resolve(
        jsonResponse(
          { success: true, data: makeServerDoc('srv-1', { title: draft.title, templateSlug: null }) },
          201,
        ),
      );
      await savePromise;
    });
  });

  it('TC-SOG-006: partial failure keeps modal open with only failed draft and error without signing out; Retry uploads only failed draft then signs out', async () => {
    const draft1 = makeMeaningfulDraft('local-1', 'Draft One', 'Katherine Johnson');
    const draft2 = makeMeaningfulDraft('local-2', 'Draft Two', 'Margaret Hamilton');
    seedLocalDrafts([draft1, draft2]);
    useCvBuilderStore.getState().hydrateLocalDrafts([draft1, draft2], draft1.id);

    const mock = setupMockFetch({
      onCreatePost: (body, callIndex) => {
        if (callIndex === 2) {
          return jsonResponse(
            {
              success: false,
              error: { code: 'SERVICE_UNAVAILABLE', message: 'Database temporarily unavailable' },
            },
            503,
          );
        }
        return jsonResponse({ success: true, data: makeServerDoc(`srv-${callIndex}`, body) }, 201);
      },
    });

    const { result } = renderGuardHook('/builder');

    await act(async () => {
      await result.current.guard.requestSignOut();
    });

    await act(async () => {
      await result.current.guard.handleSaveAndSignOut();
    });

    expect(mock.postedTitles).toEqual(['Draft One', 'Draft Two']);
    expect(mock.getLogoutCalls()).toBe(0);
    expect(result.current.guard.isOpen).toBe(true);
    expect(result.current.guard.phase).toBe('idle');
    expect(result.current.guard.isBusy).toBe(false);
    expect(result.current.guard.drafts.map((d) => d.id)).toEqual(['local-2']);
    expect(result.current.guard.error).toEqual({
      importedCount: 1,
      failedCount: 1,
      message: 'Database temporarily unavailable',
    });
    expect(readMeaningfulGuestDrafts().map((d) => d.id)).toEqual(['local-2']);
    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual(['local-2']);

    // Retry uploads only Draft Two and then signs out
    await act(async () => {
      await result.current.guard.handleSaveAndSignOut();
    });

    expect(mock.postedTitles).toEqual(['Draft One', 'Draft Two', 'Draft Two']);
    expect(mock.getLogoutCalls()).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(result.current.guard.isOpen).toBe(false);
    expect(result.current.location.pathname).toBe('/');
  });

  it('TC-SOG-007: full failure does not sign out, preserves draft in storage, and allows user to Discard afterward', async () => {
    const draft = makeMeaningfulDraft('local-fail', 'Blocked Draft', 'Alan Turing');
    seedLocalDrafts([draft]);
    useCvBuilderStore.getState().hydrateLocalDrafts([draft], draft.id);
    const initialRaw = localStorage.getItem(STORAGE_KEY);

    const mock = setupMockFetch({
      onCreatePost: () =>
        jsonResponse(
          { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
          429,
        ),
    });

    const { result } = renderGuardHook('/dashboard');

    await act(async () => {
      await result.current.guard.requestSignOut();
    });

    await act(async () => {
      await result.current.guard.handleSaveAndSignOut();
    });

    expect(mock.getLogoutCalls()).toBe(0);
    expect(result.current.guard.isOpen).toBe(true);
    expect(result.current.guard.error).toEqual({
      importedCount: 0,
      failedCount: 1,
      message: 'Too many requests',
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(initialRaw);

    // User chooses Discard & Sign out after failure
    await act(async () => {
      await result.current.guard.handleDiscardAndSignOut();
    });

    expect(mock.getLogoutCalls()).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(result.current.guard.isOpen).toBe(false);
    expect(result.current.location.pathname).toBe('/');
  });

  it('TC-SOG-010: logout API 500 fallback after Discard and Save shows fallback error toast, navigates /, and still wipes PII on Discard', async () => {
    // 1. Discard + 500
    const errorToast1 = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const draft1 = makeMeaningfulDraft('local-d', 'Discard 500', 'Secret Person');
    seedLocalDrafts([draft1]);
    useCvBuilderStore.getState().hydrateLocalDrafts([draft1], draft1.id);
    setupMockFetch({
      onLogoutPost: () =>
        jsonResponse({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Server error' } }, 500),
    });
    const view1 = renderGuardHook('/builder');

    await act(async () => {
      await view1.result.current.guard.requestSignOut();
    });
    await act(async () => {
      await view1.result.current.guard.handleDiscardAndSignOut();
    });

    expect(errorToast1).toHaveBeenCalledWith('Signed out locally, but the server request failed.');
    expect(view1.result.current.location.pathname).toBe('/');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);

    view1.unmount();
    vi.restoreAllMocks();
    localStorage.clear();

    // 2. Save + 500
    const errorToast2 = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const draft2 = makeMeaningfulDraft('local-s', 'Save 500', 'User Three');
    seedLocalDrafts([draft2]);
    setupMockFetch({
      onLogoutPost: () =>
        jsonResponse({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Server error' } }, 500),
    });
    const view2 = renderGuardHook('/dashboard');

    await act(async () => {
      await view2.result.current.guard.requestSignOut();
    });
    await act(async () => {
      await view2.result.current.guard.handleSaveAndSignOut();
    });

    expect(errorToast2).toHaveBeenCalledWith('Signed out locally, but the server request failed.');
    expect(view2.result.current.location.pathname).toBe('/');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
  });

  it('signing out from /builder/:id does not race navigate("/") with a stray guest draft redirect or create an unintended local draft', async () => {
    localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_SENTINEL);
    const serverCv: CvDocument = makeServerDoc('cv-active-signout', {
      title: 'Signed-In Cloud CV',
      templateSlug: null,
    });
    useCvBuilderStore.getState().hydrateServerDrafts([serverCv]);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me' && method === 'GET') {
        return jsonResponse({ success: true, data: { user: SIGNED_IN_USER } });
      }
      if (url.pathname === `/api/v1/cvs/${serverCv.id}` && method === 'GET') {
        return jsonResponse({ success: true, data: serverCv });
      }
      if (url.pathname === '/api/v1/auth/logout' && method === 'POST') {
        return jsonResponse({ success: true, data: { loggedOut: true } });
      }
      return jsonResponse({ success: true, data: [] });
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, SIGNED_IN_USER);

    let triggerSignOut!: () => Promise<boolean>;
    let observedPath = '';

    function BuilderRouteConsumer() {
      useBuilderSync(serverCv.id);
      const guard = useSignOutWithDraftGuard();
      const location = useLocation();
      triggerSignOut = guard.requestSignOut;
      observedPath = location.pathname;
      return null;
    }

    function HomeRouteConsumer() {
      const location = useLocation();
      observedPath = location.pathname;
      return null;
    }

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          MemoryRouter,
          { initialEntries: [`/builder/${serverCv.id}`] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/', element: createElement(HomeRouteConsumer) }),
            createElement(Route, { path: '/builder/:id', element: createElement(BuilderRouteConsumer) }),
            createElement(Route, { path: '/builder', element: createElement(BuilderRouteConsumer) }),
          ),
          children,
        ),
      );

    renderHook(() => null, { wrapper });

    await waitFor(() => {
      expect(observedPath).toBe(`/builder/${serverCv.id}`);
    });

    await act(async () => {
      await triggerSignOut();
    });

    await waitFor(() => {
      expect(observedPath).toBe('/');
    });

    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
  });

  it('photo-only starter draft triggers unsaved draft modal and Discard & sign out clears guestPhotoStore and localStorage', async () => {
    const photoOnlyStarter: StudioCvDraft = {
      ...createNewDraft('Software Engineer Resume'),
      id: 'local-photo-only',
      hasLocalPhoto: true,
    };
    seedLocalDrafts([photoOnlyStarter]);
    useCvBuilderStore.getState().hydrateLocalDrafts([photoOnlyStarter], photoOnlyStarter.id);

    const photoFile = new File(
      [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13])],
      'headshot.png',
      { type: 'image/png' },
    );
    await saveGuestPhoto(photoOnlyStarter.id, photoFile);
    expect(await getGuestPhoto(photoOnlyStarter.id)).not.toBeNull();

    const mock = setupMockFetch();
    const { result } = renderGuardHook('/builder');

    let opened = false;
    await act(async () => {
      opened = await result.current.guard.requestSignOut();
    });

    expect(opened).toBe(true);
    expect(result.current.guard.isOpen).toBe(true);
    expect(result.current.guard.drafts.map((d) => d.id)).toEqual([photoOnlyStarter.id]);
    expect(mock.getLogoutCalls()).toBe(0);

    await act(async () => {
      await result.current.guard.handleDiscardAndSignOut();
    });

    expect(mock.postedTitles).toEqual([]);
    expect(mock.getLogoutCalls()).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(await getGuestPhoto(photoOnlyStarter.id)).toBeNull();
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(result.current.guard.isOpen).toBe(false);
    expect(result.current.location.pathname).toBe('/');
  });
});
