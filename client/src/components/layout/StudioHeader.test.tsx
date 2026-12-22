// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CreateCvInput,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../../features/auth/useAuth';
import { useCvBuilderStore } from '../../features/builder/store/cvBuilderStore';
import { STORAGE_KEY } from '../../features/builder/store/persistence';
import { createNewDraft, type StudioCvDraft } from '../../features/builder/store/types';
import { StudioHomePage } from '../../features/landing/StudioHomePage';
import { StudioHeader } from './StudioHeader';

const STANDARD_USER: UserProfile = {
  id: 'user-1',
  name: 'Jordan Lee',
  email: 'jordan@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-04-01T10:00:00.000Z',
  updatedAt: '2026-04-01T10:00:00.000Z',
};

const ADMIN_USER: UserProfile = {
  ...STANDARD_USER,
  id: 'admin-1',
  name: 'Alex Morgan',
  email: 'admin@nexcv.dev',
  plan: 'pro',
  role: 'admin',
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function parseUrl(input: RequestInfo | URL): URL {
  return new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    'http://localhost',
  );
}

function mockAuthFetch(user: UserProfile | null) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = parseUrl(input);
    if (url.pathname === '/api/v1/health') {
      return createJsonResponse({ success: true, data: { status: 'ok' } });
    }
    if (url.pathname === '/api/v1/auth/me') {
      if (user) {
        return createJsonResponse({ success: true, data: { user } });
      }
      return createJsonResponse(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } },
        401,
      );
    }
    return createJsonResponse(
      { success: false, error: { code: 'NOT_FOUND', message: 'Not found' } },
      404,
    );
  });
}

