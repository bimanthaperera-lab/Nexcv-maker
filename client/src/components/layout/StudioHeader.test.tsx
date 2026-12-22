// @vitest-environment jsdom
import type { UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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
