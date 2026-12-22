// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type AccountQuotaSummaryResponse,
  type CreateCvInput,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetBuilderSyncForAuthChange } from '../builder/hooks/useBuilderSync';
import { STORAGE_KEY, useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { createNewDraft, type StudioCvDraft } from '../builder/store/types';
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
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');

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

function makeMeaningfulDraft(title: string, fullName = 'Alex Morgan'): StudioCvDraft {
  const draft = createNewDraft(title);
  draft.content.personal.fullName = fullName;
  return draft;
}

function seedLocalDrafts(drafts: StudioCvDraft[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts, activeDraftId: drafts[0]?.id ?? '' }));
}

interface MockServerOptions {
  authenticated?: boolean;
  initialServerDocs?: CvDocument[];
  onCreatePost?: (body: CreateCvInput, callIndex: number, serverDocs: CvDocument[]) => Promise<Response> | Response;
}

function setupMockFetch({ authenticated = true, initialServerDocs = [], onCreatePost }: MockServerOptions = {}) {
  const serverDocs: CvDocument[] = [...initialServerDocs];
  const postedTitles: string[] = [];

  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = parseUrl(input);
    const method = (init?.method ?? 'GET').toUpperCase();

    if (url.pathname === '/api/v1/health') {
      return Promise.resolve(jsonResponse({ success: true, data: { status: 'ok' } }));
    }
    if (url.pathname === '/api/v1/auth/me') {
      return Promise.resolve(
        authenticated
          ? jsonResponse({ success: true, data: { user: SIGNED_IN_USER } })
          : jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401),
      );
    }
    if (url.pathname === '/api/v1/users/me') {
      return Promise.resolve(jsonResponse({ success: true, data: QUOTA_SUMMARY }));
    }
    if (url.pathname === '/api/v1/cvs' && method === 'GET') {
      return Promise.resolve(jsonResponse({ success: true, data: [...serverDocs] }));
    }
    if (url.pathname === '/api/v1/cvs' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
      postedTitles.push(body.title);
      const callIndex = postedTitles.length;
      if (onCreatePost) {
        return Promise.resolve(onCreatePost(body, callIndex, serverDocs));
      }
      const created = makeServerCv(`server-cv-${callIndex}`, body.title, body.content?.personal.fullName ?? 'Alex Morgan');
      serverDocs.unshift(created);
      return Promise.resolve(jsonResponse({ success: true, data: created }, 201));
    }

    return Promise.resolve(jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404));
  });

  return { serverDocs, postedTitles };
}

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/builder/:id" element={<div>Builder route</div>} />
          <Route path="/login" element={<div>Login route</div>} />
          <Route path="/" element={<div>Landing route</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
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

describe('GuestDraftImportBanner & DashboardPage Guest-to-Cloud Integration', () => {
  it('TC-G2C-009: hides banner for guest users and for authenticated users with only an untouched starter draft', async () => {
    seedLocalDrafts([makeMeaningfulDraft('Staff Frontend Resume')]);
    setupMockFetch({ authenticated: false });
    renderDashboard();

    await screen.findByText(/Working in local draft mode/i);
    expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();

    cleanup();
    vi.restoreAllMocks();

    seedLocalDrafts([createNewDraft('Software Engineer Resume')]);
    setupMockFetch({ authenticated: true });
    renderDashboard();

    await screen.findByText(/Signed in as Alex Morgan/i);
    expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();
  });

  it('TC-G2C-010: renders single-draft banner with title chip and primary/secondary actions', async () => {
    seedLocalDrafts([makeMeaningfulDraft('Staff Frontend Resume')]);
    setupMockFetch({ authenticated: true });
    renderDashboard();

    const heading = await screen.findByRole('heading', { name: 'Unsaved browser draft' });
    const banner = heading.closest('section');
    expect(banner).toBeTruthy();

    const bannerScope = within(banner!);
    expect(bannerScope.getByText('Staff Frontend Resume')).toBeTruthy();
    expect(bannerScope.getByRole('button', { name: 'Save to my account' })).toBeTruthy();
    expect(bannerScope.getByRole('button', { name: 'Discard' })).toBeTruthy();
  });

  it('TC-G2C-011: displays 3 chips + overflow badge, shows progress while disabling Discard, imports all 4 drafts, and clears storage', async () => {
    const user = userEvent.setup();
    const titles = [
      'Staff Frontend Resume',
      'Backend Lead Resume',
      'Platform Architect CV',
      'Engineering Manager CV',
    ];
    seedLocalDrafts(titles.map((title) => makeMeaningfulDraft(title)));

    const firstPostDeferred = createDeferred<Response>();
    const { postedTitles } = setupMockFetch({
      authenticated: true,
      onCreatePost: (body, callIndex, serverDocs) => {
        const created = makeServerCv(`imported-${callIndex}`, body.title);
        serverDocs.unshift(created);
        if (callIndex === 1) {
          return firstPostDeferred.promise.then(() => jsonResponse({ success: true, data: created }, 201));
        }
        return jsonResponse({ success: true, data: created }, 201);
      },
    });

    renderDashboard();

    const heading = await screen.findByRole('heading', { name: 'Unsaved browser drafts' });
    const bannerScope = within(heading.closest('section')!);

    expect(bannerScope.getByText('Staff Frontend Resume')).toBeTruthy();
    expect(bannerScope.getByText('Backend Lead Resume')).toBeTruthy();
    expect(bannerScope.getByText('Platform Architect CV')).toBeTruthy();
    expect(bannerScope.queryByText('Engineering Manager CV')).toBeNull();
    expect(bannerScope.getByText('+1 more')).toBeTruthy();

    await user.click(bannerScope.getByRole('button', { name: 'Save to my account' }));

    await waitFor(() => {
      expect(bannerScope.getByRole('button', { name: 'Saving 1 of 4...' })).toBeTruthy();
    });
    expect((bannerScope.getByRole('button', { name: 'Discard' }) as HTMLButtonElement).disabled).toBe(true);

    await act(async () => {
      firstPostDeferred.resolve(jsonResponse({ success: true }, 201));
    });

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();
    });

    expect(postedTitles).toEqual(titles);
    for (const title of titles) {
      expect(await screen.findByText(title)).toBeTruthy();
    }
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"drafts":[],"activeDraftId":""}');
  });

  it('TC-G2C-012: handles partial 503 failure, shows alert + Retry save + remaining chip, and retries only failed draft without duplicates', async () => {
    const user = userEvent.setup();
    seedLocalDrafts([makeMeaningfulDraft('First Local Resume'), makeMeaningfulDraft('Second Local Resume')]);

    const { postedTitles } = setupMockFetch({
      authenticated: true,
      onCreatePost: (body, callIndex, serverDocs) => {
        if (callIndex === 2) {
          return jsonResponse(
            { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Database temporarily unavailable' } },
            503,
          );
        }
        const created = makeServerCv(`imported-${callIndex}`, body.title);
        serverDocs.unshift(created);
        return jsonResponse({ success: true, data: created }, 201);
      },
    });

    renderDashboard();

    const heading = await screen.findByRole('heading', { name: 'Unsaved browser drafts' });
    await user.click(within(heading.closest('section')!).getByRole('button', { name: 'Save to my account' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Saved 1 draft. 1 could not be saved:');
    expect(alert.textContent).toContain('Database temporarily unavailable');

    const updatedScope = within(screen.getByRole('heading', { name: 'Unsaved browser draft' }).closest('section')!);
    expect(updatedScope.getByText('Second Local Resume')).toBeTruthy();
    expect(updatedScope.queryByText('First Local Resume')).toBeNull();

    await user.click(updatedScope.getByRole('button', { name: 'Retry save' }));

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();
    });

    expect(postedTitles).toEqual(['First Local Resume', 'Second Local Resume', 'Second Local Resume']);
    expect(screen.getAllByText('First Local Resume')).toHaveLength(1);
    expect(screen.getAllByText('Second Local Resume')).toHaveLength(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"drafts":[],"activeDraftId":""}');
  });

  it('TC-G2C-013: Discard clears local drafts immediately without POSTs, keeps server CVs, and stays hidden on remount', async () => {
    const user = userEvent.setup();
    seedLocalDrafts([makeMeaningfulDraft('Local Draft One'), makeMeaningfulDraft('Local Draft Two')]);

    const { postedTitles } = setupMockFetch({
      authenticated: true,
      initialServerDocs: [makeServerCv('server-1', 'Existing Cloud Resume')],
    });

    const view = renderDashboard();

    const heading = await screen.findByRole('heading', { name: 'Unsaved browser drafts' });
    expect(await screen.findByText('Existing Cloud Resume')).toBeTruthy();

    await user.click(within(heading.closest('section')!).getByRole('button', { name: 'Discard' }));

    expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"drafts":[],"activeDraftId":""}');
    expect(postedTitles).toHaveLength(0);
    expect(screen.getByText('Existing Cloud Resume')).toBeTruthy();

    view.unmount();
    renderDashboard();

    await screen.findByText('Existing Cloud Resume');
    expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();
  });

  it('TC-G2C-014: hides banner automatically when another tab clears STORAGE_KEY via StorageEvent', async () => {
    seedLocalDrafts([makeMeaningfulDraft('Cross-Tab Local Resume')]);
    setupMockFetch({ authenticated: true });
    renderDashboard();

    await screen.findByRole('heading', { name: 'Unsaved browser draft' });

    const emptyPayload = '{"drafts":[],"activeDraftId":""}';
    await act(async () => {
      localStorage.setItem(STORAGE_KEY, emptyPayload);
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: emptyPayload }));
    });

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Unsaved browser draft/i })).toBeNull();
    });
  });

  it('TC-BLD-001: Discard purges guest drafts and activeTemplateBundle from Zustand while preserving server drafts', async () => {
    const user = userEvent.setup();
    const guestDraft = makeMeaningfulDraft('Discarded Guest Resume');
    seedLocalDrafts([guestDraft]);
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: {
        slug: 'classic-minimal',
        name: 'Classic',
        html: '<div />',
        css: '',
        version: '1',
      },
      lastSavedAt: guestDraft.updatedAt,
      syncStatus: 'local',
    });

    setupMockFetch({ authenticated: true, initialServerDocs: [] });
    const view = renderDashboard();

    const heading = await screen.findByRole('heading', { name: 'Unsaved browser draft' });
    await user.click(within(heading.closest('section')!).getByRole('button', { name: 'Discard' }));

    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"drafts":[],"activeDraftId":""}');
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    expect(useCvBuilderStore.getState().lastSavedAt).toBeNull();

    view.unmount();
    vi.restoreAllMocks();

    // With server CV present alongside stale guest draft in store, Discard removes only guest draft
    const secondGuest = makeMeaningfulDraft('Second Guest Resume');
    const serverCv = makeServerCv('server-keep-1', 'Kept Server Resume');
    seedLocalDrafts([secondGuest]);
    setupMockFetch({ authenticated: true, initialServerDocs: [serverCv] });
    renderDashboard();

    const secondHeading = await screen.findByRole('heading', { name: 'Unsaved browser draft' });
    expect(await screen.findByText('Kept Server Resume')).toBeTruthy();

    // Inject stale guest draft alongside server draft in Zustand to verify selective purge
    useCvBuilderStore.getState().hydrateServerDrafts([serverCv]);
    useCvBuilderStore.setState((s) => ({
      drafts: [secondGuest, ...s.drafts],
      activeDraftId: secondGuest.id,
      activeTemplateBundle: {
        slug: 'classic-minimal',
        name: 'Classic',
        html: '<div />',
        css: '',
        version: '1',
      },
    }));

    await user.click(within(secondHeading.closest('section')!).getByRole('button', { name: 'Discard' }));

    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"drafts":[],"activeDraftId":""}');
    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([serverCv.id]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(serverCv.id);
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
  });
});
