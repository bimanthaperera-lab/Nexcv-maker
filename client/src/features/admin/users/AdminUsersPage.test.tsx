// @vitest-environment jsdom
import type { AdminUserSummary, PaginationMeta, UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_STATS_QUERY_KEY } from '../api/adminApi';
import { AdminUsersPage, getRowGuardState } from './AdminUsersPage';
import { isEmailConfirmationValid } from './UserActionModals';

const FORBIDDEN_INTERNAL_TERMS = /tokenVersion|isSuspended|UsageQuota|HTTP 403/i;

const makeUser = (overrides: Partial<AdminUserSummary> & Pick<AdminUserSummary, 'id' | 'name' | 'email'>): AdminUserSummary => ({
  plan: 'free', role: 'user', isSuspended: false, cvCount: 2,
  createdAt: '2026-03-14T11:30:00.000Z', updatedAt: '2026-04-10T11:30:00.000Z',
  currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 1, aiSummaryCount: 0, aiBulletsCount: 1 },
  ...overrides,
});

const CURRENT_ADMIN: UserProfile = {
  id: 'admin-1', name: 'Alex Morgan', email: 'alex@nexcv.dev', plan: 'pro', role: 'admin',
  isSuspended: false, createdAt: '2026-01-10T09:00:00.000Z', updatedAt: '2026-04-01T09:00:00.000Z',
};
const ADMIN_ROW = makeUser({ ...CURRENT_ADMIN, cvCount: 1, currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 2, aiSummaryCount: 1, aiBulletsCount: 0 } });
const PEER_ADMIN_ROW = makeUser({ id: 'admin-2', name: 'Elena Vance', email: 'elena@nexcv.dev', plan: 'pro', role: 'admin' });
const MEMBER_ROW = makeUser({ id: 'user-2', name: 'Maya Patel', email: 'maya@example.com', cvCount: 3, currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 4, aiSummaryCount: 2, aiBulletsCount: 5 } });
const SUSPENDED_ROW = makeUser({ id: 'user-3', name: 'Liam Carter', email: 'liam@example.com', plan: 'pro', isSuspended: true, cvCount: 0, currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 } });
const PAGE_TWO_ROW = makeUser({ id: 'user-4', name: 'Nadia Chen', email: 'nadia@example.com', currentMonthQuota: { monthKey: '2026-04', pdfExportCount: 1, aiSummaryCount: 0, aiBulletsCount: 3 } });

const createJsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const listEnvelope = (items: AdminUserSummary[], pagination: PaginationMeta) => ({ success: true, data: items, pagination });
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
      if (url.pathname === '/api/v1/auth/me') return createJsonResponse({ success: true, data: { user: CURRENT_ADMIN } });
      if (url.pathname === '/api/v1/admin/users') {
        listUrls.push(url);
        const p = url.searchParams;
        if (p.get('search') === 'maya') return createJsonResponse(listEnvelope([MEMBER_ROW], { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }));
        if (p.get('role') === 'user' && p.get('plan') === 'pro' && p.get('status') === 'suspended') {
          return createJsonResponse(listEnvelope([SUSPENDED_ROW], { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 }));
        }
        if (Number(p.get('page') ?? '1') === 2) return createJsonResponse(listEnvelope([PAGE_TWO_ROW], { page: 2, pageSize: 20, totalItems: 21, totalPages: 2 }));
        return createJsonResponse(listEnvelope([ADMIN_ROW, MEMBER_ROW, SUSPENDED_ROW], { page: 1, pageSize: 20, totalItems: 21, totalPages: 2 }));
      }
      return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
    });

    renderAdminUsersPage();

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(4);
    for (const token of ['Maya Patel', '3 CVs', '2026-04', 'PDF 4', 'AI Sum 2', 'AI Bul 5', 'Active']) {
      expect(rows[2]?.textContent).toContain(token);
    }
    expect(rows[3]?.textContent).toContain('Suspended');

    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => { expect(screen.getByText('Nadia Chen')).not.toBeNull(); expect(screen.getByText('Page 2 of 2')).not.toBeNull(); });
    expect(listUrls.some((u) => u.searchParams.get('page') === '2')).toBe(true);

    await user.click(screen.getByRole('button', { name: /previous/i }));
    await waitFor(() => { expect(screen.getByText('Maya Patel')).not.toBeNull(); expect(screen.getByText('Page 1 of 2')).not.toBeNull(); });

    const searchInput = screen.getByLabelText('Search users by name or email') as HTMLInputElement;
    await user.type(searchInput, 'maya');
    await waitFor(() => {
      expect(listUrls.some((u) => u.searchParams.get('search') === 'maya')).toBe(true);
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => { expect(searchInput.value).toBe(''); expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4); });

    await user.selectOptions(screen.getByLabelText('Filter by role'), 'user');
    await user.selectOptions(screen.getByLabelText('Filter by plan'), 'pro');
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'suspended');
    await waitFor(() => {
      expect(listUrls.some((u) => u.searchParams.get('role') === 'user' && u.searchParams.get('plan') === 'pro' && u.searchParams.get('status') === 'suspended')).toBe(true);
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

function setupStatefulUsersApi(initialUsers: AdminUserSummary[]) {
  let usersList = initialUsers.map((u) => ({ ...u, currentMonthQuota: { ...u.currentMonthQuota } }));
  let listRequests = 0;
  const actions: Array<{ method: string; path: string; body?: Record<string, unknown> }> = [];

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { pathname } = parseUrl(input);
    const method = (init?.method ?? 'GET').toUpperCase();
    if (pathname === '/api/v1/auth/me') return createJsonResponse({ success: true, data: { user: CURRENT_ADMIN } });
    if (pathname === '/api/v1/admin/users' && method === 'GET') {
      listRequests += 1;
      return createJsonResponse(listEnvelope(usersList, { page: 1, pageSize: 20, totalItems: usersList.length, totalPages: 1 }));
    }
    const userMatch = /^\/api\/v1\/admin\/users\/([^/]+)$/.exec(pathname);
    if (userMatch && method === 'PATCH') {
      const id = decodeURIComponent(userMatch[1]!);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      actions.push({ method, path: pathname, body });
      usersList = usersList.map((u) => (u.id === id ? {
        ...u,
        ...(body.plan === 'free' || body.plan === 'pro' ? { plan: body.plan } : {}),
        ...(body.role === 'admin' || body.role === 'user' ? { role: body.role } : {}),
      } : u));
      return createJsonResponse({ success: true, data: usersList.find((u) => u.id === id) });
    }
    if (userMatch && method === 'DELETE') {
      const id = decodeURIComponent(userMatch[1]!);
      actions.push({ method, path: pathname });
      usersList = usersList.filter((u) => u.id !== id);
      return createJsonResponse({ success: true, data: { deleted: true, userId: id, deletedCvsCount: 3, deletedQuotasCount: 2 } });
    }
    const actionMatch = /^\/api\/v1\/admin\/users\/([^/]+)\/(suspend|revoke-sessions|reset-quota)$/.exec(pathname);
    if (actionMatch && method === 'POST') {
      const id = decodeURIComponent(actionMatch[1]!);
      const kind = actionMatch[2]!;
      if (kind === 'suspend') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { suspended: boolean };
        actions.push({ method, path: pathname, body });
        usersList = usersList.map((u) => (u.id === id ? { ...u, isSuspended: body.suspended } : u));
        return createJsonResponse({ success: true, data: usersList.find((u) => u.id === id) });
      }
      actions.push({ method, path: pathname });
      if (kind === 'revoke-sessions') return createJsonResponse({ success: true, data: { userId: id, revoked: true, tokenVersion: 2 } });
      const quota = { monthKey: '2026-04', pdfExportCount: 0, aiSummaryCount: 0, aiBulletsCount: 0 };
      usersList = usersList.map((u) => (u.id === id ? { ...u, currentMonthQuota: quota } : u));
      return createJsonResponse({ success: true, data: { userId: id, quota } });
    }
    return createJsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } }, 404);
  });

  return { actions, getListRequests: () => listRequests };
}

