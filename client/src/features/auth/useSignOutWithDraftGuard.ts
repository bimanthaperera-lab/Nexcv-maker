import type { UserProfile } from '@nexcv/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { setSignOutInProgress } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import type { StudioCvDraft } from '../builder/store/types';
import {
  clearLocalGuestDrafts,
  readMeaningfulGuestDrafts,
} from '../dashboard/guestDraftStorage';
import {
  importLocalGuestDrafts,
  type GuestDraftImportError,
  type GuestDraftImportProgress,
} from '../dashboard/importLocalGuestDrafts';
import { AUTH_QUERY_KEY, useAuth } from './useAuth';

export type SignOutGuardPhase = 'idle' | 'saving' | 'signing-out';
export type SignOutGuardAction = 'save' | 'discard' | null;

export interface UseSignOutWithDraftGuardResult {
  isOpen: boolean;
  drafts: StudioCvDraft[];
  phase: SignOutGuardPhase;
  activeAction: SignOutGuardAction;
  isBusy: boolean;
  isDirectSigningOut: boolean;
  progress: GuestDraftImportProgress | null;
  error: GuestDraftImportError | null;
  requestSignOut: () => Promise<boolean>;
  handleSaveAndSignOut: () => Promise<void>;
  handleDiscardAndSignOut: () => Promise<void>;
  handleCancel: () => void;
}

const LOGOUT_FALLBACK_ERROR_MESSAGE =
  'Signed out locally, but the server request failed.';
const DEFAULT_SAVE_ERROR_MESSAGE = 'Unable to save browser draft.';

