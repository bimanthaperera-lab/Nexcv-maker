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
export const AUTH_LOGOUT_STORAGE_KEY = 'nexcv_auth_logout_at';

const activeAuthQueryClients = new Map<QueryClient, number>();
let crossTabLogoutListenerAttached = false;

export function purgeClientAuthState(
  queryClient: QueryClient,
  options?: { broadcast?: boolean },
): void {
  resetBuilderSyncForAuthChange();
  void queryClient.cancelQueries({ queryKey: AUTH_QUERY_KEY });
  void queryClient.cancelQueries({ queryKey: ['cvs'] });
  queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, null);
  queryClient.removeQueries({ queryKey: ['cvs'] });
  queryClient.removeQueries({ queryKey: ['account'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
  useCvBuilderStore.getState().resetToLocalDrafts();
  if (
    options?.broadcast !== false &&
    typeof window !== 'undefined' &&
    window.localStorage
  ) {
    try {
      window.localStorage.setItem(
        AUTH_LOGOUT_STORAGE_KEY,
        `${Date.now()}-${Math.random()}`,
      );
    } catch {
      // Ignore storage quota/security errors in restricted browsing modes
    }
  }
}

function handleCrossTabLogoutStorage(event: StorageEvent): void {
  if (event.key !== AUTH_LOGOUT_STORAGE_KEY || event.newValue === null) {
    return;
  }
  for (const client of activeAuthQueryClients.keys()) {
    purgeClientAuthState(client, { broadcast: false });
  }
}

function subscribeCrossTabLogout(queryClient: QueryClient): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => undefined;
  }
  activeAuthQueryClients.set(queryClient, (activeAuthQueryClients.get(queryClient) ?? 0) + 1);
  if (!crossTabLogoutListenerAttached) {
    window.addEventListener('storage', handleCrossTabLogoutStorage);
    crossTabLogoutListenerAttached = true;
  }
  return () => {
    const nextCount = (activeAuthQueryClients.get(queryClient) ?? 1) - 1;
    if (nextCount <= 0) {
      activeAuthQueryClients.delete(queryClient);
    } else {
      activeAuthQueryClients.set(queryClient, nextCount);
    }
    if (activeAuthQueryClients.size === 0 && crossTabLogoutListenerAttached) {
      window.removeEventListener('storage', handleCrossTabLogoutStorage);
      crossTabLogoutListenerAttached = false;
    }
  };
}

function clearUserScopedCaches(
  queryClient: QueryClient,
  targetMode: 'authenticated' | 'guest',
): void {
  resetBuilderSyncForAuthChange();
  queryClient.removeQueries({ queryKey: ['cvs'] });
  queryClient.removeQueries({ queryKey: ['account'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
  if (targetMode === 'authenticated') {
    useCvBuilderStore.getState().clearForAuthenticatedSession();
  } else {
    useCvBuilderStore.getState().resetToLocalDrafts();
  }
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
  const prevUserIdRef = useRef<string | null>(meQuery.isLoading ? null : (user?.id ?? null));

  useEffect(() => subscribeCrossTabLogout(queryClient), [queryClient]);

  // Clear cached server CVs when session expires, logs out in another tab, or switches user
  useEffect(() => {
    if (meQuery.isLoading) {
      return;
    }
    const currentId = user?.id ?? null;
    const prevId = prevUserIdRef.current;

    if (prevId !== null && prevId !== currentId) {
      clearUserScopedCaches(queryClient, currentId !== null ? 'authenticated' : 'guest');
    } else if (prevId === null && currentId !== null) {
      useCvBuilderStore.getState().purgeLocalDrafts();
    } else if (
      currentId === null &&
      useCvBuilderStore.getState().drafts.some((draft) => draft.isServerBacked)
    ) {
      clearUserScopedCaches(queryClient, 'guest');
    }

    prevUserIdRef.current = currentId;
  }, [meQuery.isLoading, user?.id, queryClient]);

  const loginMutation = useMutation<UserProfile, Error, LoginInput>({
    mutationFn: loginUser,
    onSuccess: (signedInUser) => {
      clearUserScopedCaches(queryClient, 'authenticated');
      queryClient.setQueryData(AUTH_QUERY_KEY, signedInUser);
    },
  });

  const registerMutation = useMutation<UserProfile, Error, RegisterInput>({
    mutationFn: registerUser,
    onSuccess: (registeredUser) => {
      clearUserScopedCaches(queryClient, 'authenticated');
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
    onSettled: () => {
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