describe('AdminUsersPage — Read-Only Role Badges & Active Delete Lock (TC-ADM-029)', () => {
  it('enforces self and active-user delete locks in getRowGuardState', () => {
    expect(getRowGuardState(ADMIN_ROW, CURRENT_ADMIN.id)).toEqual({
      isSelf: true, canChangeRole: false, canSuspend: false, canDelete: false,
      selfGuardReason: 'You cannot demote, suspend, or delete your own admin account.',
      deleteGuardReason: 'Cannot delete your own account',
    });
    expect(getRowGuardState(MEMBER_ROW, CURRENT_ADMIN.id)).toEqual({
      isSelf: false, canChangeRole: true, canSuspend: true, canDelete: false,
      selfGuardReason: null, deleteGuardReason: 'Suspend account first to enable',
    });
    expect(getRowGuardState(SUSPENDED_ROW, CURRENT_ADMIN.id)).toEqual({
      isSelf: false, canChangeRole: true, canSuspend: true, canDelete: true,
      selfGuardReason: null, deleteGuardReason: null,
    });
  });

  it('renders read-only role badges with zero inline role selects and enforces self & active delete locks', async () => {
    const user = userEvent.setup();
    const { actions } = setupStatefulUsersApi([ADMIN_ROW, MEMBER_ROW, SUSPENDED_ROW]);
    renderAdminUsersPage();

    await screen.findByText('You');
    const table = screen.getByRole('table');
    expect(within(table).queryByLabelText(/^Role for /i)).toBeNull();
    expect((screen.getByLabelText(`Suspend ${ADMIN_ROW.name}`) as HTMLButtonElement).disabled).toBe(true);

    await user.click(screen.getByLabelText(`More actions for ${ADMIN_ROW.name}`));
    const selfMenu = screen.getByRole('menu', { name: `Actions for ${ADMIN_ROW.name}` });
    expect((within(selfMenu).getByRole('menuitem', { name: /demote to user/i }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(selfMenu).getByRole('menuitem', { name: /delete user permanently/i }) as HTMLButtonElement).disabled).toBe(true);
    await user.keyboard('{Escape}');

    await user.click(screen.getByLabelText(`More actions for ${MEMBER_ROW.name}`));
    const memberDelete = within(screen.getByRole('menu')).getByRole('menuitem', { name: /delete user permanently/i }) as HTMLButtonElement;
    expect(memberDelete.disabled).toBe(true);
    expect(memberDelete.textContent).toContain('Suspend account first to enable');
    await user.keyboard('{Escape}');

    await user.selectOptions(screen.getByLabelText(`Plan for ${MEMBER_ROW.name}`), 'pro');
    await waitFor(() => {
      expect(actions).toContainEqual({ method: 'PATCH', path: '/api/v1/admin/users/user-2', body: { plan: 'pro' } });
    });
  });
});

describe('AdminUsersPage — Role Promotion Email Guard & Demotion (TC-ADM-030)', () => {
  it('requires exact case-insensitive email for Promote to Admin and confirms Demote to User', async () => {
    expect(isEmailConfirmationValid('  MAYA@EXAMPLE.COM ', 'maya@example.com')).toBe(true);
    expect(isEmailConfirmationValid('other@example.com', 'maya@example.com')).toBe(false);

    const user = userEvent.setup();
    const { actions } = setupStatefulUsersApi([ADMIN_ROW, MEMBER_ROW, PEER_ADMIN_ROW]);
    renderAdminUsersPage();
    await screen.findByText('Maya Patel');

    await user.click(screen.getByLabelText(`More actions for ${MEMBER_ROW.name}`));
    await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /promote to admin/i }));
    const promoteDialog = await screen.findByRole('dialog');
    const promoteBtn = within(promoteDialog).getByRole('button', { name: 'Promote to Admin' }) as HTMLButtonElement;
    const emailInput = within(promoteDialog).getByLabelText(`Type ${MEMBER_ROW.email} to confirm promotion`);

    expect(promoteBtn.disabled).toBe(true);
    await user.type(emailInput, 'wrong@example.com');
    expect(promoteBtn.disabled).toBe(true);
    await user.clear(emailInput);
    await user.type(emailInput, 'MAYA@EXAMPLE.COM');
    expect(promoteBtn.disabled).toBe(false);
    await user.click(promoteBtn);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'PATCH', path: '/api/v1/admin/users/user-2', body: { role: 'admin' } });
    });

    await user.click(screen.getByLabelText(`More actions for ${PEER_ADMIN_ROW.name}`));
    await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /demote to user/i }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Demote to User' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'PATCH', path: '/api/v1/admin/users/admin-2', body: { role: 'user' } });
    });
  });
});

