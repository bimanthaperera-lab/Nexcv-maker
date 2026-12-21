// @vitest-environment jsdom
import type { UserProfile } from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY } from '../auth/useAuth';
import * as builderSyncModule from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { AccountSettingsModal } from './AccountSettingsModal';
import { ACCOUNT_QUERY_KEY } from './useAccount';

const BASE_USER: UserProfile = {
  id: 'user-1',
  name: 'Alex Morgan',
  email: 'alex@nexcv.dev',
  plan: 'pro',
  role: 'admin',
  isSuspended: false,
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-04-01T09:00:00.000Z',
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

function ModalHarness({ initialOpen = true }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Reopen settings
      </button>
      <AccountSettingsModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function renderModal(user: UserProfile = BASE_USER) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 60_000 }, mutations: { retry: false } },
  });
  queryClient.setQueryData(AUTH_QUERY_KEY, user);
  queryClient.setQueryData(['cvs', user.id], [{ id: 'cv-1' }]);
  queryClient.setQueryData(ACCOUNT_QUERY_KEY, {
    user,
    quota: {
      monthKey: '2026-04',
      pdfExportCount: 1,
      aiSummaryCount: 2,
      aiBulletsCount: 3,
      limits: { pdfExports: 100, aiSummary: 200, aiBullets: 300 },
    },
  });
  queryClient.setQueryData(['admin', 'stats'], { totalUsers: 5 });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<ModalHarness />} />
          <Route path="/login" element={<div>Login screen</div>} />
          <Route path="/" element={<div>Landing screen</div>} />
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

describe('AccountSettingsModal — Profile & Password Flows', () => {
  it('validates display name and shows read-only email, plan, and admin badges (TC-ACC-003)', async () => {
    const user = userEvent.setup();
    renderModal();

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('alex@nexcv.dev')).toBeTruthy();
    expect(within(dialog).getByText('Pro')).toBeTruthy();
    expect(within(dialog).getByText('Admin')).toBeTruthy();

    const input = within(dialog).getByLabelText('Display name') as HTMLInputElement;
    await user.clear(input);
    await user.type(input, 'A');
    await user.click(within(dialog).getByRole('button', { name: 'Save name' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('at least 2 characters');
  });

  it('validates password changes, reports wrong current password, and clears inputs on success (TC-ACC-005, TC-ACC-006)', async () => {
    const user = userEvent.setup();
    const passwordPayloads: Array<{ currentPassword: string; newPassword: string }> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/users/me/password' && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body ?? '{}')) as {
          currentPassword: string;
          newPassword: string;
        };
        passwordPayloads.push(body);
        if (body.currentPassword === 'WrongPass123!') {
          return jsonResponse(
            { success: false, error: { code: 'UNAUTHORIZED', message: 'Current password is incorrect.' } },
            401,
          );
        }
        return jsonResponse({
          success: true,
          data: {
            user: { ...BASE_USER, updatedAt: '2026-04-16T12:00:00.000Z' },
            passwordUpdated: true,
          },
        });
      }
      return jsonResponse(
        { success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } },
        404,
      );
    });

    const { queryClient } = renderModal();
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: 'Security' }));

    const currentInput = within(dialog).getByLabelText('Current password') as HTMLInputElement;
    const newInput = within(dialog).getByLabelText('New password') as HTMLInputElement;
    const confirmInput = within(dialog).getByLabelText('Confirm new password') as HTMLInputElement;
    const submitBtn = within(dialog).getByRole('button', { name: 'Update password' });

    await user.click(submitBtn);
    expect(within(dialog).getByRole('alert').textContent).toContain('Enter your current password.');

    await user.type(currentInput, 'OldPass123!');
    await user.type(newInput, 'short');
    await user.type(confirmInput, 'short');
    await user.click(submitBtn);
    expect(within(dialog).getByRole('alert').textContent).toContain('at least 8 characters');

    await user.clear(newInput);
    await user.clear(confirmInput);
    await user.type(newInput, 'OldPass123!');
    await user.type(confirmInput, 'OldPass123!');
    await user.click(submitBtn);
    expect(within(dialog).getByRole('alert').textContent).toContain('must be different');

    await user.clear(newInput);
    await user.clear(confirmInput);
    await user.type(newInput, 'NewSecurePass99!');
    await user.type(confirmInput, 'MismatchPass99!');
    await user.click(submitBtn);
    expect(within(dialog).getByRole('alert').textContent).toContain('do not match');

    await user.clear(currentInput);
    await user.clear(confirmInput);
    await user.type(currentInput, 'WrongPass123!');
    await user.type(confirmInput, 'NewSecurePass99!');
    await user.click(submitBtn);
    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain('Current password is incorrect.');
    });

    await user.clear(currentInput);
    await user.type(currentInput, 'CorrectPass123!');
    await user.click(submitBtn);

    await waitFor(() => {
      expect(within(dialog).getByRole('status').textContent).toContain('Password updated.');
      expect(currentInput.value).toBe('');
      expect(newInput.value).toBe('');
      expect(confirmInput.value).toBe('');
    });
    expect(passwordPayloads).toHaveLength(2);
    expect(queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY)?.id).toBe(BASE_USER.id);
  });

  it('clears password inputs and errors on tab switch and modal close (TC-ACC-010)', async () => {
    const user = userEvent.setup();
    renderModal();

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: 'Security' }));
    await user.type(within(dialog).getByLabelText('Current password'), 'TempSecret123!');
    await user.click(within(dialog).getByRole('button', { name: 'Update password' }));
    expect(within(dialog).getByRole('alert')).toBeTruthy();

    await user.click(within(dialog).getByRole('tab', { name: 'Profile' }));
    await user.click(within(dialog).getByRole('tab', { name: 'Security' }));
    expect((within(dialog).getByLabelText('Current password') as HTMLInputElement).value).toBe('');
    expect(within(dialog).queryByRole('alert')).toBeNull();

    await user.type(within(dialog).getByLabelText('Current password to confirm'), 'DeleteSecret1!');
    await user.click(within(dialog).getByRole('button', { name: 'Close dialog' }));
    await user.click(screen.getByRole('button', { name: 'Reopen settings' }));
    const reopened = screen.getByRole('dialog');
    await user.click(within(reopened).getByRole('tab', { name: 'Security' }));
    expect(
      (within(reopened).getByLabelText('Current password to confirm') as HTMLInputElement).value,
    ).toBe('');
  });
});

