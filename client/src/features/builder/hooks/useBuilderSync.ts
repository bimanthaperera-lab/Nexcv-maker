import type { UserProfile } from '@nexcv/shared';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { AUTH_QUERY_KEY, useAuth } from '../../auth/useAuth';
import { getCvApi, listCvsApi, updateCvApi } from '../api/cvApi';
import {
  getTemplateBundleApi,
  TEMPLATE_BUNDLE_STALE_TIME_MS,
  templateBundleQueryKey,
} from '../api/templateApi';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import {
  AUTOSAVE_DEBOUNCE_MS,
  type BuilderSyncCoordinator,
  createBuilderSyncCoordinator,
  type QueuedSave,
  resolveDraftOnReopen,
  syncSavedCvToQueryCache,
} from './builderSyncQueue';

interface BuilderSyncRuntime {
  queryClient: QueryClient | null;
  authUserId: string | null;
  mountedCount: number;
}

const syncRuntime: BuilderSyncRuntime = {
  queryClient: null,
  authUserId: null,
  mountedCount: 0,
};

let sharedCoordinator: BuilderSyncCoordinator | null = null;

function getRuntimeAuthUserId(): string | null {
  const cached = syncRuntime.queryClient?.getQueryData<UserProfile | null>(AUTH_QUERY_KEY);
  return cached !== undefined ? (cached?.id ?? null) : syncRuntime.authUserId;
}

function getSharedCoordinator(): BuilderSyncCoordinator {
  if (!sharedCoordinator) {
    sharedCoordinator = createBuilderSyncCoordinator({
      debounceMs: AUTOSAVE_DEBOUNCE_MS,
      updateCv: updateCvApi,
      getActiveUserId: getRuntimeAuthUserId,
      isBuilderMounted: () => syncRuntime.mountedCount > 0,
      getStoreSnapshot: () => ({ activeDraftId: useCvBuilderStore.getState().activeDraftId }),
      setSyncStatus: (status) => useCvBuilderStore.getState().setSyncStatus(status),
      onSaveSuccess: (updated, userId) => {
        if (!syncRuntime.queryClient) return;
        void syncSavedCvToQueryCache({
          queryClient: syncRuntime.queryClient,
          updated,
          userId,
          getActiveUserId: getRuntimeAuthUserId,
        });
      },
      onBackgroundError: (failed) => {
        const title = failed.payload.title.trim() || 'Untitled Resume';
        toast.error(`Failed to save changes for "${title}". Reopen or retry sync.`);
      },
    });
  }
  return sharedCoordinator;
}

export function resetBuilderSyncForAuthChange(): void {
  syncRuntime.authUserId = null;
  sharedCoordinator?.resetForAuthChange();
}

export async function waitForPendingBuilderSaves(userId: string | null): Promise<void> {
  if (!userId || !sharedCoordinator) return;
  sharedCoordinator.flushPendingSave(userId);
  await sharedCoordinator.waitForAllPending(userId);
}

export function getPendingOrFailedBuilderDraftIds(userId: string | null): Set<string> {
  if (!userId || !sharedCoordinator) return new Set();
  return sharedCoordinator.getPendingOrFailedDraftIds(userId);
}

function restoreFailedSaveToStore(failed: QueuedSave): void {
  const state = useCvBuilderStore.getState();
  const existing = state.drafts.find((d) => d.id === failed.id);
  const now = new Date().toISOString();
  state.upsertServerDraft(
    {
      id: failed.id,
      userId: failed.userId,
      title: failed.payload.title,
      templateSlug: failed.payload.templateSlug,
      design: failed.payload.design,
      content: failed.payload.content,
      isPublic: false,
      shareSlug: null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: existing?.updatedAt ?? now,
    },
    true,
  );
  state.setSyncStatus('error');
}

