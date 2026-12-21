// @vitest-environment jsdom
import type { AdminUserSummary, PaginationMeta, UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_STATS_QUERY_KEY } from '../api/adminApi';
import { AdminUsersPage, getRowGuardState } from './AdminUsersPage';
import { isDeleteConfirmationValid } from './UserActionModals';

const CURRENT_ADMIN: UserProfile = {
  id: 'admin-1', name: 'Alex Morgan', email: 'alex@nexcv.dev', plan: 'pro', role: 'admin',
  isSuspended: false, createdAt: '2026-01-10T09:00:00.000Z', updatedAt: '2026-04-01T09:00:00.000Z',
};

const ADMIN_ROW: AdminUserSummary = {
  ...CURRENT_ADMIN, cvCount: 1,
  currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 2, aiSummaryCount: 1, aiBulletsCount: 0 },
};

const MEMBER_ROW: AdminUserSummary = {
  id: 'user-2', name: 'Maya Patel', email: 'maya@example.com', plan: 'free', role: 'user',
  isSuspended: false, createdAt: '2026-03-14T11:30:00.000Z', updatedAt: '2026-04-10T11:30:00.000Z',
  cvCount: 3, currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 4, aiSummaryCount: 2, aiBulletsCount: 5 },
};

const SUSPENDED_ROW: AdminUserSummary = {
  id: 'user-3', name: 'Liam Carter', email: 'liam@example.com', plan: 'pro', role: 'user',
  isSuspended: true, createdAt: '2026-02-20T08:15:00.000Z', updatedAt: '2026-04-11T08:15:00.000Z',
  cvCount: 0, currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 },
};

const PAGE_TWO_ROW: AdminUserSummary = {
  id: 'user-4', name: 'Nadia Chen', email: 'nadia@example.com', plan: 'free', role: 'user',
  isSuspended: false, createdAt: '2026-04-05T14:00:00.000Z', updatedAt: '2026-04-12T14:00:00.000Z',
  cvCount: 2, currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 1, aiSummaryCount: 0, aiBulletsCount: 3 },
};

const createJsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const listEnvelope = (items: AdminUserSummary[], pagination: PaginationMeta) => ({
  success: true, data: items, pagination,
});

const parseUrl = (input: RequestInfo | URL): URL =>
  new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');

function renderAdminUsersPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/admin/users']}>
        <AdminUsersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('AdminUsersPage — Search, Filters & Pagination (TC-ADM-016)', () => {
  it('renders tabular metrics/badges and drives debounced search, filters, clear, and pagination', async () => {
    const user = userEvent.setup();
    const listUrls: URL[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/auth/me') {
        return createJsonResponse({ success: true, data: { user: CURRENT_ADMIN } });
      }
      if (url.pathname === '/api/v1/admin/users') {
        listUrls.push(url);
        const search = url.searchParams.get('search') ?? '';
        const role = url.searchParams.get('role');
        const plan = url.searchParams.get('plan');
        const status = url.searchParams.get('status') ?? 'all';
        const page = Number(url.searchParams.get('page') ?? '1');

        if (search === 'maya') {
          return createJsonResponse(listEnvelope([MEMBER_ROW], { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }));
        }
        if (role === 'user' && plan === 'pro' && status === 'suspended') {
          return createJsonResponse(listEnvelope([SUSPENDED_ROW], { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }));
        }
        if (page === 2) {
          return createJsonResponse(listEnvelope([PAGE_TWO_ROW], { page: 2, pageSize: 20, totalItems: 21, totalPages: 2 }));
        }
        return createJsonResponse(
          listEnvelope([ADMIN_ROW, MEMBER_ROW, SUSPENDED_ROW], { page: 1, pageSize: 20, totalItems: 21, totalPages: 2 }),
        );
      }
      return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
    });

    renderAdminUsersPage();

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(4);
    expect(rows[2]?.textContent).toContain('Maya Patel');
    expect(rows[2]?.textContent).toContain('3 CVs');
    expect(rows[2]?.textContent).toContain('2026-04');
    expect(rows[2]?.textContent).toContain('PDF 4');
    expect(rows[2]?.textContent).toContain('AI Sum 2');
    expect(rows[2]?.textContent).toContain('AI Bul 5');
    expect(rows[2]?.textContent).toContain('Active');
    expect(rows[3]?.textContent).toContain('Suspended');

    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      expect(screen.getByText('Nadia Chen')).not.toBeNull();
      expect(screen.getByText('Page 2 of 2')).not.toBeNull();
    });
    expect(listUrls.some((u) => u.searchParams.get('page') === '2')).toBe(true);

    await user.click(screen.getByRole('button', { name: /previous/i }));
    await waitFor(() => {
      expect(screen.getByText('Maya Patel')).not.toBeNull();
      expect(screen.getByText('Page 1 of 2')).not.toBeNull();
    });

    const searchInput = screen.getByLabelText('Search users by name or email') as HTMLInputElement;
    await user.type(searchInput, 'maya');
    await waitFor(() => {
      expect(listUrls.some((u) => u.searchParams.get('search') === 'maya')).toBe(true);
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      expect(searchInput.value).toBe('');
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
    });

    await user.selectOptions(screen.getByLabelText('Filter by role'), 'user');
    await user.selectOptions(screen.getByLabelText('Filter by plan'), 'pro');
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'suspended');
    await waitFor(() => {
      expect(
        listUrls.some(
          (u) =>
            u.searchParams.get('role') === 'user' &&
            u.searchParams.get('plan') === 'pro' &&
            u.searchParams.get('status') === 'suspended',
        ),
      ).toBe(true);
      expect(screen.getByText('Liam Carter')).not.toBeNull();
      expect(screen.queryByText('Maya Patel')).toBeNull();
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      expect((screen.getByLabelText('Filter by role') as HTMLSelectElement).value).toBe('all');
      expect((screen.getByLabelText('Filter by plan') as HTMLSelectElement).value).toBe('all');
      expect((screen.getByLabelText('Filter by status') as HTMLSelectElement).value).toBe('all');
      expect(screen.getByText('Maya Patel')).not.toBeNull();
    });
  });
});

