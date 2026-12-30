// @vitest-environment jsdom
import type { AdminStatsResponse, UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminLayout } from './AdminLayout';

const ADMIN_USER: UserProfile = {
  id: 'admin-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'pro',
  role: 'admin',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
};

const SAMPLE_STATS: AdminStatsResponse = {
  users: { total: 120, active: 112, suspended: 8, admins: 3, freePlan: 90, proPlan: 30 },
  cvs: { total: 360 },
  templates: { total: 9, active: 7, inactive: 2 },
  monthlyUsage: { monthKey: '2026-04', pdfExportCount: 150, aiSummaryCount: 30, aiBulletsCount: 20 },
  recentSignups: [],
};

const createJsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const parsePath = (input: RequestInfo | URL): string =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost')
    .pathname;

function mockAdminShellFetch(options: { statsStatus?: number } = {}) {
  const { statsStatus = 200 } = options;
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const pathname = parsePath(input);
    if (pathname === '/api/v1/auth/me') {
      return createJsonResponse({ success: true, data: { user: ADMIN_USER } });
    }
    if (pathname === '/api/v1/admin/stats') {
      if (statsStatus !== 200) {
        return createJsonResponse(
          { success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Stats unavailable' } },
          statsStatus,
        );
      }
      return createJsonResponse({ success: true, data: SAMPLE_STATS });
    }
    return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
  });
}

function renderAdminLayout(initialEntry = '/admin') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<h1>Overview Outlet</h1>} />
            <Route path="templates" element={<h1>Templates Outlet</h1>} />
            <Route path="users" element={<h1>Users Outlet</h1>} />
          </Route>
          <Route path="/dashboard" element={<h1>Studio Dashboard</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AdminLayout (TC-ADM-022)', () => {
  it('renders midnight sidebar, active nav state, live count pills, operator monogram, and dynamic breadcrumbs', async () => {
    const user = userEvent.setup();
    mockAdminShellFetch();
    renderAdminLayout('/admin');

    const sidebar = screen.getByLabelText('Admin console navigation');
    expect(sidebar.className).toContain('bg-primary');

    await waitFor(() => {
      expect(within(sidebar).getByText('Alex Morgan')).not.toBeNull();
      expect(within(sidebar).getByText('alex@nexcv.dev')).not.toBeNull();
      expect(within(sidebar).getByText('9')).not.toBeNull();
      expect(within(sidebar).getByText('120')).not.toBeNull();
    });

    // Operator monogram ("A")
    expect(within(sidebar).getByText('A')).not.toBeNull();

    // Active link indicator on Overview
    const overviewLink = within(sidebar).getByRole('link', { name: /overview/i });
    const templatesLink = within(sidebar).getByRole('link', { name: /template studio/i });
    const usersLink = within(sidebar).getByRole('link', { name: /user directory/i });
    expect(overviewLink.getAttribute('aria-current')).toBe('page');
    expect(overviewLink.querySelector('.bg-accent')).not.toBeNull();
    expect(templatesLink.textContent).toContain('9');
    expect(usersLink.textContent).toContain('120');

    // Return to Studio link & New template shortcut
    const returnLink = within(sidebar).getByRole('link', { name: /return to studio/i });
    expect(returnLink.getAttribute('href')).toBe('/dashboard');

    const newTemplateLink = screen.getByRole('link', { name: /new template/i });
    expect(newTemplateLink.getAttribute('href')).toBe('/admin/templates?create=1');

    // Dynamic breadcrumb across /admin, /admin/templates, /admin/users
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(breadcrumb.textContent).toContain('Admin console');
    expect(breadcrumb.textContent).toContain('Platform overview');
    expect(screen.getByText('Overview Outlet')).not.toBeNull();

    await user.click(templatesLink);
    expect(await screen.findByText('Templates Outlet')).not.toBeNull();
    expect(breadcrumb.textContent).toContain('Template Studio');
    expect(templatesLink.getAttribute('aria-current')).toBe('page');
    expect(overviewLink.getAttribute('aria-current')).toBeNull();

    await user.click(usersLink);
    expect(await screen.findByText('Users Outlet')).not.toBeNull();
    expect(breadcrumb.textContent).toContain('User directory');
    expect(usersLink.getAttribute('aria-current')).toBe('page');
  });
});

describe('AdminLayout mobile drawer & resilience (TC-ADM-023)', () => {
  it('opens mobile drawer, closes on Escape restoring focus, and closes on backdrop or nav click', async () => {
    const user = userEvent.setup();
    mockAdminShellFetch();
    renderAdminLayout('/admin');

    await screen.findByText('Overview Outlet');
    const openButton = screen.getByRole('button', { name: 'Open menu' });
    expect(openButton.getAttribute('aria-expanded')).toBe('false');

    // Open drawer -> focus moves to close button, Escape closes & restores focus to Open menu
    await user.click(openButton);
    const dialog = screen.getByRole('dialog', { name: 'Admin console navigation' });
    expect(openButton.getAttribute('aria-expanded')).toBe('true');
    expect(within(dialog).getByRole('button', { name: 'Close menu' })).toBe(document.activeElement);

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(openButton);
    expect(openButton.getAttribute('aria-expanded')).toBe('false');

    // Reopen -> backdrop click closes drawer and restores focus
    await user.click(openButton);
    expect(screen.getByRole('dialog', { name: 'Admin console navigation' })).not.toBeNull();
    await user.click(screen.getByTestId('admin-drawer-backdrop'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(openButton);

    // Reopen -> clicking nav link closes drawer and navigates
    await user.click(openButton);
    const drawer = screen.getByRole('dialog', { name: 'Admin console navigation' });
    await user.click(within(drawer).getByRole('link', { name: /user directory/i }));
    expect(await screen.findByText('Users Outlet')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders cleanly without crashing when /api/v1/admin/stats returns 500', async () => {
    mockAdminShellFetch({ statsStatus: 500 });
    renderAdminLayout('/admin');

    expect(await screen.findByText('Overview Outlet')).not.toBeNull();
    const sidebar = screen.getByLabelText('Admin console navigation');
    await waitFor(() => {
      expect(within(sidebar).getByText('Alex Morgan')).not.toBeNull();
    });

    // Shell remains interactive with no count badges or error crash
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toContain('Platform overview');
    expect(screen.getByRole('link', { name: /new template/i }).getAttribute('href')).toBe(
      '/admin/templates?create=1',
    );
    expect(within(sidebar).getByRole('link', { name: /template studio/i }).textContent).toBe('Template Studio');
    expect(within(sidebar).getByRole('link', { name: /user directory/i }).textContent).toBe('User Directory');
  });
});
