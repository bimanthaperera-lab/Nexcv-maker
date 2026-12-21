import type {
  AccountQuotaSummaryResponse,
  ChangePasswordInput,
  ChangePasswordResponse,
  DeleteAccountInput,
  DeleteAccountResponse,
  UpdateAccountInput,
  UpdateAccountResponse,
  UserProfile,
} from '@nexcv/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AUTH_QUERY_KEY, purgeClientAuthState } from '../auth/useAuth';
import {
  changeAccountPassword,
  deleteAccount,
  fetchAccountSummary,
  updateAccountName,
} from './accountApi';

export const ACCOUNT_QUERY_KEY = ['account', 'me'] as const;

export function useAccountSummary(enabled: boolean) {
  return useQuery<AccountQuotaSummaryResponse>({
    queryKey: ACCOUNT_QUERY_KEY,
    queryFn: fetchAccountSummary,
    enabled,
    retry: false,
    staleTime: 60 * 1000,
  });
}

export function useUpdateAccountName() {
  const queryClient = useQueryClient();

  return useMutation<UpdateAccountResponse, Error, UpdateAccountInput>({
    mutationFn: updateAccountName,
    onSuccess: (data) => {
      queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, data.user);
      queryClient.setQueryData<AccountQuotaSummaryResponse | undefined>(
        ACCOUNT_QUERY_KEY,
        (previous) => (previous ? { ...previous, user: data.user } : previous),
      );
    },
  });
}

export function useChangeAccountPassword() {
  const queryClient = useQueryClient();

  return useMutation<ChangePasswordResponse, Error, ChangePasswordInput>({
    mutationFn: changeAccountPassword,
    onSuccess: (data) => {
      queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, data.user);
      queryClient.setQueryData<AccountQuotaSummaryResponse | undefined>(
        ACCOUNT_QUERY_KEY,
        (previous) => (previous ? { ...previous, user: data.user } : previous),
      );
    },
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation<DeleteAccountResponse, Error, DeleteAccountInput>({
    mutationFn: deleteAccount,
    onSuccess: () => {
      purgeClientAuthState(queryClient);
    },
  });
}
