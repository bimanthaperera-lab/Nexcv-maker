// @vitest-environment jsdom
import type { AccountQuotaSummaryResponse, UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_QUERY_KEY } from '../account/useAccount';
import { getQuotaToneClass } from '../account/AccountQuotaStrip';
import { AUTH_QUERY_KEY } from '../auth/useAuth';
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
    pdfExportCount: 5,
    aiSummaryCount: 8,
    aiBulletsCount: 4,
    limits: { pdfExports: 5, aiSummary: 10, aiBullets: 15 },
  },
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

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/login" element={<div>Login route</div>} />
          <Route path="/" element={<div>Landing route</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DashboardPage — Account Quota Strip & Shared Settings Modal', () => {
  it('hides quota strip and account settings trigger for guests and never fetches /users/me (TC-ACC-001)', async () => {
    const requestedPaths: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      requestedPaths.push(url.pathname);
      if (url.pathname === '/api/v1/health') {
        return jsonResponse({ success: true, data: { status: 'ok' } });
      }
      if (url.pathname === '/api/v1/auth/me' || url.pathname === '/api/v1/auth/refresh') {
        return jsonResponse(
          { success: false, error: { code: 'UNAUTHORIZED', message: 'Not signed in' } },
          401,
        );
      }
      return jsonResponse(
        { success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } },
        404,
      );
    });

    renderDashboard();

    await screen.findByText(/Working in local draft mode/i);
    expect(screen.queryByLabelText('Account plan and monthly usage')).toBeNull();
    expect(screen.queryByRole('button', { name: /account menu/i })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Account settings' })).toBeNull();
    expect(requestedPaths).not.toContain('/api/v1/users/me');
  });

  it('renders loading skeleton, threshold-colored quota meters, and error retry without paywall CTAs (TC-ACC-002)', async () => {
    expect(getQuotaToneClass(2, 10)).toEqual({ barClass: 'bg-accent', percent: 20, isAtLimit: false });
    expect(getQuotaToneClass(8, 10)).toEqual({ barClass: 'bg-warning', percent: 80, isAtLimit: false });
    expect(getQuotaToneClass(5, 5)).toEqual({ barClass: 'bg-danger', percent: 100, isAtLimit: true });

    const user = userEvent.setup();
    let usersMeAttempt = 0;
    const deferred: { resolve: ((response: Response) => void) | null } = { resolve: null };

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/health') {
        return Promise.resolve(jsonResponse({ success: true, data: { status: 'ok' } }));
      }
      if (url.pathname === '/api/v1/auth/me') {
        return Promise.resolve(jsonResponse({ success: true, data: { user: SIGNED_IN_USER } }));
      }
      if (url.pathname === '/api/v1/cvs') {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.pathname === '/api/v1/users/me') {
        usersMeAttempt += 1;
        if (usersMeAttempt === 1) {
          return new Promise<Response>((resolve) => {
            deferred.resolve = resolve;
          });
        }
        return Promise.resolve(jsonResponse({ success: true, data: QUOTA_SUMMARY }));
      }
      return Promise.resolve(
        jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404),
      );
    });

    renderDashboard();

    await screen.findByRole('status', { name: 'Loading monthly usage' });

    deferred.resolve?.(
      jsonResponse(
        { success: false, error: { code: 'INTERNAL_ERROR', message: 'Quota service unavailable.' } },
        500,
      ),
    );

    await screen.findByText('Quota service unavailable.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    const strip = await screen.findByLabelText('Account plan and monthly usage');
    await waitFor(() => {
      expect(within(strip).getByText('Free')).toBeTruthy();
      expect(within(strip).getByText('2026-04 UTC')).toBeTruthy();
      expect(within(strip).getByText('5 / 5')).toBeTruthy();
      expect(within(strip).getByText('8 / 10')).toBeTruthy();
      expect(within(strip).getByText('4 / 15')).toBeTruthy();
    });

    expect(within(strip).getByRole('progressbar', { name: 'PDF exports' }).className).toContain(
      'bg-danger',
    );
    expect(within(strip).getByRole('progressbar', { name: 'AI summaries' }).className).toContain(
      'bg-warning',
    );
    expect(within(strip).getByRole('progressbar', { name: 'AI bullets' }).className).toContain(
      'bg-accent',
    );
    expect(screen.queryByText(/upgrade to pro/i)).toBeNull();
  });

  it('shares a single settings modal between strip and header and updates display name across caches (TC-ACC-003, TC-ACC-010)', async () => {
    const user = userEvent.setup();
    let currentUser: UserProfile = { ...SIGNED_IN_USER };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/health') {
        return jsonResponse({ success: true, data: { status: 'ok' } });
      }
      if (url.pathname === '/api/v1/auth/me') {
        return jsonResponse({ success: true, data: { user: currentUser } });
      }
      if (url.pathname === '/api/v1/cvs') {
        return jsonResponse({ success: true, data: [] });
      }
      if (url.pathname === '/api/v1/users/me' && method === 'GET') {
        return jsonResponse({
          success: true,
          data: { ...QUOTA_SUMMARY, user: currentUser },
        });
      }
      if (url.pathname === '/api/v1/users/me' && method === 'PATCH') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { name: string };
        currentUser = { ...currentUser, name: body.name, updatedAt: '2026-04-15T10:00:00.000Z' };
        return jsonResponse({ success: true, data: { user: currentUser } });
      }
      return jsonResponse(
        { success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } },
        404,
      );
    });

    const { queryClient } = renderDashboard();

    const stripTrigger = await screen.findByRole('button', { name: 'Account settings' });
    const headerTriggerBefore = screen.getByRole('button', { name: /account menu/i });
    expect(headerTriggerBefore.getAttribute('aria-label')).toContain('Alex Morgan');
    expect(headerTriggerBefore.textContent).toContain('Alex Morgan');
    expect(
      screen.getByRole('button', { name: /account menu.*Alex Morgan/i }),
    ).toBe(headerTriggerBefore);

    await user.click(stripTrigger);

    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs).toHaveLength(1);
    const dialog = dialogs[0]!;

    const nameInput = within(dialog).getByLabelText('Display name') as HTMLInputElement;
    await user.clear(nameInput);
    await user.type(nameInput, 'Jordan Blake');
    await user.click(within(dialog).getByRole('button', { name: 'Save name' }));

    await waitFor(() => {
      const updatedHeaderTrigger = screen.getByRole('button', { name: /account menu/i });
      expect(updatedHeaderTrigger.getAttribute('aria-label')).toContain('Jordan Blake');
      expect(updatedHeaderTrigger.textContent).toContain('Jordan Blake');
      expect(
        screen.getByRole('button', { name: /account menu.*Jordan Blake/i }),
      ).toBe(updatedHeaderTrigger);
      expect(screen.getByText(/Signed in as Jordan Blake/i)).toBeTruthy();
    });

    expect(queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY)?.name).toBe('Jordan Blake');
    expect(
      queryClient.getQueryData<AccountQuotaSummaryResponse>(ACCOUNT_QUERY_KEY)?.user.name,
    ).toBe('Jordan Blake');

    await user.click(within(dialog).getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: /account menu/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Account settings' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
});