describe('AdminUsersPage — Inline Role/Plan & Disabled Self-Guards (TC-ADM-017)', () => {
  it('enforces self-account protection in getRowGuardState', () => {
    const selfGuard = getRowGuardState(ADMIN_ROW, CURRENT_ADMIN.id);
    expect(selfGuard).toMatchObject({ isSelf: true, canChangeRole: false, canSuspend: false, canDelete: false });
    expect(selfGuard.selfGuardReason).toContain('own admin account');
    expect(getRowGuardState(MEMBER_ROW, CURRENT_ADMIN.id)).toEqual({
      isSelf: false, canChangeRole: true, canSuspend: true, canDelete: true, selfGuardReason: null,
    });
    expect(getRowGuardState(ADMIN_ROW, null).isSelf).toBe(false);
  });

  it('disables self-row controls with tooltips while allowing role/plan updates on other users', async () => {
    const user = userEvent.setup();
    let memberState: AdminUserSummary = { ...MEMBER_ROW };
    const patchCalls: Array<{ path: string; body: Record<string, unknown> }> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me') {
        return createJsonResponse({ success: true, data: { user: CURRENT_ADMIN } });
      }
      if (url.pathname === '/api/v1/admin/users' && method === 'GET') {
        return createJsonResponse(listEnvelope([ADMIN_ROW, memberState], { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 }));
      }
      if (url.pathname === `/api/v1/admin/users/${MEMBER_ROW.id}` && method === 'PATCH') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        patchCalls.push({ path: url.pathname, body });
        memberState = {
          ...memberState,
          plan: body.plan === 'pro' || body.plan === 'free' ? body.plan : memberState.plan,
          role: body.role === 'admin' || body.role === 'user' ? body.role : memberState.role,
        };
        return createJsonResponse({ success: true, data: memberState });
      }
      return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
    });

    renderAdminUsersPage();
    await screen.findByText('You');

    const selfRole = screen.getByLabelText(`Role for ${ADMIN_ROW.name}`) as HTMLSelectElement;
    const selfSuspend = screen.getByLabelText(`Suspend ${ADMIN_ROW.name}`) as HTMLButtonElement;
    const selfDelete = screen.getByLabelText(`Delete ${ADMIN_ROW.name}`) as HTMLButtonElement;
    expect([selfRole.disabled, selfSuspend.disabled, selfDelete.disabled]).toEqual([true, true, true]);
    expect(selfRole.title).toContain('own admin account');
    expect(selfSuspend.title).toContain('own admin account');
    expect(selfDelete.title).toContain('own admin account');

    const memberPlan = screen.getByLabelText(`Plan for ${MEMBER_ROW.name}`) as HTMLSelectElement;
    const memberRole = screen.getByLabelText(`Role for ${MEMBER_ROW.name}`) as HTMLSelectElement;
    expect([memberPlan.disabled, memberRole.disabled]).toEqual([false, false]);

    await user.selectOptions(memberPlan, 'pro');
    await waitFor(() => {
      expect(patchCalls).toContainEqual({ path: '/api/v1/admin/users/user-2', body: { plan: 'pro' } });
      expect(screen.getByText(`Updated plan for ${MEMBER_ROW.email} to pro.`)).not.toBeNull();
    });

    await user.selectOptions(memberRole, 'admin');
    await waitFor(() => {
      expect(patchCalls).toContainEqual({ path: '/api/v1/admin/users/user-2', body: { role: 'admin' } });
      expect(screen.getByText(`Updated role for ${MEMBER_ROW.email} to admin.`)).not.toBeNull();
    });
  });
});

