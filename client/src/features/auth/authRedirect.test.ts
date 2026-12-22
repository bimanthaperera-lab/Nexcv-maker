// @vitest-environment jsdom
import type { UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { MemoryRouter, Route, Routes, type InitialEntry } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUILDER_RETURN_TO,
  DEFAULT_AUTH_RETURN_TO,
  buildAuthPath,
  resolveAuthReturnTo,
  sanitizeReturnTo,
} from './authRedirect';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { AUTH_QUERY_KEY } from './useAuth';

const TEST_USER: UserProfile = {
  id: 'user-redirect-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'free',
  role: 'user',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const UNSAFE_CANDIDATES = [
  'https://evil.com',
  'http://evil.com/builder',
  '//evil.com',
  '///evil.com',
  '/\\evil.com',
  '/builder\\..\\evil',
  'javascript:alert(1)',
  '/%0d%0aSet-Cookie:x',
  '/%0ASet-Cookie:x',
  '/builder\r\nHeader:bad',
  '/builder\x00',
  ' /builder',
  '/builder ',
  '/..//evil.com',
  '/login',
  '/login/callback',
  '/LOGIN',
  '/register',
  '/register/step',
  '/REGISTER',
  '',
  '   ',
];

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

function mockAuthFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = parseUrl(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (url.pathname === '/api/v1/auth/me' || url.pathname === '/api/v1/auth/refresh') {
      return jsonResponse({ success: false, error: { code: 'UNAUTHORIZED', message: 'Guest' } }, 401);
    }
    if (url.pathname === '/api/v1/auth/login' && method === 'POST') {
      return jsonResponse({ success: true, data: { user: TEST_USER } });
    }
    if (url.pathname === '/api/v1/auth/register' && method === 'POST') {
      return jsonResponse({ success: true, data: { user: TEST_USER } }, 201);
    }
    return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
}

function renderAuthRoutes(initialEntry: InitialEntry, authenticatedUser: UserProfile | null = null) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 60_000 }, mutations: { retry: false } },
  });
  queryClient.setQueryData(AUTH_QUERY_KEY, authenticatedUser);

  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        MemoryRouter,
        { initialEntries: [initialEntry] },
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/login', element: createElement(LoginPage) }),
          createElement(Route, { path: '/register', element: createElement(RegisterPage) }),
          createElement(Route, { path: '/builder', element: createElement('div', null, 'Builder Screen') }),
          createElement(Route, { path: '/dashboard', element: createElement('div', null, 'Dashboard Screen') }),
        ),
      ),
    ),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('authRedirect utilities (TC-GSB-003, TC-GSB-004)', () => {
  it('exports canonical default and builder returnTo constants', () => {
    expect(DEFAULT_AUTH_RETURN_TO).toBe('/dashboard');
    expect(BUILDER_RETURN_TO).toBe('/builder');
  });

  it('allows safe internal paths including query strings and hashes', () => {
    expect(sanitizeReturnTo('/builder')).toBe('/builder');
    expect(sanitizeReturnTo('/builder?cvId=123#design')).toBe('/builder?cvId=123#design');
    expect(sanitizeReturnTo('/dashboard')).toBe('/dashboard');
  });

  it('rejects unsafe, malformed, protocol-relative, CRLF, and auth-loop paths (TC-GSB-004)', () => {
    for (const candidate of UNSAFE_CANDIDATES) {
      expect(sanitizeReturnTo(candidate)).toBe('/dashboard');
    }
    expect(sanitizeReturnTo(null)).toBe('/dashboard');
    expect(sanitizeReturnTo(undefined)).toBe('/dashboard');
    expect(sanitizeReturnTo(123)).toBe('/dashboard');
    expect(sanitizeReturnTo({ path: '/builder' })).toBe('/dashboard');
  });

  it('resolves returnTo from query param first, then location.state, else fallback (TC-GSB-003, TC-GSB-004)', () => {
    expect(resolveAuthReturnTo('?returnTo=%2Fbuilder', null)).toBe('/builder');
    expect(resolveAuthReturnTo('', { returnTo: '/builder' })).toBe('/builder');
    expect(resolveAuthReturnTo('', null)).toBe('/dashboard');
    expect(resolveAuthReturnTo('?returnTo=https%3A%2F%2Fevil.com', { returnTo: '/builder' })).toBe('/dashboard');
    expect(resolveAuthReturnTo('', { returnTo: '//evil.com' })).toBe('/dashboard');
  });

  it('builds auth links omitting default/unsafe returnTo and encoding safe returnTo (TC-GSB-002, TC-GSB-004)', () => {
    expect(buildAuthPath('/login')).toBe('/login');
    expect(buildAuthPath('/login', '/dashboard')).toBe('/login');
    expect(buildAuthPath('/login', '/builder')).toBe('/login?returnTo=%2Fbuilder');
    expect(buildAuthPath('/register', '/builder')).toBe('/register?returnTo=%2Fbuilder');

    for (const unsafe of UNSAFE_CANDIDATES) {
      expect(buildAuthPath('/login', unsafe)).toBe('/login');
      expect(buildAuthPath('/register', unsafe)).toBe('/register');
    }
  });
});

