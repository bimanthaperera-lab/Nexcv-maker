// @vitest-environment jsdom
import { createDefaultCvDesign, createEmptyCvContent, type UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetBuilderSyncForAuthChange } from '../builder/hooks/useBuilderSync';
import { STORAGE_KEY, useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { createNewDraft, cvDocumentToDraft } from '../builder/store/types';
import { AUTH_LOGOUT_STORAGE_KEY, AUTH_QUERY_KEY, purgeClientAuthState, useAuth } from './useAuth';

const USER_A: UserProfile = {
  id: 'user-a',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const USER_B: UserProfile = {
  ...USER_A,
  id: 'user-b',
  name: 'Jordan Lee',
  email: 'jordan@nexcv.dev',
};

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

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 60_000 }, mutations: { retry: false } },
  });
}

function seedGuestStorage(title = 'Guest Local Resume') {
  const draft = createNewDraft(title);
  draft.content.personal.fullName = 'Guest User';
  const raw = JSON.stringify({ drafts: [draft], activeDraftId: draft.id });
  window.localStorage.setItem(STORAGE_KEY, raw);
  return { draft, raw };
}

beforeEach(() => {
  vi.clearAllMocks();
  resetBuilderSyncForAuthChange();
  window.localStorage.clear();
  useCvBuilderStore.setState({
    drafts: [],
    activeDraftId: '',
    activeTemplateBundle: null,
    syncStatus: 'local',
    lastSavedAt: null,
    editRevision: 0,
  });
});