describe('AdminUsersPage — Action Modals & Typed-Email Delete Guard (TC-ADM-018)', () => {
  it('validates typed email confirmation case-insensitively and rejects mismatches', () => {
    expect(isDeleteConfirmationValid('maya@example.com', 'maya@example.com')).toBe(true);
    expect(isDeleteConfirmationValid('  MAYA@EXAMPLE.COM ', 'maya@example.com')).toBe(true);
    expect(isDeleteConfirmationValid('other@example.com', 'maya@example.com')).toBe(false);
    expect(isDeleteConfirmationValid('', 'maya@example.com')).toBe(false);
    expect(isDeleteConfirmationValid('maya@example.com', '   ')).toBe(false);
  });

  it('executes Suspend, Revoke Sessions, Reset Quota, and typed-email Delete modals with refetch', async () => {
    const user = userEvent.setup();
    let usersList: AdminUserSummary[] = [ADMIN_ROW, { ...MEMBER_ROW }];
    let listRequests = 0;
    const actions: Array<{ method: string; path: string; body?: unknown }> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url.pathname === '/api/v1/auth/me') {
        return createJsonResponse({ success: true, data: { user: CURRENT_ADMIN } });
      }
      if (url.pathname === '/api/v1/admin/users' && method === 'GET') {
        listRequests += 1;
        return createJsonResponse(listEnvelope(usersList, { page: 1, pageSize: 20, totalItems: usersList.length, totalPages: 1 }));
      }
      if (url.pathname === '/api/v1/admin/users/user-2/suspend' && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { suspended: boolean };
        actions.push({ method, path: url.pathname, body });
        usersList = usersList.map((u) => (u.id === 'user-2' ? { ...u, isSuspended: body.suspended } : u));
        return createJsonResponse({ success: true, data: usersList.find((u) => u.id === 'user-2') });
      }
      if (url.pathname === '/api/v1/admin/users/user-2/revoke-sessions' && method === 'POST') {
        actions.push({ method, path: url.pathname });
        return createJsonResponse({ success: true, data: { userId: 'user-2', revoked: true, tokenVersion: 2 } });
      }
      if (url.pathname === '/api/v1/admin/users/user-2/reset-quota' && method === 'POST') {
        actions.push({ method, path: url.pathname });
        const quota = { monthKey: '2026-04', pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 };
        usersList = usersList.map((u) => (u.id === 'user-2' ? { ...u, currentMonthQuota: quota } : u));
        return createJsonResponse({ success: true, data: { userId: 'user-2', quota } });
      }
      if (url.pathname === '/api/v1/admin/users/user-2' && method === 'DELETE') {
        actions.push({ method, path: url.pathname });
        usersList = usersList.filter((u) => u.id !== 'user-2');
        return createJsonResponse({
          success: true, data: { deleted: true, userId: 'user-2', deletedCvsCount: 3, deletedQuotasCount: 2 },
        });
      }
      return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
    });

    const { queryClient } = renderAdminUsersPage();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    await screen.findByText('Maya Patel');

    await user.click(screen.getByLabelText('Suspend Maya Patel'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Suspend user' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'POST', path: '/api/v1/admin/users/user-2/suspend', body: { suspended: true } });
    });

    await user.click(screen.getByLabelText('Revoke sessions for Maya Patel'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoke sessions' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'POST', path: '/api/v1/admin/users/user-2/revoke-sessions' });
    });

    await user.click(screen.getByLabelText('Reset quota for Maya Patel'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Reset quota' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'POST', path: '/api/v1/admin/users/user-2/reset-quota' });
    });

    const beforeDeleteCount = listRequests;
    await user.click(screen.getByLabelText('Delete Maya Patel'));
    const deleteDialog = await screen.findByRole('dialog');
    const confirmDelete = within(deleteDialog).getByRole('button', { name: 'Delete user' }) as HTMLButtonElement;
    const emailInput = within(deleteDialog).getByLabelText(`Type ${MEMBER_ROW.email} to confirm deletion`);

    expect(confirmDelete.disabled).toBe(true);
    await user.type(emailInput, 'wrong@example.com');
    expect(confirmDelete.disabled).toBe(true);

    await user.clear(emailInput);
    await user.type(emailInput, MEMBER_ROW.email);
    expect(confirmDelete.disabled).toBe(false);

    await user.click(confirmDelete);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'DELETE', path: '/api/v1/admin/users/user-2' });
      expect(listRequests).toBeGreaterThan(beforeDeleteCount);
      expect(screen.queryByText('Maya Patel')).toBeNull();
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ADMIN_STATS_QUERY_KEY });
  });
});