function renderWithProviders(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('StudioHeader navigation visibility (TC-AUTH-NAV-004)', () => {
  it('hides Dashboard and Admin links for unauthenticated guests', async () => {
    mockAuthFetch(null);

    renderWithProviders(<StudioHeader />);

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Sign in' })).not.toBeNull();
    });

    expect(within(nav).getByRole('link', { name: 'Studio' }).getAttribute('href')).toBe('/');
    expect(within(nav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe(
      '/builder',
    );
    expect(within(nav).queryByRole('link', { name: 'Dashboard' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('shows Studio, Dashboard, and Builder (without Admin) for authenticated users', async () => {
    mockAuthFetch(STANDARD_USER);

    renderWithProviders(<StudioHeader />);

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toBeNull();
    });

    expect(within(nav).getByRole('link', { name: 'Studio' }).getAttribute('href')).toBe('/');
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe(
      '/dashboard',
    );
    expect(within(nav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe(
      '/builder',
    );
    expect(within(nav).queryByRole('link', { name: 'Admin' })).toBeNull();
  });

  it('shows Studio, Dashboard, Builder, and Admin for admin users', async () => {
    mockAuthFetch(ADMIN_USER);

    renderWithProviders(<StudioHeader />);

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: 'Admin' })).not.toBeNull();
    });

    expect(within(nav).getByRole('link', { name: 'Studio' }).getAttribute('href')).toBe('/');
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe(
      '/dashboard',
    );
    expect(within(nav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe(
      '/builder',
    );
    expect(within(nav).getByRole('link', { name: 'Admin' }).getAttribute('href')).toBe('/admin');
  });
});

describe('StudioHomePage hero CTAs (TC-AUTH-NAV-005)', () => {
  it('renders Open builder and Sign in for unauthenticated guests', async () => {
    mockAuthFetch(null);

    renderWithProviders(<StudioHomePage />);

    const main = screen.getByRole('main');
    await waitFor(() => {
      expect(within(main).getByRole('link', { name: 'Sign in' })).not.toBeNull();
    });

    expect(within(main).getByRole('link', { name: 'Open builder' }).getAttribute('href')).toBe(
      '/builder',
    );
    expect(within(main).getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
    expect(within(main).queryByRole('link', { name: 'My resumes' })).toBeNull();
  });

  it('renders Open builder and My resumes for authenticated users', async () => {
    mockAuthFetch(STANDARD_USER);

    renderWithProviders(<StudioHomePage />);

    const main = screen.getByRole('main');
    await waitFor(() => {
      expect(within(main).getByRole('link', { name: 'My resumes' })).not.toBeNull();
    });

    expect(within(main).getByRole('link', { name: 'Open builder' }).getAttribute('href')).toBe(
      '/builder',
    );
    expect(within(main).getByRole('link', { name: 'My resumes' }).getAttribute('href')).toBe(
      '/dashboard',
    );
    expect(within(main).queryByRole('link', { name: 'Sign in' })).toBeNull();
  });
});

const EMPTY_STORAGE_SENTINEL = JSON.stringify({ drafts: [], activeDraftId: '' });

function makeMeaningfulDraft(id: string, title: string, fullName: string): StudioCvDraft {
  const draft = createNewDraft(title);
  return {
    ...draft,
    id,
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
    userId: STANDARD_USER.id,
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

function RouteProbe() {
  const location = useLocation();
  return <main data-testid="route-probe">{location.pathname}</main>;
}

function renderHeaderOnDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  queryClient.setQueryData(AUTH_QUERY_KEY, STANDARD_USER);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<StudioHeader />} />
          <Route path="/" element={<RouteProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockSignOutGuardFetch(options?: { createStatus?: number }) {
  const postedTitles: string[] = [];
  let logoutCalls = 0;

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = parseUrl(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (url.pathname === '/api/v1/health') {
      return createJsonResponse({ success: true, data: { status: 'ok' } });
    }
    if (url.pathname === '/api/v1/auth/me') {
      return createJsonResponse({ success: true, data: { user: STANDARD_USER } });
    }
    if (url.pathname === '/api/v1/cvs' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
      postedTitles.push(body.title);
      if (options?.createStatus === 429) {
        return createJsonResponse(
          { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
          429,
        );
      }
      return createJsonResponse({ success: true, data: makeServerDoc('srv-1', body) }, 201);
    }
    if (url.pathname === '/api/v1/auth/logout' && method === 'POST') {
      logoutCalls += 1;
      return createJsonResponse({ success: true, data: { loggedOut: true } });
    }
    return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });

  return { postedTitles, getLogoutCalls: () => logoutCalls };
}

describe('StudioHeader sign-out unsaved draft guard', () => {
  it('TC-SOG-001: signs out immediately without modal when 0 meaningful drafts exist', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'success').mockImplementation(() => '');
    const mock = mockSignOutGuardFetch();

    renderHeaderOnDashboard();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('/');
    });
    expect(mock.postedTitles).toEqual([]);
    expect(mock.getLogoutCalls()).toBe(1);
  });

  it('TC-SOG-002: opens modal, saves draft via createCvApi, empties STORAGE_KEY, signs out and navigates /', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'success').mockImplementation(() => '');
    const draft = makeMeaningfulDraft('local-1', 'Principal Engineer CV', 'Jordan Lee');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [draft], activeDraftId: draft.id }));
    const mock = mockSignOutGuardFetch();

    renderHeaderOnDashboard();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save to account & sign out' }));

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('/');
    });
    expect(mock.postedTitles).toEqual(['Principal Engineer CV']);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(mock.getLogoutCalls()).toBe(1);
  });

  it('TC-SOG-004: Discard & sign out clears STORAGE_KEY, empties Zustand drafts, signs out and navigates /', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'success').mockImplementation(() => '');
    const draft = makeMeaningfulDraft('local-discard', 'Private Draft CV', 'Jordan Lee');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [draft], activeDraftId: draft.id }));
    useCvBuilderStore.getState().hydrateLocalDrafts([draft], draft.id);
    const mock = mockSignOutGuardFetch();

    renderHeaderOnDashboard();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Discard & sign out' }));

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('/');
    });
    expect(mock.postedTitles).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(EMPTY_STORAGE_SENTINEL);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(mock.getLogoutCalls()).toBe(1);
  });

  it('TC-SOG-006: save failure (429) keeps modal open with role="alert" and Retry CTA without calling logout', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'error').mockImplementation(() => '');
    const draft = makeMeaningfulDraft('local-fail', 'Blocked Draft CV', 'Jordan Lee');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [draft], activeDraftId: draft.id }));
    const mock = mockSignOutGuardFetch({ createStatus: 429 });

    renderHeaderOnDashboard();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save to account & sign out' }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain('Too many requests');
    });
    expect(within(dialog).getByRole('button', { name: 'Retry save & sign out' })).not.toBeNull();
    expect(mock.getLogoutCalls()).toBe(0);
    expect(screen.queryByTestId('route-probe')).toBeNull();
  });
});
