// @vitest-environment jsdom
import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CreateCvInput,
  type CvDocument,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionConfig } from 'framer-motion';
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

const EMPTY_STORAGE_SENTINEL = JSON.stringify({ drafts: [], activeDraftId: '' });

const createJsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');

function mockAuthFetch(user: UserProfile | null) {
  const requestedPaths: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = parseUrl(input);
    requestedPaths.push(url.pathname);
    if (url.pathname === '/api/v1/auth/me') {
      return user
        ? createJsonResponse({ success: true, data: { user } })
        : createJsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } }, 401);
    }
    if (url.pathname === '/api/v1/users/me' && user) {
      return createJsonResponse({
        success: true,
        data: {
          user,
          quota: {
            monthKey: '2026-04',
            pdfExportCount: 0,
            aiSummaryCount: 0,
            aiBulletsCount: 0,
            limits: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
          },
        },
      });
    }
    if (url.pathname === '/api/v1/templates') {
      return createJsonResponse({ success: true, data: [] });
    }
    return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
  return { requestedPaths };
}

function renderWithProviders(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
  });
  return render(
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </MotionConfig>,
  );
}

beforeEach(() => {
  localStorage.clear();
  document.body.style.overflow = '';
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.style.overflow = '';
});

describe('StudioHeader role-aware navigation & zero health polling (TC-UI-003, TC-UI-004)', () => {
  it('renders Guest nav links and zero API latency badge or /api/v1/health request', async () => {
    const { requestedPaths } = mockAuthFetch(null);

    renderWithProviders(<StudioHeader />);

    const header = screen.getByRole('banner');
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
    });

    const headerBrand = within(header).getByRole('link', { name: /Nex\s*CV/i });
    expect(headerBrand.getAttribute('href')).toBe('/');
    expect(headerBrand.textContent).toBe('NexCV');
    expect(within(nav).getByRole('link', { name: 'Templates' }).getAttribute('href')).toBe('/#templates');
    expect(within(nav).getByRole('link', { name: 'How it works' }).getAttribute('href')).toBe('/#how-it-works');
    expect(within(nav).getByRole('link', { name: 'FAQ' }).getAttribute('href')).toBe('/#faq');
    expect(within(nav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe('/builder');
    expect(within(nav).queryByRole('link', { name: 'Dashboard' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Admin' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('link', { name: 'Get started' }).getAttribute('href')).toBe('/register');

    expect(screen.queryByText(/API\s+\d+\s*ms/i)).toBeNull();
    expect(screen.queryByText(/API offline/i)).toBeNull();
    expect(requestedPaths).not.toContain('/api/v1/health');
  });

  it('renders User nav links, Account menu (Account settings + Sign out), and zero health polling', async () => {
    const user = userEvent.setup();
    const { requestedPaths } = mockAuthFetch(STANDARD_USER);

    renderWithProviders(<StudioHeader />);

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: 'Dashboard' })).toBeTruthy();
    });

    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/dashboard');
    expect(within(nav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe('/builder');
    expect(within(nav).queryByRole('link', { name: 'Templates' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Admin' })).toBeNull();

    const accountBtn = screen.getByRole('button', { name: `Account menu (${STANDARD_USER.name})` });
    expect(accountBtn.getAttribute('aria-haspopup')).toBe('menu');
    expect(accountBtn.getAttribute('aria-expanded')).toBe('false');

    await user.click(accountBtn);
    const menu = screen.getByRole('menu', { name: 'Account options' });
    expect(within(menu).getByRole('menuitem', { name: 'Account settings' })).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toBeTruthy();

    await user.click(within(menu).getByRole('menuitem', { name: 'Account settings' }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    expect(screen.queryByText(/API\s+\d+\s*ms/i)).toBeNull();
    expect(requestedPaths).not.toContain('/api/v1/health');
  });

  it('renders Admin link in addition to User links and zero health polling for admin users', async () => {
    const { requestedPaths } = mockAuthFetch(ADMIN_USER);

    renderWithProviders(<StudioHeader />);

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    await waitFor(() => {
      expect(within(nav).getByRole('link', { name: 'Admin' })).toBeTruthy();
    });

    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/dashboard');
    expect(within(nav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe('/builder');
    expect(within(nav).getByRole('link', { name: 'Admin' }).getAttribute('href')).toBe('/admin');
    expect(screen.getByRole('button', { name: `Account menu (${ADMIN_USER.name})` })).toBeTruthy();
    expect(screen.queryByText(/API\s+\d+\s*ms/i)).toBeNull();
    expect(requestedPaths).not.toContain('/api/v1/health');
  });
});

describe('StudioMobileDrawer accessibility & focus management (TC-UI-005)', () => {
  it('opens portal dialog, locks body scroll, traps Tab/Shift+Tab, and closes on Escape & backdrop restoring focus', async () => {
    const user = userEvent.setup();
    mockAuthFetch(null);

    renderWithProviders(<StudioHeader />);

    const trigger = screen.getByRole('button', { name: 'Open navigation menu' });
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
    });

    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Navigation menu' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.closest('header')).toBeNull();
    expect(document.body.contains(dialog)).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    // Official NexCV branding & Guest links in mobile drawer
    const drawerBrand = within(dialog).getByRole('link', { name: /Nex\s*CV/i });
    expect(drawerBrand.getAttribute('href')).toBe('/');
    expect(drawerBrand.textContent).toBe('NexCV');
    const mobileNav = within(dialog).getByRole('navigation', { name: 'Mobile navigation' });
    expect(within(mobileNav).getByRole('link', { name: 'Templates' }).getAttribute('href')).toBe('/#templates');
    expect(within(mobileNav).getByRole('link', { name: 'How it works' }).getAttribute('href')).toBe('/#how-it-works');
    expect(within(mobileNav).getByRole('link', { name: 'FAQ' }).getAttribute('href')).toBe('/#faq');
    expect(within(mobileNav).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe('/builder');
    expect(within(dialog).getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
    expect(within(dialog).getByRole('link', { name: 'Get started' }).getAttribute('href')).toBe('/register');

    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href]'),
    );
    expect(focusable.length).toBeGreaterThanOrEqual(4);
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    expect(document.activeElement).toBe(first);

    // Shift+Tab from first wraps to last
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);

    // Tab from last wraps back to first
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    // Escape closes drawer, unlocks body scroll, restores focus to trigger
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Navigation menu' })).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);

    // Reopen and dismiss via backdrop click
    await user.click(trigger);
    const reopened = screen.getByRole('dialog', { name: 'Navigation menu' });
    expect(document.body.style.overflow).toBe('hidden');

    const backdrop = reopened.previousElementSibling as HTMLElement | null;
    expect(backdrop).not.toBeNull();
    await user.click(backdrop!);

    expect(screen.queryByRole('dialog', { name: 'Navigation menu' })).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
  });
});

describe('StudioHomePage hero CTAs (TC-AUTH-NAV-005)', () => {
  it('renders Start building free and Browse templates for unauthenticated guests', async () => {
    mockAuthFetch(null);

    renderWithProviders(<StudioHomePage />);

    const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
    await waitFor(() => {
      expect(within(hero).getByRole('link', { name: 'Browse templates' })).toBeTruthy();
    });

    expect(within(hero).getByRole('link', { name: 'Start building free' }).getAttribute('href')).toBe('/builder');
    expect(within(hero).getByRole('link', { name: 'Browse templates' }).getAttribute('href')).toBe('/#templates');
    expect(within(hero).queryByRole('link', { name: 'My resumes' })).toBeNull();
    expect(within(hero).queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it('renders Open builder and My resumes for authenticated users', async () => {
    mockAuthFetch(STANDARD_USER);

    renderWithProviders(<StudioHomePage />);

    const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
    await waitFor(() => {
      expect(within(hero).getByRole('link', { name: 'My resumes' })).toBeTruthy();
    });

    expect(within(hero).getByRole('link', { name: 'Open builder' }).getAttribute('href')).toBe('/builder');
    expect(within(hero).getByRole('link', { name: 'My resumes' }).getAttribute('href')).toBe('/dashboard');
    expect(within(hero).queryByRole('link', { name: 'Sign in' })).toBeNull();
  });
});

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
    if (url.pathname === '/api/v1/auth/me') {
      return createJsonResponse({ success: true, data: { user: STANDARD_USER } });
    }
    if (url.pathname === '/api/v1/cvs' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
      postedTitles.push(body.title);
      if (options?.createStatus === 429) {
        return createJsonResponse({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } }, 429);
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

async function clickSignOutFromAccountMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: `Account menu (${STANDARD_USER.name})` }));
  await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));
}

describe('StudioHeader sign-out unsaved draft guard', () => {
  it('TC-SOG-001: signs out immediately without modal when 0 meaningful drafts exist', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'success').mockImplementation(() => '');
    const mock = mockSignOutGuardFetch();

    renderHeaderOnDashboard();
    await clickSignOutFromAccountMenu(user);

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
    await clickSignOutFromAccountMenu(user);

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
    await clickSignOutFromAccountMenu(user);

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
    await clickSignOutFromAccountMenu(user);

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save to account & sign out' }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain('Too many requests');
    });
    expect(within(dialog).getByRole('button', { name: 'Retry save & sign out' })).toBeTruthy();
    expect(mock.getLogoutCalls()).toBe(0);
    expect(screen.queryByTestId('route-probe')).toBeNull();
  });
});