afterEach(() => {
  resetBuilderSyncForAuthChange();
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('useAuth — Store Isolation & Auth Transitions (TC-BLD-002)', () => {
  it('purges guest local drafts from Zustand on cold-boot authenticated hydrate without touching localStorage or server drafts', async () => {
    const { draft: guestDraft, raw: guestRaw } = seedGuestStorage('Cold Boot Guest Draft');
    const serverDraft = cvDocumentToDraft({
      id: 'server-cv-hydrated',
      userId: USER_A.id,
      title: 'Already Hydrated Cloud',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });
    useCvBuilderStore.setState({
      drafts: [guestDraft, serverDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: { slug: 'classic', name: 'Classic', html: '', css: '', version: '1' },
      lastSavedAt: guestDraft.updatedAt,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: USER_A } });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([serverDraft.id]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(serverDraft.id);
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);
  });

  it('clears Zustand for authenticated session on login without reloading guest localStorage', async () => {
    const { draft: guestDraft, raw: guestRaw } = seedGuestStorage('Pre-Login Guest Resume');
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: { slug: 'classic', name: 'Classic', html: '', css: '', version: '1' },
      lastSavedAt: guestDraft.updatedAt,
      syncStatus: 'local',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401);
      }
      if (url.pathname === '/api/v1/auth/refresh') {
        return jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401);
      }
      if (url.pathname === '/api/v1/auth/login' && method === 'POST') {
        return jsonResponse({ success: true, data: { user: USER_A } });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.loginMutation.mutateAsync({
        email: USER_A.email,
        password: 'Password123!',
      });
    });

    await waitFor(() => {
      expect(result.current.user?.id).toBe(USER_A.id);
    });

    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);
  });

  it('clears Zustand for authenticated session on register without reloading guest localStorage', async () => {
    const { draft: guestDraft, raw: guestRaw } = seedGuestStorage('Pre-Register Guest Resume');
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: { slug: 'classic', name: 'Classic', html: '', css: '', version: '1' },
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me' || url.pathname === '/api/v1/auth/refresh') {
        return jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401);
      }
      if (url.pathname === '/api/v1/auth/register' && method === 'POST') {
        return jsonResponse({ success: true, data: { user: USER_A } }, 201);
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.registerMutation.mutateAsync({
        name: USER_A.name,
        email: USER_A.email,
        password: 'Password123!',
      });
    });

    await waitFor(() => {
      expect(result.current.user?.id).toBe(USER_A.id);
    });

    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);
  });

  it('clears store cleanly on A->B user switch without loading guest drafts, while logout and purgeClientAuthState restore local drafts', async () => {
    const { draft: guestDraft } = seedGuestStorage('Restored Guest Draft');
    const serverDraft = cvDocumentToDraft({
      id: 'server-cv-a',
      userId: USER_A.id,
      title: 'User A Cloud Resume',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: USER_A } });
      }
      if (url.pathname === '/api/v1/auth/logout' && method === 'POST') {
        return jsonResponse({ success: true, data: { loggedOut: true } });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    await waitFor(() => {
      expect(result.current.user?.id).toBe(USER_A.id);
    });

    useCvBuilderStore.setState({
      drafts: [serverDraft],
      activeDraftId: serverDraft.id,
      syncStatus: 'saved',
    });

    // User A -> User B switch clears store without hydrating guest localStorage
    act(() => {
      queryClient.setQueryData(AUTH_QUERY_KEY, USER_B);
    });

    await waitFor(() => {
      expect(result.current.user?.id).toBe(USER_B.id);
    });
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');

    // Logout restores guest local drafts via purgeClientAuthState -> resetToLocalDrafts
    const resetLocalSpy = vi.spyOn(useCvBuilderStore.getState(), 'resetToLocalDrafts');
    await act(async () => {
      await result.current.logoutMutation.mutateAsync();
    });

    expect(resetLocalSpy).toHaveBeenCalled();
    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([guestDraft.id]);

    // Direct purgeClientAuthState also calls resetToLocalDrafts
    resetLocalSpy.mockClear();
    purgeClientAuthState(queryClient);
    expect(resetLocalSpy).toHaveBeenCalledTimes(1);
  });

  it('TC-GSB-005: mounting a second useAuth consumer while already authenticated preserves active local draft in Zustand', async () => {
    const activeLocalDraft = createNewDraft('Imported Guest Draft');
    activeLocalDraft.content.personal.fullName = 'Alex Imported';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: USER_A } });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEY, USER_A);

    const first = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => {
      expect(first.result.current.isAuthenticated).toBe(true);
    });

    useCvBuilderStore.setState({
      drafts: [activeLocalDraft],
      activeDraftId: activeLocalDraft.id,
      syncStatus: 'local',
    });

    const purgeSpy = vi.spyOn(useCvBuilderStore.getState(), 'purgeLocalDrafts');

    const second = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => {
      expect(second.result.current.isAuthenticated).toBe(true);
    });

    expect(purgeSpy).not.toHaveBeenCalled();
    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([activeLocalDraft.id]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(activeLocalDraft.id);
  });

  it('purgeClientAuthState cancels in-flight auth/me and cvs queries so late responses cannot resurrect session, and broadcasts logout key', async () => {
    let resolveMe!: (res: Response) => void;
    const mePromise = new Promise<Response>((res) => {
      resolveMe = res;
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/auth/me') {
        return mePromise;
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });

    expect(result.current.isLoading).toBe(true);

    act(() => {
      purgeClientAuthState(queryClient);
    });

    expect(cancelSpy).toHaveBeenCalledWith({ queryKey: AUTH_QUERY_KEY });
    expect(cancelSpy).toHaveBeenCalledWith({ queryKey: ['cvs'] });
    expect(window.localStorage.getItem(AUTH_LOGOUT_STORAGE_KEY)).toBeTruthy();

    await act(async () => {
      resolveMe(jsonResponse({ success: true, data: { user: USER_A } }));
      await Promise.resolve();
    });

    expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('reacts to cross-tab storage logout event by clearing auth and Zustand server CVs without ping-pong broadcast', async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [], activeDraftId: '' }));
    const serverDraft = cvDocumentToDraft({
      id: 'server-cv-cross-tab',
      userId: USER_A.id,
      title: 'Private Server Resume',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: USER_A } });
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEY, USER_A);
    queryClient.setQueryData(['cvs', USER_A.id], [serverDraft]);
    useCvBuilderStore.setState({
      drafts: [serverDraft],
      activeDraftId: serverDraft.id,
      syncStatus: 'saved',
    });

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    // Ignore storage removal (newValue === null)
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: AUTH_LOGOUT_STORAGE_KEY,
          newValue: null,
        }),
      );
    });
    expect(queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY)?.id).toBe(USER_A.id);

    // Cross-tab logout event clears auth and Zustand server CVs without broadcasting back
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: AUTH_LOGOUT_STORAGE_KEY,
          newValue: '1700000000000-0.123',
        }),
      );
    });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(false);
    });
    expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
    expect(queryClient.getQueryData(['cvs', USER_A.id])).toBeUndefined();
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('logoutAllMutation purges client auth and builder state even when API returns an error (onSettled)', async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [], activeDraftId: '' }));
    const serverDraft = cvDocumentToDraft({
      id: 'server-cv-logout-all',
      userId: USER_A.id,
      title: 'Server Resume Before Logout All Error',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: createEmptyCvContent(),
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: USER_A } });
      }
      if (url.pathname === '/api/v1/auth/logout-all' && method === 'POST') {
        return jsonResponse(
          { success: false, error: { code: 'INTERNAL_ERROR', message: 'Server error' } },
          500,
        );
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEY, USER_A);
    useCvBuilderStore.setState({
      drafts: [serverDraft],
      activeDraftId: serverDraft.id,
      syncStatus: 'saved',
    });

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper(queryClient) });
    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    await act(async () => {
      await expect(result.current.logoutAllMutation.mutateAsync()).rejects.toThrow();
    });

    expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
  });
});
