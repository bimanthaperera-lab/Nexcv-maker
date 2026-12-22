// @vitest-environment jsdom
import type { UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../../auth/useAuth';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { createNewDraft } from '../store/types';
import { BuilderAccountMenu, getUserInitial } from './BuilderAccountMenu';
import { BuilderToolbar } from './BuilderToolbar';

const SAMPLE_USER: UserProfile = {
  id: 'user-1',
  name: 'Jordan Lee',
  email: 'jordan@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  avatarUrl: null,
  createdAt: '2026-04-01T00:00:00.000Z',
  updatedAt: '2026-04-01T00:00:00.000Z',
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function RouteProbe({ label }: { label: string }) {
  const location = useLocation();
  return (
    <main data-testid="route-probe">
      {label}: {location.pathname}
    </main>
  );
}

function renderToolbar(user: UserProfile | null) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  queryClient.setQueryData(AUTH_QUERY_KEY, user);

  const onMobilePaneChange = vi.fn();

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/builder']}>
        <Routes>
          <Route
            path="/builder"
            element={
              <div>
                <BuilderToolbar mobilePane="editor" onMobilePaneChange={onMobilePaneChange} />
                <div data-testid="outside-area">Outside workspace</div>
                <button type="button" data-testid="outside-button">
                  Outside action
                </button>
              </div>
            }
          />
          <Route path="/dashboard" element={<RouteProbe label="Dashboard route" />} />
          <Route path="/login" element={<RouteProbe label="Login route" />} />
          <Route path="/" element={<RouteProbe label="Home route" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  const freshDraft = createNewDraft('Product Designer Resume');
  useCvBuilderStore.setState({
    drafts: [freshDraft],
    activeDraftId: freshDraft.id,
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

describe('BuilderAccountMenu & BuilderToolbar auth-aware navigation', () => {
  it('TC-AUTH-NAV-008: renders guest Back to home link and Sign in link next to Export PDF with no avatar button', () => {
    renderToolbar(null);

    const backLink = screen.getByRole('link', { name: 'Back to home' });
    expect(backLink.getAttribute('href')).toBe('/');

    const exportButton = screen.getByRole('button', { name: 'Export PDF' });
    expect(exportButton).not.toBeNull();

    const signInLink = screen.getByRole('link', { name: 'Sign in' });
    expect(signInLink.getAttribute('href')).toBe('/login');

    expect(screen.queryByRole('button', { name: /Account menu for/i })).toBeNull();
  });

  it('TC-AUTH-NAV-009: derives uppercase user initials safely and renders accessible circular monogram trigger', () => {
    expect(getUserInitial('alice')).toBe('A');
    expect(getUserInitial('  Jordan Lee ')).toBe('J');
    expect(getUserInitial('')).toBe('U');
    expect(getUserInitial('   ')).toBe('U');
    expect(getUserInitial(null)).toBe('U');
    expect(getUserInitial(undefined)).toBe('U');

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, { ...SAMPLE_USER, name: 'alice' });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/builder']}>
          <BuilderAccountMenu />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Account menu for alice' });
    expect(trigger.textContent).toBe('A');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('TC-AUTH-NAV-010: renders signed-in Back to dashboard link, opens identity menu, navigates to Dashboard, and signs out with pending state', async () => {
    const user = userEvent.setup();
    const toastSuccessSpy = vi.spyOn(toast, 'success').mockImplementation(() => 'toast-id');

    let resolveLogout: ((response: Response) => void) | null = null;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, 'http://localhost');
      if (url.pathname === '/api/v1/auth/logout') {
        return new Promise<Response>((resolve) => {
          resolveLogout = resolve;
        });
      }
      return Promise.resolve(createJsonResponse({ success: true, data: { user: SAMPLE_USER } }));
    });

    // Part 1: Back arrow and Dashboard menu navigation
    renderToolbar(SAMPLE_USER);

    const backLink = screen.getByRole('link', { name: 'Back to dashboard' });
    expect(backLink.getAttribute('href')).toBe('/dashboard');

    const trigger = screen.getByRole('button', { name: 'Account menu for Jordan Lee' });
    await user.click(trigger);

    const menu = screen.getByRole('menu', { name: 'Account options' });
    expect(menu.textContent).toContain('Jordan Lee');
    expect(menu.textContent).toContain('jordan@nexcv.dev');

    await user.click(within(menu).getByRole('menuitem', { name: 'Dashboard' }));
    expect(screen.getByTestId('route-probe').textContent).toBe('Dashboard route: /dashboard');

    // Part 2: Re-mount toolbar and test Sign out pending disabled state -> Home navigation
    cleanup();
    renderToolbar(SAMPLE_USER);

    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    const signOutItem = screen.getByRole('menuitem', { name: 'Sign out' });
    await user.click(signOutItem);

    await waitFor(() => {
      const pendingButton = screen.getByRole('menuitem', {
        name: 'Signing out...',
      }) as HTMLButtonElement;
      expect(pendingButton.disabled).toBe(true);
    });

    expect(fetchSpy).toHaveBeenCalled();
    expect(resolveLogout).not.toBeNull();
    resolveLogout!(createJsonResponse({ success: true, data: { loggedOut: true } }));

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('Home route: /');
    });
    expect(toastSuccessSpy).toHaveBeenCalledWith('Signed out.');
  });

  it('TC-AUTH-NAV-010 (error fallback): navigates home with error toast when logout request fails', async () => {
    const user = userEvent.setup();
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => 'toast-err');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, 'http://localhost');
      if (url.pathname === '/api/v1/auth/logout') {
        return createJsonResponse(
          { success: false, error: { code: 'INTERNAL_ERROR', message: 'Server unavailable' } },
          500,
        );
      }
      return createJsonResponse({ success: true, data: { user: SAMPLE_USER } });
    });

    renderToolbar(SAMPLE_USER);

    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('Home route: /');
    });
    expect(toastErrorSpy).toHaveBeenCalledWith('Signed out locally.');
  });

  it('TC-AUTH-NAV-011: supports full keyboard navigation, Escape focus restoration, outside pointerdown dismissal, and aria-expanded syncing', async () => {
    const user = userEvent.setup();
    renderToolbar(SAMPLE_USER);

    const trigger = screen.getByRole('button', { name: 'Account menu for Jordan Lee' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBeNull();

    // ArrowDown on trigger opens menu and focuses first item (Dashboard)
    trigger.focus();
    await user.keyboard('{ArrowDown}');

    const menu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id);

    const dashboardItem = within(menu).getByRole('menuitem', { name: 'Dashboard' });
    const signOutItem = within(menu).getByRole('menuitem', { name: 'Sign out' });
    expect(document.activeElement).toBe(dashboardItem);

    // ArrowDown moves to Sign out, then wraps back to Dashboard
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(signOutItem);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(dashboardItem);

    // ArrowUp wraps to Sign out
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(signOutItem);

    // Home jumps to first, End jumps to last
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(dashboardItem);

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(signOutItem);

    // Escape closes menu and restores focus to trigger
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);

    // ArrowUp on trigger opens menu and focuses last item (Sign out)
    await user.keyboard('{ArrowUp}');
    const reopenedMenu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(
      within(reopenedMenu).getByRole('menuitem', { name: 'Sign out' }),
    );

    // Outside pointerdown closes menu cleanly
    fireEvent.pointerDown(screen.getByTestId('outside-area'));
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens menu via Enter and Space with immediate focus on Dashboard, and closes on Tab focus exit', async () => {
    const user = userEvent.setup();
    renderToolbar(SAMPLE_USER);

    const trigger = screen.getByRole('button', { name: 'Account menu for Jordan Lee' });

    // Enter opens menu and focuses Dashboard
    trigger.focus();
    await user.keyboard('{Enter}');
    let menu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Dashboard' }));

    // Tab out of menu closes cleanly
    await user.tab();
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    // Space opens menu and focuses Dashboard
    trigger.focus();
    await user.keyboard(' ');
    menu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Dashboard' }));

    // Click-opened menu (focus remains on trigger) also closes when tabbing out of trigger
    await user.keyboard('{Escape}');
    await user.click(trigger);
    expect(screen.getByRole('menu', { name: 'Account options' })).not.toBeNull();
    trigger.focus();
    await user.tab();
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('meets mobile accessibility names, nowrap safeguards, and WCAG AA hover/inactive contrast classes', async () => {
    const user = userEvent.setup();
    renderToolbar(null);

    const editBtn = screen.getByRole('button', { name: 'Edit' });
    const previewBtn = screen.getByRole('button', { name: 'Preview' });
    const exportBtn = screen.getByRole('button', { name: 'Export PDF' });
    const signInLink = screen.getByRole('link', { name: 'Sign in' });

    expect(signInLink.className).toContain('whitespace-nowrap');
    expect(exportBtn.className).toContain('whitespace-nowrap');
    expect(editBtn.className).toContain('focus-visible:outline-2');
    expect(previewBtn.className).toContain('text-slate-600');
    expect(previewBtn.className).toContain('focus-visible:outline-2');

    cleanup();
    renderToolbar(SAMPLE_USER);

    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    const signOutItem = screen.getByRole('menuitem', { name: 'Sign out' });
    expect(signOutItem.className).toContain('hover:text-red-700');
    expect(signOutItem.className).toContain('focus-visible:text-red-700');
  });
});
