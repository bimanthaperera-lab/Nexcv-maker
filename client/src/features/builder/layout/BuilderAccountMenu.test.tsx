// @vitest-environment jsdom
import { createEmptyCvContent, type UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../../auth/useAuth';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { STORAGE_KEY } from '../store/persistence';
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
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function getRequestPathname(input: RequestInfo | URL): string {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, 'http://localhost').pathname;
}

function RouteProbe({ label }: { label: string }) {
  const location = useLocation();
  return <main data-testid="route-probe">{label}: {location.pathname}{location.search}</main>;
}

function renderToolbar(user: UserProfile | null | undefined, onRetrySync?: () => void) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  if (user !== undefined) queryClient.setQueryData(AUTH_QUERY_KEY, user);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/builder']}>
        <Routes>
          <Route
            path="/builder"
            element={
              <div>
                <BuilderToolbar
                  mobilePane="editor"
                  onMobilePaneChange={vi.fn()}
                  onRetrySync={onRetrySync}
                />
                <div data-testid="outside-area">Outside workspace</div>
                <button type="button" data-testid="outside-button">Outside action</button>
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
  localStorage.clear();
});

describe('BuilderAccountMenu & BuilderToolbar auth-aware navigation', () => {
  it('TC-AUTH-NAV-008 / TC-GSB-012: guest sees Back to home and Sign in to download CTA with returnTo=/builder without duplicate Sign in link, divider, Download PDF, or avatar', async () => {
    const user = userEvent.setup();
    const { container } = renderToolbar(null);

    expect(screen.getByRole('link', { name: 'Back to home' }).getAttribute('href')).toBe('/');

    const downloadCta = screen.getByRole('link', { name: 'Sign in to download' });
    expect(downloadCta.getAttribute('href')).toBe('/login?returnTo=%2Fbuilder');
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
    expect(container.querySelector('header span.w-px')).toBeNull();

    expect(screen.queryByRole('button', { name: 'Download PDF' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Export PDF' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Account menu for/i })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(downloadCta);
    expect(screen.getByTestId('route-probe').textContent).toBe(
      'Login route: /login?returnTo=%2Fbuilder',
    );
  });

  it('TC-GSB-013 / TC-UI-022: signed-in toolbar renders single tablist, consumer-safe sync/PDF modal copy, retry sync action, and disables CTA while auth loads', async () => {
    const user = userEvent.setup();

    // 1. Local-draft mode (!isServerBacked) -> Saved locally + enabled Download PDF
    const localDraft = createNewDraft('Local Resume');
    useCvBuilderStore.setState({
      drafts: [localDraft], activeDraftId: localDraft.id, syncStatus: 'local', lastSavedAt: '2026-04-02T00:00:00.000Z',
    });
    renderToolbar(SAMPLE_USER);

    expect(screen.getAllByRole('tablist', { name: 'Builder workspace mode' })).toHaveLength(1);
    expect(screen.getByText('Saved locally')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Sign in to download' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Account menu for Jordan Lee' })).not.toBeNull();

    const localDownloadBtn = screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement;
    expect(localDownloadBtn.disabled).toBe(false);
    await user.click(localDownloadBtn);
    const localDialog = screen.getByRole('dialog', { name: 'PDF export' });
    expect(localDialog).not.toBeNull();
    expect(localDialog.textContent).not.toMatch(/Puppeteer|Phase|@nexcv\/shared/i);

    // 2. Cloud-CV mode (isServerBacked: true) -> All changes saved (zero MongoDB) + enabled Download PDF
    cleanup();
    const cloudDraft = { ...createNewDraft('Cloud Resume'), isServerBacked: true as const };
    useCvBuilderStore.setState({
      drafts: [cloudDraft], activeDraftId: cloudDraft.id, syncStatus: 'saved', lastSavedAt: '2026-04-02T00:00:00.000Z',
    });
    const { container: syncedContainer } = renderToolbar(SAMPLE_USER);

    expect(screen.getAllByRole('tablist', { name: 'Builder workspace mode' })).toHaveLength(1);
    expect(screen.getByText('All changes saved')).not.toBeNull();
    expect(syncedContainer.textContent).not.toContain('MongoDB');
    expect(screen.queryByRole('link', { name: 'Sign in to download' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));
    const cloudDialog = screen.getByRole('dialog', { name: 'PDF export' });
    expect(cloudDialog).not.toBeNull();
    expect(cloudDialog.textContent).not.toMatch(/Puppeteer|Phase|@nexcv\/shared/i);

    // 3. Sync-error state -> Retry sync button invokes onRetrySync
    cleanup();
    const onRetrySync = vi.fn();
    useCvBuilderStore.setState({
      drafts: [cloudDraft], activeDraftId: cloudDraft.id, syncStatus: 'error', lastSavedAt: '2026-04-02T00:00:00.000Z',
    });
    renderToolbar(SAMPLE_USER, onRetrySync);

    await user.click(screen.getByRole('button', { name: 'Retry syncing resume changes' }));
    expect(onRetrySync).toHaveBeenCalledTimes(1);

    // 4. Auth loading -> disabled Download PDF button with zero guest CTA flash
    cleanup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined));
    renderToolbar(undefined);

    const loadingBtn = screen.getByRole('button', { name: 'Download PDF' }) as HTMLButtonElement;
    expect(loadingBtn.disabled).toBe(true);
    expect(screen.queryByRole('link', { name: 'Sign in to download' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it('TC-AUTH-NAV-009: derives uppercase user initials safely and renders accessible circular monogram trigger', () => {
    expect([
      getUserInitial('alice'), getUserInitial('  Jordan Lee '), getUserInitial(''),
      getUserInitial('   '), getUserInitial(null), getUserInitial(undefined),
    ]).toEqual(['A', 'J', 'U', 'U', 'U', 'U']);

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    queryClient.setQueryData(AUTH_QUERY_KEY, { ...SAMPLE_USER, name: 'alice' });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/builder']}><BuilderAccountMenu /></MemoryRouter>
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
      if (getRequestPathname(input) === '/api/v1/auth/logout') {
        return new Promise<Response>((resolve) => { resolveLogout = resolve; });
      }
      return Promise.resolve(createJsonResponse({ success: true, data: { user: SAMPLE_USER } }));
    });

    renderToolbar(SAMPLE_USER);
    expect(screen.getByRole('link', { name: 'Back to dashboard' }).getAttribute('href')).toBe('/dashboard');

    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    const menu = screen.getByRole('menu', { name: 'Account options' });
    expect(menu.textContent).toContain('Jordan Lee');
    expect(menu.textContent).toContain('jordan@nexcv.dev');

    await user.click(within(menu).getByRole('menuitem', { name: 'Dashboard' }));
    expect(screen.getByTestId('route-probe').textContent).toBe('Dashboard route: /dashboard');

    cleanup();
    renderToolbar(SAMPLE_USER);
    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    await waitFor(() => {
      expect((screen.getByRole('menuitem', { name: 'Signing out...' }) as HTMLButtonElement).disabled).toBe(true);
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
      if (getRequestPathname(input) === '/api/v1/auth/logout') {
        return createJsonResponse({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Server unavailable' } }, 500);
      }
      return createJsonResponse({ success: true, data: { user: SAMPLE_USER } });
    });

    renderToolbar(SAMPLE_USER);
    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('Home route: /');
    });
    expect(toastErrorSpy).toHaveBeenCalledWith('Signed out locally, but the server request failed.');
  });

  it('TC-AUTH-NAV-011: supports full keyboard navigation, Escape focus restoration, outside pointerdown dismissal, and aria-expanded syncing', async () => {
    const user = userEvent.setup();
    renderToolbar(SAMPLE_USER);

    const trigger = screen.getByRole('button', { name: 'Account menu for Jordan Lee' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBeNull();

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const menu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id);

    const dashboardItem = within(menu).getByRole('menuitem', { name: 'Dashboard' });
    const signOutItem = within(menu).getByRole('menuitem', { name: 'Sign out' });
    expect(document.activeElement).toBe(dashboardItem);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(signOutItem);
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(dashboardItem);
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(signOutItem);
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(dashboardItem);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(signOutItem);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);

    await user.keyboard('{ArrowUp}');
    const reopenedMenu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(reopenedMenu).getByRole('menuitem', { name: 'Sign out' }));

    fireEvent.pointerDown(screen.getByTestId('outside-area'));
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens menu via Enter and Space with immediate focus on Dashboard, and closes on Tab focus exit', async () => {
    const user = userEvent.setup();
    renderToolbar(SAMPLE_USER);

    const trigger = screen.getByRole('button', { name: 'Account menu for Jordan Lee' });
    trigger.focus();
    await user.keyboard('{Enter}');
    let menu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Dashboard' }));

    await user.tab();
    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    trigger.focus();
    await user.keyboard(' ');
    menu = screen.getByRole('menu', { name: 'Account options' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Dashboard' }));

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
    const guestCta = screen.getByRole('link', { name: 'Sign in to download' });

    expect(guestCta.getAttribute('href')).toBe('/login?returnTo=%2Fbuilder');
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
    expect(guestCta.className).toContain('whitespace-nowrap');
    expect(guestCta.className).toContain('focus-visible:outline-2');
    expect(within(guestCta).getByText('Sign in to download').className).toContain('sr-only sm:not-sr-only');
    expect(editBtn.className).toContain('focus-visible:outline-2');
    expect(previewBtn.className).toContain('text-slate-600');
    expect(previewBtn.className).toContain('focus-visible:outline-2');

    cleanup();
    renderToolbar(SAMPLE_USER);

    const downloadBtn = screen.getByRole('button', { name: 'Download PDF' });
    expect(downloadBtn.className).toContain('whitespace-nowrap');
    expect(downloadBtn.className).toContain('focus-visible:outline-2');
    expect(within(downloadBtn).getByText('Download PDF').className).toContain('sr-only sm:not-sr-only');

    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    const signOutItem = screen.getByRole('menuitem', { name: 'Sign out' });
    expect(signOutItem.className).toContain('hover:text-red-700');
    expect(signOutItem.className).toContain('focus-visible:text-red-700');
  });

  it('TC-SOG-005 & TC-SOG-009: closes menu, opens draft modal, and restores focus to trigger on Escape and Cancel without logging out', async () => {
    const user = userEvent.setup();
    const meaningfulDraft = {
      ...createNewDraft('Builder Unsaved CV'),
      id: 'local-builder-1',
      content: {
        ...createEmptyCvContent(),
        personal: { ...createEmptyCvContent().personal, fullName: 'Jordan Lee' },
      },
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: [meaningfulDraft], activeDraftId: meaningfulDraft.id }),
    );
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      createJsonResponse({ success: true, data: { loggedOut: true } }),
    );

    renderToolbar(SAMPLE_USER);
    const trigger = screen.getByRole('button', { name: 'Account menu for Jordan Lee' });

    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    expect(screen.queryByRole('menu', { name: 'Account options' })).toBeNull();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Builder Unsaved CV')).not.toBeNull();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    const reopened = screen.getByRole('dialog');
    await user.click(within(reopened).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('TC-SOG-004: Discard & sign out from builder menu wipes STORAGE_KEY, empties Zustand drafts, logs out and navigates /', async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, 'success').mockImplementation(() => '');
    const meaningfulDraft = {
      ...createNewDraft('Builder Private PII CV'),
      id: 'local-builder-discard',
      content: {
        ...createEmptyCvContent(),
        personal: { ...createEmptyCvContent().personal, fullName: 'Jordan Lee' },
      },
    };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: [meaningfulDraft], activeDraftId: meaningfulDraft.id }),
    );
    useCvBuilderStore.getState().hydrateLocalDrafts([meaningfulDraft], meaningfulDraft.id);

    let logoutCalls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (getRequestPathname(input) === '/api/v1/auth/logout') {
        logoutCalls += 1;
        return createJsonResponse({ success: true, data: { loggedOut: true } });
      }
      return createJsonResponse({ success: true, data: { user: SAMPLE_USER } });
    });

    renderToolbar(SAMPLE_USER);
    await user.click(screen.getByRole('button', { name: 'Account menu for Jordan Lee' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Discard & sign out' }));

    await waitFor(() => {
      expect(screen.getByTestId('route-probe').textContent).toBe('Home route: /');
    });
    expect(logoutCalls).toBe(1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ drafts: [], activeDraftId: '' }));
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
  });
});
