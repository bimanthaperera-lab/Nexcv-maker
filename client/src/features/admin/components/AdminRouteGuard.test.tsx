// @vitest-environment jsdom
import type { UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminRouteGuard, resolveAdminAccess } from './AdminRouteGuard';

const BASE_USER: UserProfile = {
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
  ...BASE_USER,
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
          <Route path="/dashboard" element={<RouteScreen label="User Dashboard" />} />
          <Route path="/admin" element={<AdminRouteGuard />}>
            <Route index element={<RouteScreen label="Admin Overview" />} />
            <Route path="templates" element={<RouteScreen label="Admin Templates" />} />
            <Route path="users" element={<RouteScreen label="Admin Users" />} />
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

describe('resolveAdminAccess (TC-ADM-001)', () => {
  it('returns loading while authentication is still resolving', () => {
    expect(resolveAdminAccess({ isLoading: true, user: null })).toEqual({ status: 'loading' });
    expect(resolveAdminAccess({ isLoading: true, user: { role: 'admin' } })).toEqual({
      status: 'loading',
    });
  });

  it('redirects guests to /login', () => {
    expect(resolveAdminAccess({ isLoading: false, user: null })).toEqual({
      status: 'redirect',
      to: '/login',
    });
  });

  it('redirects standard users to /dashboard', () => {
    expect(resolveAdminAccess({ isLoading: false, user: { role: 'user' } })).toEqual({
      status: 'redirect',
      to: '/dashboard',
    });
  });

  it('allows administrator users', () => {
    expect(resolveAdminAccess({ isLoading: false, user: { role: 'admin' } })).toEqual({
      status: 'allow',
    });
  });
});

describe('AdminRouteGuard (TC-ADM-001)', () => {
  it('displays loading status and hides admin content while auth resolves', async () => {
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
      renderGuardAt('/admin');

      const status = screen.getByRole('status');
      expect(status).not.toBeNull();
      expect(status.textContent).toContain('Verifying administrator session');
      expect(screen.queryByText('Admin Overview')).toBeNull();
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

  it('redirects unauthenticated guests to /login from /admin routes', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      createJsonResponse(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } },
        401,
      ),
    );

    renderGuardAt('/admin/templates');

    await waitFor(() => {
      expect(screen.getByText('Login Page')).not.toBeNull();
    });
    expect(screen.getByTestId('current-path').textContent).toBe('/login');
    expect(screen.queryByText('Admin Templates')).toBeNull();
  });

  it('redirects standard role:user accounts to /dashboard and blocks admin outlet', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      createJsonResponse({ success: true, data: { user: BASE_USER } }),
    );

    renderGuardAt('/admin/users');

    await waitFor(() => {
      expect(screen.getByText('User Dashboard')).not.toBeNull();
    });
    expect(screen.getByTestId('current-path').textContent).toBe('/dashboard');
    expect(screen.queryByText('Admin Users')).toBeNull();
  });

  it('renders nested admin route Outlet content for authenticated admins', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      createJsonResponse({ success: true, data: { user: ADMIN_USER } }),
    );

    renderGuardAt('/admin');

    await waitFor(() => {
      expect(screen.getByText('Admin Overview')).not.toBeNull();
    });
    expect(screen.getByTestId('current-path').textContent).toBe('/admin');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
