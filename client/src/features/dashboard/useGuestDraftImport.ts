import type { CvDocument, UserProfile } from '@nexcv/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AUTH_QUERY_KEY } from '../auth/useAuth';
import { createCvApi } from '../builder/api/cvApi';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { STORAGE_KEY } from '../builder/store/persistence';
import type { StudioCvDraft } from '../builder/store/types';
import {
  clearLocalGuestDrafts,
  readMeaningfulGuestDrafts,
  removeLocalDraftsByIds,
  toCreateCvInput,
} from './guestDraftStorage';

export interface GuestDraftImportProgress {
  current: number;
  total: number;
}

export interface GuestDraftImportError {
  failedCount: number;
  importedCount: number;
  message: string;
}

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

    let importedCount = 0;
    let failedCount = 0;
    let firstErrorMessage = '';

    try {
      for (let i = 0; i < targets.length; i += 1) {
        if (!isSameSession()) {
          break;
        }
        const draft = targets[i]!;
        if (mountedRef.current) {
          setProgress({ current: i + 1, total: targets.length });
        }

        try {
          const created = await createCvApi(toCreateCvInput(draft));

          if (!isSameSession()) {
            break;
          }

          importedCount += 1;
          const remaining = removeLocalDraftsByIds(new Set([draft.id]));
          useCvBuilderStore.getState().upsertServerDraft(created, false);

          if (activeUserId) {
            queryClient.setQueryData<CvDocument[]>(['cvs', activeUserId], (previous) => {
              const existing = previous ?? [];
              return [created, ...existing.filter((item) => item.id !== created.id)];
            });
          }

          if (mountedRef.current) {
            setPendingDrafts(remaining);
          }
        } catch (err: unknown) {
          if (!isSameSession()) {
            break;
          }
          failedCount += 1;
          if (!firstErrorMessage) {
            firstErrorMessage =
              err instanceof Error && err.message.trim().length > 0
                ? err.message
                : 'Unable to save browser draft.';
          }
        }
      }
    } finally {
      if (importRunIdRef.current === runId) {
        importingRef.current = false;
        if (mountedRef.current) {
          setIsImporting(false);
          setProgress(null);
        }
      }
    }

    if (!isSameSession()) {
      return;
    }

    if (mountedRef.current) {
      setPendingDrafts(readMeaningfulGuestDrafts());
    }

    if (importedCount > 0) {
      void queryClient.invalidateQueries({ queryKey: ['cvs'] });
    }

    if (failedCount === 0) {
      if (mountedRef.current) {
        setError(null);
      }
      toast.success(
        `Saved ${importedCount} ${importedCount === 1 ? 'draft' : 'drafts'} to your account.`,
      );
      return;
    }

    const importError: GuestDraftImportError = {
      failedCount,
      importedCount,
      message: firstErrorMessage || 'Unable to save browser draft.',
    };
    if (mountedRef.current) {
      setError(importError);
    }
    toast.error(
      importedCount > 0
        ? `Saved ${importedCount}, but ${failedCount} ${failedCount === 1 ? 'draft' : 'drafts'} could not be imported.`
        : `Failed to save ${failedCount} ${failedCount === 1 ? 'draft' : 'drafts'}: ${importError.message}`,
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