describe('AccountSettingsModal — Sign Out All Devices & Account Deletion', () => {
  it('calls /auth/logout-all, purges client auth/query/builder/sync state, and navigates to /login (TC-ACC-007)', async () => {
    const user = userEvent.setup();
    const syncResetSpy = vi.spyOn(builderSyncModule, 'resetBuilderSyncForAuthChange');
    const resetLocalSpy = vi.spyOn(useCvBuilderStore.getState(), 'resetToLocalDrafts');
    const calls: Array<{ method: string; path: string }> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      calls.push({ method, path: url.pathname });
      if (url.pathname === '/api/v1/auth/logout-all' && method === 'POST') {
        return jsonResponse({ success: true, data: { loggedOut: true, revokedAllSessions: true } });
      }
      return jsonResponse(
        { success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } },
        404,
      );
    });

    const { queryClient } = renderModal();
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: 'Security' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sign out all devices' }));

    await screen.findByText('Login screen');
    expect(calls).toContainEqual({ method: 'POST', path: '/api/v1/auth/logout-all' });
    expect(syncResetSpy).toHaveBeenCalled();
    expect(resetLocalSpy).toHaveBeenCalled();
    expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
    expect(queryClient.getQueryData(['cvs', BASE_USER.id])).toBeUndefined();
    expect(queryClient.getQueryData(ACCOUNT_QUERY_KEY)).toBeUndefined();
    expect(queryClient.getQueryData(['admin', 'stats'])).toBeUndefined();
  });

  it('handles wrong password error and confirmed delete purging state and navigating to / (TC-ACC-008, TC-ACC-009)', async () => {
    const user = userEvent.setup();
    const syncResetSpy = vi.spyOn(builderSyncModule, 'resetBuilderSyncForAuthChange');
    const resetLocalSpy = vi.spyOn(useCvBuilderStore.getState(), 'resetToLocalDrafts');
    const deleteBodies: Array<{ password: string }> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = parseUrl(input);
      if (url.pathname === '/api/v1/users/me' && init?.method === 'DELETE') {
        const body = JSON.parse(String(init.body ?? '{}')) as { password: string };
        deleteBodies.push(body);
        if (body.password !== 'ValidPass123!') {
          return jsonResponse(
            { success: false, error: { code: 'UNAUTHORIZED', message: 'Password is incorrect.' } },
            401,
          );
        }
        return jsonResponse({
          success: true,
          data: {
            deleted: true,
            userId: BASE_USER.id,
            deletedCvsCount: 2,
            deletedQuotasCount: 1,
            deletedPhotoFilesCount: 1,
          },
        });
      }
      return jsonResponse(
        { success: false, error: { code: 'NOT_FOUND', message: 'Unexpected' } },
        404,
      );
    });

    const { queryClient } = renderModal();
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: 'Security' }));

    const deleteInput = within(dialog).getByLabelText('Current password to confirm') as HTMLInputElement;
    const deleteBtn = within(dialog).getByRole('button', { name: 'Delete account' }) as HTMLButtonElement;
    expect(deleteBtn.disabled).toBe(true);

    await user.type(deleteInput, 'BadPass123!');
    expect(deleteBtn.disabled).toBe(false);
    await user.click(deleteBtn);

    await waitFor(() => {
      expect(within(dialog).getByRole('alert').textContent).toContain('Password is incorrect.');
    });
    expect(queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY)?.id).toBe(BASE_USER.id);

    await user.clear(deleteInput);
    await user.type(deleteInput, 'ValidPass123!');
    await user.click(deleteBtn);

    await screen.findByText('Landing screen');
    expect(deleteBodies).toEqual([{ password: 'BadPass123!' }, { password: 'ValidPass123!' }]);
    expect(syncResetSpy).toHaveBeenCalled();
    expect(resetLocalSpy).toHaveBeenCalled();
    expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
    expect(queryClient.getQueryData(['cvs', BASE_USER.id])).toBeUndefined();
    expect(queryClient.getQueryData(ACCOUNT_QUERY_KEY)).toBeUndefined();
    expect(queryClient.getQueryData(['admin', 'stats'])).toBeUndefined();
  });
});