describe('AdminUsersPage — Portal Menu, Suspend-then-Delete & Safe Copy (TC-ADM-031, TC-ADM-032)', () => {
  it('portals menu into document.body, dismisses on Escape/outside click, and completes suspend-then-delete with cache invalidation', async () => {
    const user = userEvent.setup();
    const { actions, getListRequests } = setupStatefulUsersApi([ADMIN_ROW, MEMBER_ROW]);
    const { queryClient } = renderAdminUsersPage();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    await screen.findByText('Maya Patel');

    const trigger = screen.getByLabelText(`More actions for ${MEMBER_ROW.name}`);
    await user.click(trigger);
    const menu = screen.getByRole('menu', { name: `Actions for ${MEMBER_ROW.name}` });
    expect(menu.parentElement).toBe(document.body);
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: /revoke active sessions/i }));

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: /reset monthly quota/i }));

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await user.keyboard('{ArrowUp}');
    const reopenedMenu = screen.getByRole('menu', { name: `Actions for ${MEMBER_ROW.name}` });
    expect(document.activeElement).toBe(within(reopenedMenu).getByRole('menuitem', { name: /promote to admin/i }));
    await user.keyboard('{Escape}');
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await user.click(screen.getByRole('heading', { name: 'User directory' }));
    expect(screen.queryByRole('menu')).toBeNull();

    await user.click(screen.getByLabelText(`Suspend ${MEMBER_ROW.name}`));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Suspend user' }));
    await waitFor(() => {
      expect(actions).toContainEqual({ method: 'POST', path: '/api/v1/admin/users/user-2/suspend', body: { suspended: true } });
    });

    const beforeDeleteCount = getListRequests();
    await user.click(screen.getByLabelText(`More actions for ${MEMBER_ROW.name}`));
    const deleteItem = within(screen.getByRole('menu')).getByRole('menuitem', { name: /delete user permanently/i }) as HTMLButtonElement;
    expect(deleteItem.disabled).toBe(false);
    await user.click(deleteItem);

    const deleteDialog = await screen.findByRole('dialog');
    const confirmDelete = within(deleteDialog).getByRole('button', { name: 'Delete user' }) as HTMLButtonElement;
    expect(confirmDelete.disabled).toBe(true);
    await user.type(within(deleteDialog).getByLabelText(`Type ${MEMBER_ROW.email} to confirm deletion`), MEMBER_ROW.email);
    expect(confirmDelete.disabled).toBe(false);
    await user.click(confirmDelete);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(actions).toContainEqual({ method: 'DELETE', path: '/api/v1/admin/users/user-2' });
      expect(getListRequests()).toBeGreaterThan(beforeDeleteCount);
      expect(screen.queryByText('Maya Patel')).toBeNull();
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ADMIN_STATS_QUERY_KEY });
  });

  it('keeps all 5 user action modals free of internal schema or HTTP jargon (TC-ADM-032)', async () => {
    const user = userEvent.setup();
    setupStatefulUsersApi([ADMIN_ROW, MEMBER_ROW, PEER_ADMIN_ROW, SUSPENDED_ROW]);
    renderAdminUsersPage();
    await screen.findByText('Maya Patel');

    const assertSafeAndClose = async () => {
      const dialog = await screen.findByRole('dialog');
      expect(dialog.textContent ?? '').not.toMatch(FORBIDDEN_INTERNAL_TERMS);
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull(); });
    };

    await user.click(screen.getByLabelText(`Suspend ${MEMBER_ROW.name}`));
    await assertSafeAndClose();

    for (const label of [/revoke active sessions/i, /reset monthly quota/i, /promote to admin/i]) {
      await user.click(screen.getByLabelText(`More actions for ${MEMBER_ROW.name}`));
      await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: label }));
      await assertSafeAndClose();
    }

    await user.click(screen.getByLabelText(`More actions for ${PEER_ADMIN_ROW.name}`));
    await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /demote to user/i }));
    await assertSafeAndClose();

    await user.click(screen.getByLabelText(`More actions for ${SUSPENDED_ROW.name}`));
    await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /delete user permanently/i }));
    await assertSafeAndClose();
  });
});
