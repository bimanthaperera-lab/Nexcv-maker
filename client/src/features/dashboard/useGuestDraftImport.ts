import type { UserProfile } from '@nexcv/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AUTH_QUERY_KEY } from '../auth/useAuth';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { STORAGE_KEY } from '../builder/store/persistence';
import type { StudioCvDraft } from '../builder/store/types';
import { clearLocalGuestDrafts, readMeaningfulGuestDrafts } from './guestDraftStorage';
import {
  importLocalGuestDrafts,
  type GuestDraftImportError,
  type GuestDraftImportProgress,
} from './importLocalGuestDrafts';

export type { GuestDraftImportError, GuestDraftImportProgress };

export interface UseGuestDraftImportResult {
  pendingDrafts: StudioCvDraft[];
  isImporting: boolean;
  progress: GuestDraftImportProgress | null;
  error: GuestDraftImportError | null;
  importDrafts: () => Promise<void>;
  discardDrafts: () => void;
}

export function useGuestDraftImport(
  isAuthenticated: boolean,
  userId: string | null,
): UseGuestDraftImportResult {
  const queryClient = useQueryClient();

  const [pendingDrafts, setPendingDrafts] = useState<StudioCvDraft[]>(() =>
    isAuthenticated ? readMeaningfulGuestDrafts() : [],
  );
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<GuestDraftImportProgress | null>(null);
  const [error, setError] = useState<GuestDraftImportError | null>(null);

  const importingRef = useRef(false);
  const importRunIdRef = useRef(0);
  const sessionGenRef = useRef(0);
  const prevSessionKeyRef = useRef(`${isAuthenticated}:${userId ?? ''}`);
  const authRef = useRef(isAuthenticated);
  const userIdRef = useRef(userId);
  const mountedRef = useRef(true);

  const sessionKey = `${isAuthenticated}:${userId ?? ''}`;
  if (prevSessionKeyRef.current !== sessionKey) {
    prevSessionKeyRef.current = sessionKey;
    sessionGenRef.current += 1;
  }
  authRef.current = isAuthenticated;
  userIdRef.current = userId;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      importingRef.current = false;
      importRunIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    importingRef.current = false;
    importRunIdRef.current += 1;
    setIsImporting(false);
    setProgress(null);
    setError(null);

    if (!isAuthenticated) {
      setPendingDrafts([]);
      return;
    }

    setPendingDrafts(readMeaningfulGuestDrafts());

    const handleStorage = (event: StorageEvent) => {
      if (importingRef.current) {
        return;
      }
      if (event.key === STORAGE_KEY || event.key === null) {
        setPendingDrafts(readMeaningfulGuestDrafts());
      }
    };

    const handleFocus = () => {
      if (importingRef.current) {
        return;
      }
      setPendingDrafts(readMeaningfulGuestDrafts());
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isAuthenticated, userId]);

  const importDrafts = useCallback(async (): Promise<void> => {
    if (importingRef.current || !authRef.current || !mountedRef.current) {
      return;
    }

    const activeUserId = userIdRef.current;
    const startSessionGen = sessionGenRef.current;
    const isSameSession = (): boolean => {
      if (!mountedRef.current) {
        return false;
      }
      if (!authRef.current || userIdRef.current !== activeUserId) {
        return false;
      }
      if (sessionGenRef.current !== startSessionGen) {
        return false;
      }
      const cachedAuth = queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY);
      if (cachedAuth !== undefined && (cachedAuth === null || cachedAuth.id !== activeUserId)) {
        return false;
      }
      return true;
    };

    if (!isSameSession()) {
      return;
    }

    const targets = readMeaningfulGuestDrafts();
    if (targets.length === 0) {
      if (mountedRef.current) {
        setPendingDrafts([]);
        setError(null);
      }
      return;
    }

    const runId = ++importRunIdRef.current;
    importingRef.current = true;
    if (mountedRef.current) {
      setIsImporting(true);
      setError(null);
      setProgress({ current: 1, total: targets.length });
    }

    let result;
    try {
      result = await importLocalGuestDrafts({
        queryClient,
        userId: activeUserId,
        syncStoreOnSuccess: true,
        shouldContinue: isSameSession,
        onProgress: (nextProgress) => {
          if (mountedRef.current) {
            setProgress(nextProgress);
          }
        },
        onDraftImported: (_created, remaining) => {
          if (mountedRef.current) {
            setPendingDrafts(remaining);
          }
        },
      });
    } finally {
      if (importRunIdRef.current === runId) {
        importingRef.current = false;
        if (mountedRef.current) {
          setIsImporting(false);
          setProgress(null);
        }
      }
    }

    if (result.aborted || !isSameSession()) {
      return;
    }

    if (mountedRef.current) {
      setPendingDrafts(result.remainingDrafts);
    }

    if (result.failedCount === 0) {
      if (mountedRef.current) {
        setError(null);
      }
      toast.success(
        `Saved ${result.importedCount} ${result.importedCount === 1 ? 'draft' : 'drafts'} to your account.`,
      );
      return;
    }

    const importError: GuestDraftImportError = {
      failedCount: result.failedCount,
      importedCount: result.importedCount,
      message: result.firstErrorMessage || 'Unable to save browser draft.',
    };
    if (mountedRef.current) {
      setError(importError);
    }
    toast.error(
      result.importedCount > 0
        ? `Saved ${result.importedCount}, but ${result.failedCount} ${result.failedCount === 1 ? 'draft' : 'drafts'} could not be imported.`
        : `Failed to save ${result.failedCount} ${result.failedCount === 1 ? 'draft' : 'drafts'}: ${importError.message}`,
    );
  }, [queryClient]);

  const discardDrafts = useCallback((): void => {
    if (importingRef.current || !authRef.current || !mountedRef.current) {
      return;
    }
    const cachedAuth = queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY);
    if (cachedAuth !== undefined && (cachedAuth === null || cachedAuth.id !== userIdRef.current)) {
      return;
    }
    clearLocalGuestDrafts();
    useCvBuilderStore.getState().purgeLocalDrafts();
    setPendingDrafts([]);
    setError(null);
    toast.success('Browser drafts discarded.');
  }, [queryClient]);

  return {
    pendingDrafts: isAuthenticated ? pendingDrafts : [],
    isImporting: isAuthenticated ? isImporting : false,
    progress: isAuthenticated ? progress : null,
    error: isAuthenticated ? error : null,
    importDrafts,
    discardDrafts,
  };
}
