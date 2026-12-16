import type { LoginInput, RegisterInput, UserProfile } from '@nexcv/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from './authApi';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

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
      queryClient.removeQueries({ queryKey: ['cvs'] });
      useCvBuilderStore.getState().resetToLocalDrafts();
    } else if (
      currentId === null &&
      useCvBuilderStore.getState().drafts.some((draft) => draft.isServerBacked)
    ) {
      queryClient.removeQueries({ queryKey: ['cvs'] });
      useCvBuilderStore.getState().resetToLocalDrafts();
    }

    prevUserIdRef.current = currentId;
  }, [meQuery.isLoading, user?.id, queryClient]);

  const loginMutation = useMutation<UserProfile, Error, LoginInput>({
    mutationFn: loginUser,
    onSuccess: (signedInUser) => {
      queryClient.removeQueries({ queryKey: ['cvs'] });
      useCvBuilderStore.getState().resetToLocalDrafts();
      queryClient.setQueryData(AUTH_QUERY_KEY, signedInUser);
    },
  });

  const registerMutation = useMutation<UserProfile, Error, RegisterInput>({
    mutationFn: registerUser,
    onSuccess: (registeredUser) => {
      queryClient.removeQueries({ queryKey: ['cvs'] });
      useCvBuilderStore.getState().resetToLocalDrafts();
      queryClient.setQueryData(AUTH_QUERY_KEY, registeredUser);
    },
  });

  const logoutMutation = useMutation<void, Error, void>({
    mutationFn: logoutUser,
    onSettled: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: ['cvs'] });
      useCvBuilderStore.getState().resetToLocalDrafts();
    },
  });

  return {
    user,
    isAuthenticated: Boolean(user),
    isLoading: meQuery.isLoading,
    loginMutation,
    registerMutation,
    logoutMutation,
  };
}