export function useSignOutWithDraftGuard(): UseSignOutWithDraftGuardResult {
  const { user, logoutMutation } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [drafts, setDrafts] = useState<StudioCvDraft[]>([]);
  const [phase, setPhase] = useState<SignOutGuardPhase>('idle');
  const [activeAction, setActiveAction] = useState<SignOutGuardAction>(null);
  const [isDirectSigningOut, setIsDirectSigningOut] = useState(false);
  const [progress, setProgress] = useState<GuestDraftImportProgress | null>(null);
  const [error, setError] = useState<GuestDraftImportError | null>(null);

  const busyRef = useRef(false);
  const isOpenRef = useRef(false);
  const mountedRef = useRef(true);
  const userIdRef = useRef<string | null>(user?.id ?? null);
  userIdRef.current = user?.id ?? null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      busyRef.current = false;
      isOpenRef.current = false;
    };
  }, []);

  const executeLogout = useCallback(
    async (successMessage: string, onFinally?: () => void): Promise<void> => {
      setSignOutInProgress(true);
      try {
        await logoutMutation.mutateAsync();
        toast.success(successMessage);
      } catch {
        toast.error(LOGOUT_FALLBACK_ERROR_MESSAGE);
      } finally {
        onFinally?.();
        useCvBuilderStore.getState().resetToLocalDrafts();
        busyRef.current = false;
        isOpenRef.current = false;
        if (mountedRef.current) {
          setIsOpen(false);
          setDrafts([]);
          setPhase('idle');
          setActiveAction(null);
          setProgress(null);
          setError(null);
          setIsDirectSigningOut(false);
        }
        navigate('/');
        setSignOutInProgress(false);
      }
    },
    [logoutMutation, navigate],
  );

  const requestSignOut = useCallback(async (): Promise<boolean> => {
    if (busyRef.current) {
      return false;
    }

    const meaningful = readMeaningfulGuestDrafts();
    if (meaningful.length === 0) {
      busyRef.current = true;
      if (mountedRef.current) {
        setIsDirectSigningOut(true);
      }
      await executeLogout('Signed out.');
      return false;
    }

    isOpenRef.current = true;
    if (mountedRef.current) {
      setDrafts(meaningful);
      setError(null);
      setProgress(null);
      setPhase('idle');
      setActiveAction(null);
      setIsOpen(true);
    }
    return true;
  }, [executeLogout]);

  const handleSaveAndSignOut = useCallback(async (): Promise<void> => {
    if (busyRef.current || !isOpenRef.current) {
      return;
    }

    const startUserId = userIdRef.current;
    if (!startUserId) {
      return;
    }

    busyRef.current = true;
    if (mountedRef.current) {
      setPhase('saving');
      setActiveAction('save');
      setError(null);
    }

    const shouldContinue = (): boolean => {
      if (!mountedRef.current) {
        return false;
      }
      const cachedAuth = queryClient.getQueryData<UserProfile | null>(AUTH_QUERY_KEY);
      return cachedAuth?.id === startUserId;
    };

    let result;
    try {
      result = await importLocalGuestDrafts({
        queryClient,
        userId: startUserId,
        syncStoreOnSuccess: false,
        shouldContinue,
        onProgress: (nextProgress) => {
          if (mountedRef.current) {
            setProgress(nextProgress);
          }
        },
        onDraftImported: (_created, remainingDrafts) => {
          if (mountedRef.current) {
            setDrafts(remainingDrafts);
          }
        },
      });
    } catch (err: unknown) {
      busyRef.current = false;
      const fallbackMessage =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : DEFAULT_SAVE_ERROR_MESSAGE;
      const remaining = readMeaningfulGuestDrafts();
      if (mountedRef.current) {
        setDrafts(remaining);
        setError({
          failedCount: Math.max(remaining.length, 1),
          importedCount: 0,
          message: fallbackMessage,
        });
        setPhase('idle');
        setActiveAction(null);
        setProgress(null);
      }
      toast.error(fallbackMessage);
      return;
    }

    if (result.aborted) {
      busyRef.current = false;
      if (mountedRef.current) {
        setPhase('idle');
        setActiveAction(null);
        setProgress(null);
      }
      return;
    }

    if (result.failedCount > 0 || result.remainingDrafts.length > 0) {
      if (result.remainingDrafts.length > 0) {
        const storeState = useCvBuilderStore.getState();
        if (
          storeState.drafts.length > 0 &&
          storeState.drafts.every((draft) => !draft.isServerBacked)
        ) {
          storeState.hydrateLocalDrafts(result.remainingDrafts);
        }
      }

      const message = result.firstErrorMessage || DEFAULT_SAVE_ERROR_MESSAGE;
      const failedCount =
        result.failedCount > 0 ? result.failedCount : result.remainingDrafts.length;
      const importError: GuestDraftImportError = {
        failedCount,
        importedCount: result.importedCount,
        message,
      };

      busyRef.current = false;
      if (mountedRef.current) {
        setDrafts(result.remainingDrafts);
        setError(importError);
        setPhase('idle');
        setActiveAction(null);
        setProgress(null);
      }
      toast.error(
        result.importedCount > 0
          ? `Saved ${result.importedCount}, but ${failedCount} ${failedCount === 1 ? 'draft' : 'drafts'} could not be saved.`
          : `Failed to save ${failedCount} ${failedCount === 1 ? 'draft' : 'drafts'}: ${message}`,
      );
      return;
    }

    if (mountedRef.current) {
      setPhase('signing-out');
      setProgress(null);
    }
    const successMessage =
      result.importedCount > 0
        ? `Saved ${result.importedCount} ${result.importedCount === 1 ? 'draft' : 'drafts'} and signed out.`
        : 'Signed out.';
    await executeLogout(successMessage);
  }, [executeLogout, queryClient]);

  const handleDiscardAndSignOut = useCallback(async (): Promise<void> => {
    if (busyRef.current || !isOpenRef.current) {
      return;
    }
    busyRef.current = true;
    if (mountedRef.current) {
      setPhase('signing-out');
      setActiveAction('discard');
      setError(null);
      setProgress(null);
    }

    // Wipe PII from localStorage synchronously before awaiting logout
    clearLocalGuestDrafts();

    await executeLogout('Signed out.', () => {
      useCvBuilderStore.getState().purgeLocalDrafts();
    });
  }, [executeLogout]);

  const handleCancel = useCallback((): void => {
    if (busyRef.current) {
      return;
    }
    isOpenRef.current = false;
    setIsOpen(false);
    setError(null);
    setProgress(null);
    setPhase('idle');
    setActiveAction(null);
  }, []);

  const isBusy = phase !== 'idle' || isDirectSigningOut;

  return {
    isOpen,
    drafts,
    phase,
    activeAction,
    isBusy,
    isDirectSigningOut,
    progress,
    error,
    requestSignOut,
    handleSaveAndSignOut,
    handleDiscardAndSignOut,
    handleCancel,
  };
}