describe('LoginPage & RegisterPage returnTo navigation (TC-GSB-001 to TC-GSB-004)', () => {
  it('TC-GSB-001: navigates to /builder after login with ?returnTo=%2Fbuilder and when already authenticated', async () => {
    const user = userEvent.setup();
    mockAuthFetch();

    renderAuthRoutes('/login?returnTo=%2Fbuilder');

    await user.type(screen.getByLabelText('Email address'), TEST_USER.email);
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Builder Screen')).toBeTruthy();
    expect(screen.queryByText('Dashboard Screen')).toBeNull();

    cleanup();

    // Also verifies immediate <Navigate to={returnTo} replace /> when isAuthenticated is already true
    renderAuthRoutes('/login?returnTo=%2Fbuilder', TEST_USER);
    expect(await screen.findByText('Builder Screen')).toBeTruthy();
  });

  it('TC-GSB-002: preserves returnTo=%2Fbuilder across /login <-> /register links and redirects to /builder after register', async () => {
    const user = userEvent.setup();
    mockAuthFetch();

    renderAuthRoutes('/login?returnTo=%2Fbuilder');

    const registerLink = screen.getByRole('link', { name: 'Create an account' }) as HTMLAnchorElement;
    expect(registerLink.getAttribute('href')).toBe('/register?returnTo=%2Fbuilder');

    await user.click(registerLink);

    const loginLink = screen.getByRole('link', { name: 'Sign in' }) as HTMLAnchorElement;
    expect(loginLink.getAttribute('href')).toBe('/login?returnTo=%2Fbuilder');

    await user.type(screen.getByLabelText('Full name'), TEST_USER.name);
    await user.type(screen.getByLabelText('Email address'), TEST_USER.email);
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Builder Screen')).toBeTruthy();
    expect(screen.queryByText('Dashboard Screen')).toBeNull();
  });

  it('TC-GSB-003: defaults to /dashboard when returnTo is absent and honors location.state.returnTo', async () => {
    const user = userEvent.setup();
    mockAuthFetch();

    renderAuthRoutes('/login');
    await user.type(screen.getByLabelText('Email address'), TEST_USER.email);
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Dashboard Screen')).toBeTruthy();

    cleanup();

    renderAuthRoutes('/register');
    await user.type(screen.getByLabelText('Full name'), TEST_USER.name);
    await user.type(screen.getByLabelText('Email address'), TEST_USER.email);
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Dashboard Screen')).toBeTruthy();

    cleanup();

    renderAuthRoutes({ pathname: '/login', state: { returnTo: '/builder' } });
    await user.type(screen.getByLabelText('Email address'), TEST_USER.email);
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Builder Screen')).toBeTruthy();

    cleanup();

    renderAuthRoutes({ pathname: '/register', state: { returnTo: '/builder' } }, TEST_USER);
    expect(await screen.findByText('Builder Screen')).toBeTruthy();
  });

  it('TC-GSB-004: sanitizes malicious ?returnTo on /login, strips it from cross-link, and falls back to /dashboard', async () => {
    const user = userEvent.setup();
    mockAuthFetch();

    renderAuthRoutes('/login?returnTo=https%3A%2F%2Fevil.com');

    const registerLink = screen.getByRole('link', { name: 'Create an account' }) as HTMLAnchorElement;
    expect(registerLink.getAttribute('href')).toBe('/register');

    await user.type(screen.getByLabelText('Email address'), TEST_USER.email);
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Dashboard Screen')).toBeTruthy();
  });
});
