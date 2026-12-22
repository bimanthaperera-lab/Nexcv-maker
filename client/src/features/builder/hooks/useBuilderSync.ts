import type { CvDocument, UserProfile } from '@nexcv/shared';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../../lib/apiClient';
import { AUTH_QUERY_KEY, purgeClientAuthState, useAuth } from '../../auth/useAuth';
import { readMeaningfulGuestDraftSnapshot } from '../../dashboard/guestDraftStorage';
import { getCvApi, listCvsApi, updateCvApi } from '../api/cvApi';
import { getTemplateBundleApi, TEMPLATE_BUNDLE_STALE_TIME_MS, templateBundleQueryKey } from '../api/templateApi';
import { hydratePersistedState, STORAGE_KEY, useCvBuilderStore } from '../store/cvBuilderStore';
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
  signOutInProgress: boolean;
}

const syncRuntime: BuilderSyncRuntime = { queryClient: null, authUserId: null, mountedCount: 0, signOutInProgress: false };
let sharedCoordinator: BuilderSyncCoordinator | null = null;

function getRuntimeAuthUserId(): string | null {
  const cached = syncRuntime.queryClient?.getQueryData<UserProfile | null>(AUTH_QUERY_KEY);
  return cached !== undefined ? (cached?.id ?? null) : syncRuntime.authUserId;
}

function syncCvCache(updated: CvDocument, userId: string): void {
  if (!syncRuntime.queryClient) return;
  void syncSavedCvToQueryCache({ queryClient: syncRuntime.queryClient, updated, userId, getActiveUserId: getRuntimeAuthUserId });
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
      onSaveSuccess: syncCvCache,
      onBackgroundError: (failed) => {
        toast.error(`Failed to save changes for "${failed.payload.title.trim() || 'Untitled Resume'}". Reopen or retry sync.`);
      },
    });
  }
  return sharedCoordinator;
}

export function resetBuilderSyncForAuthChange(): void {
  syncRuntime.authUserId = null;
  if (syncRuntime.mountedCount === 0) syncRuntime.signOutInProgress = false;
  sharedCoordinator?.resetForAuthChange();
}

export function setSignOutInProgress(active: boolean): void {
  if (active) syncRuntime.signOutInProgress = true;
  else if (syncRuntime.mountedCount === 0) syncRuntime.signOutInProgress = false;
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

export function discardDeletedBuilderDraft(draftId: string): void {
  sharedCoordinator?.discardDraft(draftId);
}

function restoreFailedSaveToStore(failed: QueuedSave): void {
  const state = useCvBuilderStore.getState();
  const existing = state.drafts.find((d) => d.id === failed.id);
  const now = new Date().toISOString();
  state.upsertServerDraft(
    {
      id: failed.id, userId: failed.userId, ...failed.payload,
      isPublic: false, shareSlug: null,
      createdAt: existing?.createdAt ?? now, updatedAt: existing?.updatedAt ?? now,
    },
    true,
  );
  state.setSyncStatus('error');
}

function reconcileGuestStore(): ReturnType<typeof useCvBuilderStore.getState> {
  const store = useCvBuilderStore.getState();
  if (store.drafts.some((d) => d.isServerBacked)) {
    store.resetToLocalDrafts();
  } else if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const { drafts } = hydratePersistedState(raw);
        const diverged = (drafts.length === 0) !== (store.drafts.length === 0) || drafts.some((p) => store.drafts.some((d) => d.id === p.id && d.updatedAt !== p.updatedAt));
        if (diverged) store.resetToLocalDrafts();
      }
    } catch { /* ignore restricted storage access */ }
  }
  return useCvBuilderStore.getState();
}

function resolveGuestBuilderRoute(
  routeDraftId: string | undefined,
  selectDraft: (id: string) => void,
  navigate: ReturnType<typeof useNavigate>,
): void {
  if (syncRuntime.signOutInProgress) return;
  const reconciledStore = reconcileGuestStore();
  const localDrafts = reconciledStore.drafts.filter((d) => !d.isServerBacked);
  if (routeDraftId) {
    if (localDrafts.some((d) => d.id === routeDraftId)) return selectDraft(routeDraftId);
    const targetId = localDrafts[0]?.id ?? reconciledStore.createDraft('Untitled Resume');
    if (localDrafts.length > 0) selectDraft(targetId);
    navigate(`/builder/${targetId}`, { replace: true });
    return;
  }
  if (localDrafts.length === 0) {
    navigate(`/builder/${reconciledStore.createDraft('Untitled Resume')}`, { replace: true });
  }
}

