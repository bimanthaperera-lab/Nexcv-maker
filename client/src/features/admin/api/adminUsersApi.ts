import type {
  AdminDeleteUserResponse,
  AdminResetQuotaResponse,
  AdminRevokeSessionsResponse,
  AdminSuspendUserInput,
  AdminUpdateUserInput,
  AdminUserListQuery,
  AdminUserSummary,
} from '@nexcv/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  apiListRequest,
  apiRequest,
  type ApiListResult,
} from '../../../lib/apiClient';
import { ADMIN_STATS_QUERY_KEY } from './adminApi';

export const ADMIN_USERS_QUERY_KEY = ['admin', 'users'] as const;

export interface UpdateAdminUserVariables {
  id: string;
  input: AdminUpdateUserInput;
}

export interface SuspendAdminUserVariables {
  id: string;
  suspended: AdminSuspendUserInput['suspended'];
}

export function buildAdminUsersQueryString(filters: Partial<AdminUserListQuery>): string {
  const params = new URLSearchParams();

  if (typeof filters.search === 'string') {
    const trimmed = filters.search.trim();
    if (trimmed.length > 0) {
      params.set('search', trimmed);
    }
  }

  if (filters.role) {
    params.set('role', filters.role);
  }

  if (filters.plan) {
    params.set('plan', filters.plan);
  }

  if (filters.status) {
    params.set('status', filters.status);
  }

  if (typeof filters.page === 'number' && Number.isFinite(filters.page) && filters.page >= 1) {
    params.set('page', String(Math.floor(filters.page)));
  }

  if (typeof filters.limit === 'number' && Number.isFinite(filters.limit) && filters.limit >= 1) {
    params.set('limit', String(Math.floor(filters.limit)));
  }

  return params.toString();
}

export function adminUsersListKey(filters: Partial<AdminUserListQuery> = {}) {
  return [...ADMIN_USERS_QUERY_KEY, 'list', filters] as const;
}

export function listAdminUsersApi(
  filters: Partial<AdminUserListQuery> = {},
): Promise<ApiListResult<AdminUserSummary>> {
  const query = buildAdminUsersQueryString(filters);
  const path = query.length > 0 ? `/admin/users?${query}` : '/admin/users';
  return apiListRequest<AdminUserSummary>(path, { method: 'GET' });
}

export function updateAdminUserApi({
  id,
  input,
}: UpdateAdminUserVariables): Promise<AdminUserSummary> {
  return apiRequest<AdminUserSummary>(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  });
}

export function suspendAdminUserApi({
  id,
  suspended,
}: SuspendAdminUserVariables): Promise<AdminUserSummary> {
  const body: AdminSuspendUserInput = { suspended };
  return apiRequest<AdminUserSummary>(`/admin/users/${encodeURIComponent(id)}/suspend`, {
    method: 'POST',
    body,
  });
}

export function revokeUserSessionsApi(id: string): Promise<AdminRevokeSessionsResponse> {
  return apiRequest<AdminRevokeSessionsResponse>(
    `/admin/users/${encodeURIComponent(id)}/revoke-sessions`,
    { method: 'POST' },
  );
}

export function resetUserQuotaApi(id: string): Promise<AdminResetQuotaResponse> {
  return apiRequest<AdminResetQuotaResponse>(
    `/admin/users/${encodeURIComponent(id)}/reset-quota`,
    { method: 'POST' },
  );
}

export function deleteAdminUserApi(id: string): Promise<AdminDeleteUserResponse> {
  return apiRequest<AdminDeleteUserResponse>(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

async function invalidateAdminUserCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ADMIN_STATS_QUERY_KEY }),
  ]);
}

export function useAdminUsers(filters: Partial<AdminUserListQuery> = {}) {
  return useQuery<ApiListResult<AdminUserSummary>>({
    queryKey: adminUsersListKey(filters),
    queryFn: () => listAdminUsersApi(filters),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 15_000,
  });
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient();

  return useMutation<AdminUserSummary, Error, UpdateAdminUserVariables>({
    mutationFn: updateAdminUserApi,
    onSuccess: async () => {
      await invalidateAdminUserCaches(queryClient);
    },
  });
}

export function useSuspendAdminUser() {
  const queryClient = useQueryClient();

  return useMutation<AdminUserSummary, Error, SuspendAdminUserVariables>({
    mutationFn: suspendAdminUserApi,
    onSuccess: async () => {
      await invalidateAdminUserCaches(queryClient);
    },
  });
}

export function useRevokeUserSessions() {
  const queryClient = useQueryClient();

  return useMutation<AdminRevokeSessionsResponse, Error, string>({
    mutationFn: revokeUserSessionsApi,
    onSuccess: async () => {
      await invalidateAdminUserCaches(queryClient);
    },
  });
}

export function useResetUserQuota() {
  const queryClient = useQueryClient();

  return useMutation<AdminResetQuotaResponse, Error, string>({
    mutationFn: resetUserQuotaApi,
    onSuccess: async () => {
      await invalidateAdminUserCaches(queryClient);
    },
  });
}

export function useDeleteAdminUser() {
  const queryClient = useQueryClient();

  return useMutation<AdminDeleteUserResponse, Error, string>({
    mutationFn: deleteAdminUserApi,
    onSuccess: async () => {
      await invalidateAdminUserCaches(queryClient);
    },
  });
}