export function useBuilderSync(routeDraftId?: string): { retrySave: () => void } {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const selectDraft = useCvBuilderStore((state) => state.selectDraft);
  const hydrateServerDrafts = useCvBuilderStore((state) => state.hydrateServerDrafts);
  const upsertServerDraft = useCvBuilderStore((state) => state.upsertServerDraft);
  const setSyncStatus = useCvBuilderStore((state) => state.setSyncStatus);
  const setActiveTemplateBundle = useCvBuilderStore((state) => state.setActiveTemplateBundle);
  const editRevision = useCvBuilderStore((state) => state.editRevision);

  const authUserId = user?.id ?? null;
  const coordinator = getSharedCoordinator();

  // Keep shared runtime bindings fresh without clearing queryClient on unmount
  syncRuntime.queryClient = queryClient;
  syncRuntime.authUserId = authUserId;

  // Track last revision already scheduled/synced so switching draft.id never schedules a phantom save
  const lastHandledRevisionRef = useRef<number>(editRevision);

  // StrictMode-safe mounted counter and unmount flush
  useEffect(() => {
    syncRuntime.mountedCount += 1;
    return () => {
      syncRuntime.mountedCount = Math.max(0, syncRuntime.mountedCount - 1);
      coordinator.flushPendingSave();
    };
  }, [coordinator]);

  // Synchronize active user with shared coordinator (handles cross-account switch while unmounted)
  const prevAuthUserIdRef = useRef<string | null>(authUserId);
  useEffect(() => {
    if (authLoading) return;
    coordinator.syncActiveUser(authUserId);
    if (prevAuthUserIdRef.current !== authUserId) {
      lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
      prevAuthUserIdRef.current = authUserId;
    }
  }, [authLoading, authUserId, coordinator]);

  // Load route CV or resolve latest server CV when opening /builder while authenticated
  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated || !authUserId) {
      coordinator.syncActiveUser(null);
      setSyncStatus('local');
      const localDrafts = useCvBuilderStore.getState().drafts.filter((d) => !d.isServerBacked);
      if (routeDraftId) {
        if (localDrafts.some((d) => d.id === routeDraftId)) {
          selectDraft(routeDraftId);
        } else if (localDrafts.length > 0) {
          const fallbackId = localDrafts[0]!.id;
          selectDraft(fallbackId);
          navigate(`/builder/${fallbackId}`, { replace: true });
        } else {
          const newId = useCvBuilderStore.getState().createDraft('Untitled Resume');
          navigate(`/builder/${newId}`, { replace: true });
        }
      } else if (localDrafts.length === 0) {
        const newId = useCvBuilderStore.getState().createDraft('Untitled Resume');
        navigate(`/builder/${newId}`, { replace: true });
      }
      return;
    }

    const effectUserId = authUserId;
    coordinator.syncActiveUser(effectUserId);
    let cancelled = false;

    if (!routeDraftId) {
      const current = useCvBuilderStore.getState().getActiveDraft();
      if (current.isServerBacked) {
        navigate(`/builder/${current.id}`, { replace: true });
        return;
      }
      void (async () => {
        try {
          const serverCvs = await listCvsApi();
          if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
          if (serverCvs.length > 0) {
            coordinator.clearPendingTimer();
            hydrateServerDrafts(serverCvs);
            lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
            navigate(`/builder/${serverCvs[0]!.id}`, { replace: true });
          } else {
            navigate('/dashboard', { replace: true });
          }
        } catch {
          if (!cancelled && getRuntimeAuthUserId() === effectUserId) {
            navigate('/dashboard', { replace: true });
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    const cleanup = () => {
      cancelled = true;
      if (getRuntimeAuthUserId() === effectUserId) {
        coordinator.flushPendingSave(effectUserId);
      } else {
        coordinator.resetForAuthChange();
      }
    };

    const immediateFailed = coordinator.getFailedSave(routeDraftId, effectUserId);
    if (immediateFailed) {
      restoreFailedSaveToStore(immediateFailed);
      lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
      return cleanup;
    }

    if (useCvBuilderStore.getState().drafts.some((d) => d.id === routeDraftId)) {
      selectDraft(routeDraftId);
      if (coordinator.hasPendingOrFailedWork(routeDraftId)) setSyncStatus('saving');
    }

    const revBeforeFetch = useCvBuilderStore.getState().editRevision;
    lastHandledRevisionRef.current = revBeforeFetch;

    void (async () => {
      try {
        const resolution = await resolveDraftOnReopen({
          coordinator,
          draftId: routeDraftId,
          expectedUserId: effectUserId,
          getCv: getCvApi,
          isStillValid: () => !cancelled && getRuntimeAuthUserId() === effectUserId,
        });
        if (resolution.kind === 'cancelled') return;
        if (resolution.kind === 'restore-failed') {
          restoreFailedSaveToStore(resolution.failed);
          lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
          return;
        }

        const currentStore = useCvBuilderStore.getState();
        const userEditedDuringFetch =
          currentStore.activeDraftId === routeDraftId &&
          currentStore.editRevision !== revBeforeFetch;

        if (userEditedDuringFetch || coordinator.hasPendingOrFailedWork(routeDraftId)) {
          const failedDuringFetch = coordinator.getFailedSave(routeDraftId, effectUserId);
          if (failedDuringFetch && currentStore.activeDraftId === routeDraftId) {
            restoreFailedSaveToStore(failedDuringFetch);
            lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
          }
          return;
        }

        coordinator.flushPendingForOtherDraft(routeDraftId);
        upsertServerDraft(resolution.doc, true);
        lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
      } catch {
        if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
        toast.error('Resume not found or inaccessible.');
        navigate('/dashboard', { replace: true });
      }
    })();

    return cleanup;
  }, [
    routeDraftId, isAuthenticated, authUserId, authLoading,
    selectDraft, hydrateServerDrafts, upsertServerDraft, setSyncStatus, navigate, coordinator,
  ]);

  // Auto-load & keep active MongoDB template bundle fresh via TanStack Query
  const templateBundleQuery = useQuery({
    queryKey: templateBundleQueryKey(draft.templateSlug ?? ''),
    queryFn: () => getTemplateBundleApi(draft.templateSlug!),
    enabled: Boolean(draft.templateSlug),
    staleTime: TEMPLATE_BUNDLE_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });

  useEffect(() => {
    if (!draft.templateSlug || templateBundleQuery.isError) {
      if (useCvBuilderStore.getState().activeTemplateBundle !== null) setActiveTemplateBundle(null);
      return;
    }
    const data = templateBundleQuery.data;
    if (!data || data.slug !== draft.templateSlug) return;
    const current = useCvBuilderStore.getState().activeTemplateBundle;
    if (
      !current ||
      current.slug !== data.slug ||
      current.name !== data.name ||
      current.html !== data.html ||
      current.css !== data.css ||
      current.version !== data.version
    ) {
      setActiveTemplateBundle({
        slug: data.slug,
        name: data.name,
        html: data.html,
        css: data.css,
        version: data.version,
      });
    }
  }, [draft.templateSlug, templateBundleQuery.data, templateBundleQuery.isError, setActiveTemplateBundle]);

  // Refresh clean authenticated draft on window focus (cross-tab sync)
  useEffect(() => {
    if (authLoading || !isAuthenticated || !authUserId || !routeDraftId) return;
    let cancelled = false;
    const handleFocus = () => {
      if (cancelled || coordinator.hasPendingOrFailedWork(routeDraftId)) return;
      const revBefore = useCvBuilderStore.getState().editRevision;
      void (async () => {
        try {
          const doc = await getCvApi(routeDraftId);
          const store = useCvBuilderStore.getState();
          if (
            cancelled ||
            getRuntimeAuthUserId() !== authUserId ||
            coordinator.hasPendingOrFailedWork(routeDraftId) ||
            store.activeDraftId !== routeDraftId ||
            store.editRevision !== revBefore
          ) {
            return;
          }
          upsertServerDraft(doc, true);
          lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
        } catch {
          // Transient background focus refresh errors are non-fatal
        }
      })();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocus);
    };
  }, [authLoading, isAuthenticated, authUserId, routeDraftId, coordinator, upsertServerDraft]);

  // Debounced, per-draft serialized autosave to MongoDB for authenticated server-backed drafts
  useEffect(() => {
    if (!isAuthenticated || !authUserId) {
      coordinator.clearPendingTimer();
      setSyncStatus('local');
      return;
    }
    if (!draft.isServerBacked) {
      if (!useCvBuilderStore.getState().getActiveDraft().isServerBacked) {
        coordinator.clearPendingTimer();
        setSyncStatus('local');
      }
      return;
    }
    if (editRevision <= lastHandledRevisionRef.current) return;

    lastHandledRevisionRef.current = editRevision;
    coordinator.scheduleSave({
      id: draft.id,
      userId: authUserId,
      revision: editRevision,
      payload: {
        title: draft.title.trim() || 'Untitled Resume',
        templateSlug: draft.templateSlug,
        design: draft.design,
        content: draft.content,
      },
    });
  }, [
    isAuthenticated, authUserId, draft.id, draft.isServerBacked,
    draft.title, draft.templateSlug, draft.design, draft.content,
    editRevision, setSyncStatus, coordinator,
  ]);

  const retrySave = useCallback(() => {
    coordinator.retryFailedSaves(useCvBuilderStore.getState().activeDraftId);
  }, [coordinator]);

  return { retrySave };
}