export function useBuilderSync(routeDraftId?: string): {
  retrySave: () => void;
  isResolving: boolean;
} {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const draft = useCvBuilderStore((s) => s.getActiveDraft());
  const hasServerDraftForRoute = useCvBuilderStore((s) =>
    Boolean(routeDraftId && s.drafts.some((d) => d.id === routeDraftId && d.isServerBacked)),
  );
  const hasLocalDraftInStore = useCvBuilderStore((s) =>
    s.drafts.some((d) => d.id === s.activeDraftId && !d.isServerBacked),
  );
  const selectDraft = useCvBuilderStore((s) => s.selectDraft);
  const hydrateServerDrafts = useCvBuilderStore((s) => s.hydrateServerDrafts);
  const hydrateLocalDrafts = useCvBuilderStore((s) => s.hydrateLocalDrafts);
  const upsertServerDraft = useCvBuilderStore((s) => s.upsertServerDraft);
  const setSyncStatus = useCvBuilderStore((s) => s.setSyncStatus);
  const setActiveTemplateBundle = useCvBuilderStore((s) => s.setActiveTemplateBundle);
  const editRevision = useCvBuilderStore((s) => s.editRevision);
  const [localRootReadyUserId, setLocalRootReadyUserId] = useState<string | null>(null);

  const authUserId = user?.id ?? null;
  const coordinator = getSharedCoordinator();

  syncRuntime.queryClient = queryClient;
  syncRuntime.authUserId = authUserId;

  const lastHandledRevisionRef = useRef<number>(editRevision);
  const prevAuthUserIdRef = useRef<string | null>(authUserId);

  useEffect(() => {
    syncRuntime.mountedCount += 1;
    return () => {
      syncRuntime.mountedCount = Math.max(0, syncRuntime.mountedCount - 1);
      if (syncRuntime.mountedCount === 0) syncRuntime.signOutInProgress = false;
      coordinator.flushPendingSave();
    };
  }, [coordinator]);

  useEffect(() => {
    if (authLoading) return;
    coordinator.syncActiveUser(authUserId);
    if (prevAuthUserIdRef.current !== authUserId) {
      lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
      prevAuthUserIdRef.current = authUserId;
    }
  }, [authLoading, authUserId, coordinator]);

  // Resolve guest draft, authenticated /builder gate, or authenticated /builder/:id route
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !authUserId) {
      setLocalRootReadyUserId(null);
      coordinator.syncActiveUser(null);
      setSyncStatus('local');
      resolveGuestBuilderRoute(routeDraftId, selectDraft, navigate);
      return;
    }

    const effectUserId = authUserId;
    coordinator.syncActiveUser(effectUserId);
    let cancelled = false;

    if (!routeDraftId) {
      const snapshot = readMeaningfulGuestDraftSnapshot();
      if (snapshot.drafts.length > 0) {
        coordinator.clearPendingTimer();
        hydrateLocalDrafts(snapshot.drafts, snapshot.activeDraftId);
        lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
        setLocalRootReadyUserId(effectUserId);
        return;
      }

      setLocalRootReadyUserId(null);
      void (async () => {
        try {
          await waitForPendingBuilderSaves(effectUserId);
          if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
          const serverCvs = await listCvsApi();
          if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
          if (serverCvs.length > 0) {
            const activeId = useCvBuilderStore.getState().activeDraftId;
            const targetId = serverCvs.find((c) => c.id === activeId)?.id ?? serverCvs[0]!.id;
            coordinator.clearPendingTimer();
            hydrateServerDrafts(serverCvs);
            lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
            navigate(`/builder/${targetId}`, { replace: true });
          } else {
            hydrateServerDrafts([]);
            toast('Create a new resume first to open the CV builder.', { id: 'builder-no-resume' });
            navigate('/dashboard', { replace: true });
          }
        } catch {
          if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
          toast.error('Unable to load your resumes. Please try again.', { id: 'builder-no-resume' });
          navigate('/dashboard', { replace: true });
        }
      })();
      return () => { cancelled = true; };
    }

    setLocalRootReadyUserId(null);

    const cleanup = () => {
      cancelled = true;
      if (getRuntimeAuthUserId() === effectUserId) coordinator.flushPendingSave(effectUserId);
      else coordinator.resetForAuthChange();
    };

    const immediateFailed = coordinator.getFailedSave(routeDraftId, effectUserId);
    if (immediateFailed) {
      restoreFailedSaveToStore(immediateFailed);
      lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
      return cleanup;
    }

    // Route leak guard: never select a non-server-backed guest draft while authenticated
    if (useCvBuilderStore.getState().drafts.some((d) => d.id === routeDraftId && d.isServerBacked)) {
      selectDraft(routeDraftId);
      if (coordinator.hasPendingOrFailedWork(routeDraftId)) setSyncStatus('saving');
    }

    const revBeforeFetch = useCvBuilderStore.getState().editRevision;
    lastHandledRevisionRef.current = revBeforeFetch;

    void (async () => {
      try {
        const res = await resolveDraftOnReopen({
          coordinator, draftId: routeDraftId, expectedUserId: effectUserId,
          getCv: getCvApi, isStillValid: () => !cancelled && getRuntimeAuthUserId() === effectUserId,
        });
        if (res.kind === 'cancelled') return;
        if (res.kind === 'restore-failed') {
          restoreFailedSaveToStore(res.failed);
          lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
          return;
        }
        const cur = useCvBuilderStore.getState();
        const edited = cur.activeDraftId === routeDraftId && cur.editRevision !== revBeforeFetch;
        if (edited || coordinator.hasPendingOrFailedWork(routeDraftId)) {
          const failed = coordinator.getFailedSave(routeDraftId, effectUserId);
          if (failed && cur.activeDraftId === routeDraftId) {
            restoreFailedSaveToStore(failed);
            lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
          }
          return;
        }
        coordinator.flushPendingForOtherDraft(routeDraftId);
        upsertServerDraft(res.doc, true);
        lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
      } catch (err: unknown) {
        if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
        if (err instanceof ApiClientError && err.status === 404) {
          coordinator.discardDraft(routeDraftId);
          useCvBuilderStore.getState().removeServerDraft(routeDraftId);
          queryClient.setQueriesData<CvDocument[]>({ queryKey: ['cvs', effectUserId] }, (cur) =>
            Array.isArray(cur) ? cur.filter((doc) => doc.id !== routeDraftId) : cur,
          );
        }
        toast.error('Resume not found or inaccessible.', { id: 'builder-missing-resume' });
        navigate('/dashboard', { replace: true });
      }
    })();

    return cleanup;
  }, [
    routeDraftId, isAuthenticated, authUserId, authLoading, queryClient,
    selectDraft, hydrateServerDrafts, hydrateLocalDrafts, upsertServerDraft, setSyncStatus, navigate, coordinator,
  ]);

  const hasReadyLocalRootDraft =
    !routeDraftId && Boolean(authUserId) && localRootReadyUserId === authUserId && hasLocalDraftInStore;
  const hasReadyRouteDraft =
    hasServerDraftForRoute || Boolean(routeDraftId && authUserId && coordinator.getFailedSave(routeDraftId, authUserId));
  const isResolving =
    authLoading ||
    (Boolean(isAuthenticated && authUserId) && (routeDraftId ? !hasReadyRouteDraft : !hasReadyLocalRootDraft));

  const templateBundleQuery = useQuery({
    queryKey: templateBundleQueryKey(draft.templateSlug ?? ''),
    queryFn: () => getTemplateBundleApi(draft.templateSlug!),
    enabled: !isResolving && Boolean(draft.templateSlug),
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
    const cur = useCvBuilderStore.getState().activeTemplateBundle;
    if (!cur || cur.slug !== data.slug || cur.name !== data.name || cur.html !== data.html || cur.css !== data.css || cur.version !== data.version) {
      setActiveTemplateBundle({ slug: data.slug, name: data.name, html: data.html, css: data.css, version: data.version });
    }
  }, [draft.templateSlug, templateBundleQuery.data, templateBundleQuery.isError, setActiveTemplateBundle]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !authUserId || !routeDraftId) return;
    let cancelled = false;
    const handleFocus = () => {
      if (cancelled || coordinator.hasPendingOrFailedWork(routeDraftId)) return;
      const revBefore = useCvBuilderStore.getState().editRevision;
      void getCvApi(routeDraftId)
        .then((doc) => {
          const s = useCvBuilderStore.getState();
          if (cancelled || getRuntimeAuthUserId() !== authUserId || coordinator.hasPendingOrFailedWork(routeDraftId) || s.activeDraftId !== routeDraftId || s.editRevision !== revBefore) return;
          upsertServerDraft(doc, true);
          lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
        })
        .catch((err: unknown) => {
          if (!cancelled && getRuntimeAuthUserId() === authUserId && err instanceof ApiClientError && err.status === 401) {
            purgeClientAuthState(queryClient, { broadcast: false });
          }
        });
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocus);
    };
  }, [authLoading, isAuthenticated, authUserId, routeDraftId, coordinator, upsertServerDraft, queryClient]);

  useEffect(() => {
    if (authLoading) return;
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
      id: draft.id, userId: authUserId, revision: editRevision,
      payload: {
        title: draft.title.trim() || 'Untitled Resume',
        templateSlug: draft.templateSlug,
        design: draft.design,
        content: draft.content,
      },
    });
  }, [
    authLoading, isAuthenticated, authUserId, draft.id, draft.isServerBacked,
    draft.title, draft.templateSlug, draft.design, draft.content, editRevision, setSyncStatus, coordinator,
  ]);

  const retrySave = useCallback(() => coordinator.retryFailedSaves(useCvBuilderStore.getState().activeDraftId), [coordinator]);

  return { retrySave, isResolving };
}
