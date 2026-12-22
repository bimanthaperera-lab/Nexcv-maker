// @vitest-environment jsdom
import type { UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthRouteGuard, resolveAuthAccess } from './AuthRouteGuard';

const SIGNED_IN_USER: UserProfile = {
  id: 'user-1',
  name: 'Jordan Lee',
  email: 'jordan@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-04-01T10:00:00.000Z',
  updatedAt: '2026-04-01T10:00:00.000Z',
};

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function RouteScreen({ label }: { label: string }) {
  const location = useLocation();
  return (
    <main>
      <h1>{label}</h1>
      <span data-testid="current-path">{location.pathname}</span>
    </main>
  );
}

function renderGuardAt(initialEntry: string) {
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
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<RouteScreen label="Login Page" />} />
          <Route
            path="/dashboard"
            element={
              <AuthRouteGuard>
                <RouteScreen label="User Dashboard" />
              </AuthRouteGuard>
            }
          />
          <Route path="/protected" element={<AuthRouteGuard />}>
            <Route index element={<RouteScreen label="Protected Outlet" />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('resolveAuthAccess', () => {
  it('returns loading while authentication is still resolving', () => {
    expect(resolveAuthAccess({ isLoading: true, isAuthenticated: false })).toEqual({
      status: 'loading',
    });
    expect(resolveAuthAccess({ isLoading: true, isAuthenticated: true })).toEqual({
      status: 'loading',
    });
  });

  it('redirects guests to /login', () => {
    expect(resolveAuthAccess({ isLoading: false, isAuthenticated: false })).toEqual({
      status: 'redirect',
      to: '/login',
    });
  });

  it('allows authenticated users', () => {
    expect(resolveAuthAccess({ isLoading: false, isAuthenticated: true })).toEqual({
      status: 'allow',
    });
  });
});

describe('AuthRouteGuard', () => {
  it('TC-AUTH-NAV-001: allows authenticated users to access /dashboard and Outlet routes', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      createJsonResponse({ success: true, data: { user: SIGNED_IN_USER } }),
    );

    renderGuardAt('/dashboard');

    await waitFor(() => {
      expect(screen.getByText('User Dashboard')).not.toBeNull();
    });
    expect(screen.getByTestId('current-path').textContent).toBe('/dashboard');
    expect(screen.queryByRole('status')).toBeNull();

    cleanup();

    renderGuardAt('/protected');

    await waitFor(() => {
      expect(screen.getByText('Protected Outlet')).not.toBeNull();
    });
    expect(screen.getByTestId('current-path').textContent).toBe('/protected');
  });

  it('TC-AUTH-NAV-002: redirects unauthenticated guests from /dashboard to /login', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      createJsonResponse(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } },
        401,
      ),
    );

    renderGuardAt('/dashboard');

    await waitFor(() => {
      expect(screen.getByText('Login Page')).not.toBeNull();
    });
    expect(screen.getByTestId('current-path').textContent).toBe('/login');
    expect(screen.queryByText('User Dashboard')).toBeNull();
  });

  it('TC-AUTH-NAV-003: displays Checking session status while auth is loading without redirecting', async () => {
    let releaseAuth!: (response: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      releaseAuth = resolve;
    });

    vi.spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(pendingFetch)
      .mockResolvedValue(
        createJsonResponse(
          { success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } },
          401,
        ),
      );

    try {
      renderGuardAt('/dashboard');

      const status = screen.getByRole('status');
      expect(status).not.toBeNull();
      expect(status.textContent).toContain('Checking session');
      expect(screen.queryByText('User Dashboard')).toBeNull();
      expect(screen.queryByText('Login Page')).toBeNull();
    } finally {
      releaseAuth(
        createJsonResponse(
          { success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Cleanup' } },
          500,
        ),
      );
      await pendingFetch;
    }
  });
});
