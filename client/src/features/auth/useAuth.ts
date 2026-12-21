import type { LoginInput, LogoutAllResponse, RegisterInput, UserProfile } from '@nexcv/shared';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { resetBuilderSyncForAuthChange } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import {
  fetchCurrentUser,
  loginUser,
  logoutAllDevices,
  logoutUser,
  registerUser,
} from './authApi';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

export function purgeClientAuthState(queryClient: QueryClient): void {
  resetBuilderSyncForAuthChange();
  queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, null);
  queryClient.removeQueries({ queryKey: ['cvs'] });
  queryClient.removeQueries({ queryKey: ['account'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
  useCvBuilderStore.getState().resetToLocalDrafts();
}

function clearUserScopedCaches(queryClient: QueryClient): void {
  resetBuilderSyncForAuthChange();
  queryClient.removeQueries({ queryKey: ['cvs'] });
  queryClient.removeQueries({ queryKey: ['account'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
  useCvBuilderStore.getState().resetToLocalDrafts();
}

export function useAuth() {
  const queryClient = useQueryClient();

  const meQuery = useQuery<UserProfile | null>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const user = meQuery.data ?? null;
  const prevUserIdRef = useRef<string | null>(null);

  // Clear cached server CVs when session expires, logs out in another tab, or switches user
  useEffect(() => {
    if (meQuery.isLoading) {
      return;
    }
    const currentId = user?.id ?? null;
    const prevId = prevUserIdRef.current;

    if (prevId !== null && prevId !== currentId) {
      clearUserScopedCaches(queryClient);
    } else if (
      currentId === null &&
      useCvBuilderStore.getState().drafts.some((draft) => draft.isServerBacked)
    ) {
      clearUserScopedCaches(queryClient);
    }

    prevUserIdRef.current = currentId;
  }, [meQuery.isLoading, user?.id, queryClient]);

  const loginMutation = useMutation<UserProfile, Error, LoginInput>({
    mutationFn: loginUser,
    onSuccess: (signedInUser) => {
      clearUserScopedCaches(queryClient);
      queryClient.setQueryData(AUTH_QUERY_KEY, signedInUser);
    },
  });

  const registerMutation = useMutation<UserProfile, Error, RegisterInput>({
    mutationFn: registerUser,
    onSuccess: (registeredUser) => {
      clearUserScopedCaches(queryClient);
      queryClient.setQueryData(AUTH_QUERY_KEY, registeredUser);
    },
  });

  const logoutMutation = useMutation<void, Error, void>({
    mutationFn: logoutUser,
    onSettled: () => {
      purgeClientAuthState(queryClient);
    },
  });

  const logoutAllMutation = useMutation<LogoutAllResponse, Error, void>({
    mutationFn: logoutAllDevices,
    onSuccess: () => {
      purgeClientAuthState(queryClient);
    },
  });

  return {
    user,
    isAuthenticated: Boolean(user),
    isLoading: meQuery.isLoading,
    loginMutation,
    registerMutation,
    logoutMutation,
    logoutAllMutation,
  };
}
