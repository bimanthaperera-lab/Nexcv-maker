import { createDefaultCvDesign, type CvDocument, type TemplateBundle, type UserProfile } from '@nexcv/shared';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../../lib/apiClient';
import { AUTH_QUERY_KEY, purgeClientAuthState, useAuth } from '../../auth/useAuth';
import { readMeaningfulGuestDraftSnapshot } from '../../dashboard/guestDraftStorage';
import { createCvApi, getCvApi, listCvsApi, updateCvApi } from '../api/cvApi';
import { getTemplateBundleApi, TEMPLATE_BUNDLE_STALE_TIME_MS, templateBundleQueryKey } from '../api/templateApi';
import { hydratePersistedState, STORAGE_KEY, useCvBuilderStore } from '../store/cvBuilderStore';
import {
  AUTOSAVE_DEBOUNCE_MS, type BuilderSyncCoordinator, createBuilderSyncCoordinator,
  type QueuedSave, resolveDraftOnReopen, syncSavedCvToQueryCache,
} from './builderSyncQueue';

interface BuilderSyncRuntime {
  queryClient: QueryClient | null; authUserId: string | null; mountedCount: number; signOutInProgress: boolean;
}

const TEMPLATE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const syncRuntime: BuilderSyncRuntime = { queryClient: null, authUserId: null, mountedCount: 0, signOutInProgress: false };
let sharedCoordinator: BuilderSyncCoordinator | null = null;
let pendingTemplateCreate: { key: string; promise: Promise<CvDocument> } | null = null;
let templateHandoffGeneration = 0;

function parseValidTemplateParam(raw: string | null): string | null {
  if (!raw) return null;
  const n = raw.trim().toLowerCase();
  return n.length > 0 && n.length <= 100 && TEMPLATE_SLUG_RE.test(n) ? n : null;
}
function buildUrlWithoutTemplate(pathname: string, search: string, hash: string): string {
  const params = new URLSearchParams(search);
  params.delete('template');
  const nextSearch = params.toString();
  return `${pathname}${nextSearch ? `?${nextSearch}` : ''}${hash}`;
}
function fetchTemplateBundle(queryClient: QueryClient, slug: string): Promise<TemplateBundle> {
  return queryClient.fetchQuery({ queryKey: templateBundleQueryKey(slug), queryFn: () => getTemplateBundleApi(slug), staleTime: TEMPLATE_BUNDLE_STALE_TIME_MS });
}
function toActiveTemplateBundle(b: TemplateBundle) { return { slug: b.slug, name: b.name, html: b.html, css: b.css, version: b.version }; }

function createCvFromTemplateDeduped(userId: string, bundle: TemplateBundle): Promise<CvDocument> {
  const key = `${userId}:${bundle.slug}`;
  if (pendingTemplateCreate?.key === key) return pendingTemplateCreate.promise;
  const promise = createCvApi({
    title: `${bundle.name} Resume`.slice(0, 160), templateSlug: bundle.slug,
    design: { ...createDefaultCvDesign(), ...bundle.defaultDesign },
  });
  const entry = { key, promise };
  pendingTemplateCreate = entry;
  const clear = () => { if (pendingTemplateCreate === entry) pendingTemplateCreate = null; };
  promise.then(clear, clear);
  return promise;
}

function getRuntimeAuthUserId(): string | null {
  const cached = syncRuntime.queryClient?.getQueryData<UserProfile | null>(AUTH_QUERY_KEY);
  return cached !== undefined ? (cached?.id ?? null) : syncRuntime.authUserId;
}
function syncCvCache(updated: CvDocument, userId: string): void {
  if (syncRuntime.queryClient) void syncSavedCvToQueryCache({ queryClient: syncRuntime.queryClient, updated, userId, getActiveUserId: getRuntimeAuthUserId });
}

function getSharedCoordinator(): BuilderSyncCoordinator {
  if (!sharedCoordinator) {
    sharedCoordinator = createBuilderSyncCoordinator({
      debounceMs: AUTOSAVE_DEBOUNCE_MS, updateCv: updateCvApi, getActiveUserId: getRuntimeAuthUserId,
      isBuilderMounted: () => syncRuntime.mountedCount > 0,
      getStoreSnapshot: () => ({ activeDraftId: useCvBuilderStore.getState().activeDraftId }),
      setSyncStatus: (status) => useCvBuilderStore.getState().setSyncStatus(status),
      onSaveSuccess: syncCvCache,
      onBackgroundError: (failed) => { toast.error(`Failed to save changes for "${failed.payload.title.trim() || 'Untitled Resume'}". Reopen or retry sync.`); },
    });
  }
  return sharedCoordinator;
}

export function resetBuilderSyncForAuthChange(): void {
  syncRuntime.authUserId = null;
  pendingTemplateCreate = null;
  templateHandoffGeneration += 1;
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
  return userId && sharedCoordinator ? sharedCoordinator.getPendingOrFailedDraftIds(userId) : new Set();
}
export function discardDeletedBuilderDraft(draftId: string): void { sharedCoordinator?.discardDraft(draftId); }

function restoreFailedSaveToStore(failed: QueuedSave): void {
  const state = useCvBuilderStore.getState();
  const existing = state.drafts.find((d) => d.id === failed.id);
  const now = new Date().toISOString();
  state.upsertServerDraft({ id: failed.id, userId: failed.userId, ...failed.payload, isPublic: false, shareSlug: null, createdAt: existing?.createdAt ?? now, updatedAt: existing?.updatedAt ?? now }, true);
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
        if ((drafts.length === 0) !== (store.drafts.length === 0) || drafts.some((p) => store.drafts.some((d) => d.id === p.id && d.updatedAt !== p.updatedAt))) store.resetToLocalDrafts();
      }
    } catch { /* ignore restricted storage access */ }
  }
  return useCvBuilderStore.getState();
}

function resolveGuestBuilderRoute(routeDraftId: string | undefined, search: string, hash: string, navigate: ReturnType<typeof useNavigate>): boolean {
  if (syncRuntime.signOutInProgress) return false;
  const store = reconcileGuestStore();
  const localDrafts = store.drafts.filter((d) => !d.isServerBacked);
  const suffix = `${search}${hash}`;
  if (routeDraftId) {
    if (localDrafts.some((d) => d.id === routeDraftId)) { store.selectDraft(routeDraftId); return true; }
    const targetId = localDrafts[0]?.id ?? store.createDraft('Untitled Resume');
    if (localDrafts.length > 0) store.selectDraft(targetId);
    navigate(`/builder/${targetId}${suffix}`, { replace: true });
    return false;
  }
  if (localDrafts.length === 0) { navigate(`/builder/${store.createDraft('Untitled Resume')}${suffix}`, { replace: true }); return false; }
  return true;
}

export function useBuilderSync(routeDraftId?: string): { retrySave: () => void; isResolving: boolean } {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const draft = useCvBuilderStore((s) => s.getActiveDraft());
  const hasServerDraftForRoute = useCvBuilderStore((s) => Boolean(routeDraftId && s.activeDraftId === routeDraftId && s.drafts.some((d) => d.id === routeDraftId && d.isServerBacked)));
  const hasLocalDraftInStore = useCvBuilderStore((s) => s.drafts.some((d) => d.id === s.activeDraftId && !d.isServerBacked));
  const editRevision = useCvBuilderStore((s) => s.editRevision);
  const [localRootReadyUserId, setLocalRootReadyUserId] = useState<string | null>(null);
  const [resolvedServerRouteKey, setResolvedServerRouteKey] = useState<string | null>(null);

  const authUserId = user?.id ?? null;
  const coordinator = getSharedCoordinator();
  const searchParams = new URLSearchParams(location.search);
  const hasTemplateParam = searchParams.has('template');
  const requestedTemplateSlug = hasTemplateParam ? parseValidTemplateParam(searchParams.get('template')) : null;
  const hasInvalidTemplateParam = hasTemplateParam && !requestedTemplateSlug;
  const authRootTemplateSlug = !routeDraftId && isAuthenticated ? requestedTemplateSlug : null;

  syncRuntime.queryClient = queryClient;
  syncRuntime.authUserId = authUserId;
  const lastHandledRevisionRef = useRef<number>(editRevision);
  const prevAuthUserIdRef = useRef<string | null>(authUserId);
  const guestRedirectingRef = useRef<boolean>(false);
  const locationRef = useRef(location);
  locationRef.current = location;
  const syncRev = () => { lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision; };

  useEffect(() => {
    syncRuntime.mountedCount += 1;
    return () => { syncRuntime.mountedCount = Math.max(0, syncRuntime.mountedCount - 1); if (syncRuntime.mountedCount === 0) syncRuntime.signOutInProgress = false; coordinator.flushPendingSave(); };
  }, [coordinator]);

  useEffect(() => {
    if (authLoading) return;
    coordinator.syncActiveUser(authUserId);
    if (prevAuthUserIdRef.current !== authUserId) { syncRev(); prevAuthUserIdRef.current = authUserId; }
  }, [authLoading, authUserId, coordinator]);

  // Strip malformed/empty/>100-char ?template immediately without calling template API
  useEffect(() => {
    if (authLoading || !hasInvalidTemplateParam || (!isAuthenticated && syncRuntime.signOutInProgress)) return;
    navigate(buildUrlWithoutTemplate(location.pathname, location.search, location.hash), { replace: true });
  }, [authLoading, hasInvalidTemplateParam, isAuthenticated, location.pathname, location.search, location.hash, navigate]);

  // Resolve guest draft, authenticated /builder (with optional ?template), or authenticated /builder/:id
  useEffect(() => {
    if (authLoading || hasInvalidTemplateParam) return;
    const store = useCvBuilderStore.getState();

    if (!isAuthenticated || !authUserId) {
      setLocalRootReadyUserId(null); setResolvedServerRouteKey(null);
      coordinator.syncActiveUser(null); store.setSyncStatus('local');
      guestRedirectingRef.current = !resolveGuestBuilderRoute(routeDraftId, locationRef.current.search, locationRef.current.hash, navigate);
      return;
    }

    const effectUserId = authUserId;
    const handoffGen = templateHandoffGeneration;
    coordinator.syncActiveUser(effectUserId);
    let cancelled = false;
    const isHandoffValid = () => !cancelled && handoffGen === templateHandoffGeneration && getRuntimeAuthUserId() === effectUserId;

    if (!routeDraftId) {
      setResolvedServerRouteKey(null);
      if (authRootTemplateSlug) {
        setLocalRootReadyUserId(null);
        void (async () => {
          let bundle: TemplateBundle;
          try { bundle = await fetchTemplateBundle(queryClient, authRootTemplateSlug); } catch {
            if (!isHandoffValid()) return;
            toast('Template unavailable.', { id: 'builder-template-unavailable' });
            const { pathname, search, hash } = locationRef.current;
            navigate(buildUrlWithoutTemplate(pathname, search, hash), { replace: true });
            return;
          }
          if (!isHandoffValid()) return;
          try {
            const created = await createCvFromTemplateDeduped(effectUserId, bundle);
            if (!isHandoffValid()) return;
            coordinator.clearPendingTimer();
            const s = useCvBuilderStore.getState();
            s.upsertServerDraft(created, true); syncRev();
            syncCvCache(created, effectUserId);
            void queryClient.invalidateQueries({ queryKey: ['cvs'] });
            s.setActiveTemplateBundle(toActiveTemplateBundle(bundle));
            navigate(buildUrlWithoutTemplate(`/builder/${created.id}`, locationRef.current.search, locationRef.current.hash), { replace: true });
          } catch {
            if (!isHandoffValid()) return;
            toast.error('Could not create resume right now. Please try again.', { id: 'builder-template-create-error' });
            navigate('/dashboard', { replace: true });
          }
        })();
        return () => { cancelled = true; };
      }

      const snapshot = readMeaningfulGuestDraftSnapshot();
      if (snapshot.drafts.length > 0) {
        coordinator.clearPendingTimer(); store.hydrateLocalDrafts(snapshot.drafts, snapshot.activeDraftId);
        syncRev(); setLocalRootReadyUserId(effectUserId);
        return;
      }

      setLocalRootReadyUserId(null);
      void (async () => {
        try {
          await waitForPendingBuilderSaves(effectUserId);
          if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
          const serverCvs = await listCvsApi();
          if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
          const s = useCvBuilderStore.getState();
          if (serverCvs.length > 0) {
            const targetId = serverCvs.find((c) => c.id === s.activeDraftId)?.id ?? serverCvs[0]!.id;
            coordinator.clearPendingTimer(); s.hydrateServerDrafts(serverCvs); syncRev();
            navigate(`/builder/${targetId}`, { replace: true });
          } else {
            s.hydrateServerDrafts([]);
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

    setLocalRootReadyUserId(null); setResolvedServerRouteKey(null);
    const routeKey = `${effectUserId}:${routeDraftId}`;
    const cleanup = () => {
      cancelled = true;
      if (getRuntimeAuthUserId() === effectUserId) coordinator.flushPendingSave(effectUserId);
      else coordinator.resetForAuthChange();
    };

    const immediateFailed = coordinator.getFailedSave(routeDraftId, effectUserId);
    if (immediateFailed) { restoreFailedSaveToStore(immediateFailed); syncRev(); setResolvedServerRouteKey(routeKey); return cleanup; }

    if (store.drafts.some((d) => d.id === routeDraftId && d.isServerBacked)) {
      store.selectDraft(routeDraftId);
      if (coordinator.hasPendingOrFailedWork(routeDraftId)) store.setSyncStatus('saving');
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
        if (res.kind === 'restore-failed') { restoreFailedSaveToStore(res.failed); syncRev(); setResolvedServerRouteKey(routeKey); return; }
        const cur = useCvBuilderStore.getState();
        if ((cur.activeDraftId === routeDraftId && cur.editRevision !== revBeforeFetch) || coordinator.hasPendingOrFailedWork(routeDraftId)) {
          const failed = coordinator.getFailedSave(routeDraftId, effectUserId);
          if (failed && cur.activeDraftId === routeDraftId) { restoreFailedSaveToStore(failed); syncRev(); }
          setResolvedServerRouteKey(routeKey);
          return;
        }
        coordinator.flushPendingForOtherDraft(routeDraftId);
        cur.upsertServerDraft(res.doc, true); syncRev(); setResolvedServerRouteKey(routeKey);
      } catch (err: unknown) {
        if (cancelled || getRuntimeAuthUserId() !== effectUserId) return;
        if (err instanceof ApiClientError && err.status === 404) {
          coordinator.discardDraft(routeDraftId);
          useCvBuilderStore.getState().removeServerDraft(routeDraftId);
          queryClient.setQueriesData<CvDocument[]>({ queryKey: ['cvs', effectUserId] }, (cur) => Array.isArray(cur) ? cur.filter((doc) => doc.id !== routeDraftId) : cur);
        }
        toast.error('Resume not found or inaccessible.', { id: 'builder-missing-resume' });
        navigate('/dashboard', { replace: true });
      }
    })();
    return cleanup;
  }, [routeDraftId, isAuthenticated, authUserId, authLoading, hasInvalidTemplateParam, authRootTemplateSlug, queryClient, navigate, coordinator]);

  // Apply validated ?template=<slug> to resolved guest draft or resolved authenticated /builder/:id draft
  useEffect(() => {
    if (authLoading || hasInvalidTemplateParam || !requestedTemplateSlug) return;
    const isAuthRoute = Boolean(isAuthenticated && authUserId);
    if (isAuthRoute ? (!routeDraftId || resolvedServerRouteKey !== `${authUserId}:${routeDraftId}`) : (syncRuntime.signOutInProgress || guestRedirectingRef.current)) return;

    const expectedUserId = isAuthRoute ? authUserId : null;
    const handoffGen = templateHandoffGeneration;
    let cancelled = false;
    const isStillValid = () => !cancelled && handoffGen === templateHandoffGeneration && getRuntimeAuthUserId() === expectedUserId && (isAuthRoute || !syncRuntime.signOutInProgress);

    void (async () => {
      try {
        const bundle = await fetchTemplateBundle(queryClient, requestedTemplateSlug);
        if (!isStillValid()) return;
        const state = useCvBuilderStore.getState();
        if (isAuthRoute ? state.activeDraftId !== routeDraftId : state.drafts.some((d) => d.isServerBacked)) return;
        state.setActiveTemplateBundle(toActiveTemplateBundle(bundle));
        state.applyTemplateSelection(bundle.slug, bundle.defaultDesign);
      } catch {
        if (!isStillValid()) return;
        toast(isAuthRoute ? 'Template unavailable.' : 'Template unavailable — opened default studio.', { id: 'builder-template-unavailable' });
      }
      if (isStillValid()) navigate(buildUrlWithoutTemplate(location.pathname, location.search, location.hash), { replace: true });
    })();
    return () => { cancelled = true; };
  }, [authLoading, hasInvalidTemplateParam, requestedTemplateSlug, isAuthenticated, authUserId, routeDraftId, resolvedServerRouteKey, location.pathname, location.search, location.hash, queryClient, navigate]);

  const hasReadyLocalRootDraft = !routeDraftId && !hasTemplateParam && Boolean(authUserId) && localRootReadyUserId === authUserId && hasLocalDraftInStore;
  const hasReadyRouteDraft = hasServerDraftForRoute || Boolean(routeDraftId && authUserId && draft.id === routeDraftId && coordinator.getFailedSave(routeDraftId, authUserId));
  const isResolving = authLoading || (Boolean(isAuthenticated && authUserId) && (routeDraftId ? !hasReadyRouteDraft : !hasReadyLocalRootDraft));

  const templateBundleQuery = useQuery({
    queryKey: templateBundleQueryKey(draft.templateSlug ?? ''), queryFn: () => getTemplateBundleApi(draft.templateSlug!),
    enabled: !isResolving && Boolean(draft.templateSlug), staleTime: TEMPLATE_BUNDLE_STALE_TIME_MS, refetchOnWindowFocus: true, retry: false,
  });

  useEffect(() => {
    const store = useCvBuilderStore.getState();
    if (!draft.templateSlug || templateBundleQuery.isError) { if (store.activeTemplateBundle !== null) store.setActiveTemplateBundle(null); return; }
    const d = templateBundleQuery.data;
    if (!d || d.slug !== draft.templateSlug) {
      if (store.activeTemplateBundle !== null && store.activeTemplateBundle.slug !== draft.templateSlug) store.setActiveTemplateBundle(null);
      return;
    }
    const c = store.activeTemplateBundle;
    if (!c || c.slug !== d.slug || c.name !== d.name || c.html !== d.html || c.css !== d.css || c.version !== d.version) store.setActiveTemplateBundle(toActiveTemplateBundle(d));
  }, [draft.templateSlug, templateBundleQuery.data, templateBundleQuery.isError]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !authUserId || !routeDraftId) return;
    let cancelled = false;
    const handleFocus = () => {
      if (cancelled || coordinator.hasPendingOrFailedWork(routeDraftId)) return;
      const revBefore = useCvBuilderStore.getState().editRevision;
      void getCvApi(routeDraftId).then((doc) => {
        const s = useCvBuilderStore.getState();
        if (cancelled || getRuntimeAuthUserId() !== authUserId || coordinator.hasPendingOrFailedWork(routeDraftId) || s.activeDraftId !== routeDraftId || s.editRevision !== revBefore) return;
        s.upsertServerDraft(doc, true); syncRev();
      }).catch((err: unknown) => { if (!cancelled && getRuntimeAuthUserId() === authUserId && err instanceof ApiClientError && err.status === 401) purgeClientAuthState(queryClient, { broadcast: false }); });
    };
    window.addEventListener('focus', handleFocus);
    return () => { cancelled = true; window.removeEventListener('focus', handleFocus); };
  }, [authLoading, isAuthenticated, authUserId, routeDraftId, coordinator, queryClient]);

  useEffect(() => {
    if (authLoading) return;
    const store = useCvBuilderStore.getState();
    if (!isAuthenticated || !authUserId) { coordinator.clearPendingTimer(); store.setSyncStatus('local'); return; }
    if (!draft.isServerBacked) { if (!store.getActiveDraft().isServerBacked) { coordinator.clearPendingTimer(); store.setSyncStatus('local'); } return; }
    if (editRevision <= lastHandledRevisionRef.current) return;
    lastHandledRevisionRef.current = editRevision;
    coordinator.scheduleSave({
      id: draft.id, userId: authUserId, revision: editRevision,
      payload: { title: draft.title.trim() || 'Untitled Resume', templateSlug: draft.templateSlug, design: draft.design, content: draft.content },
    });
  }, [authLoading, isAuthenticated, authUserId, draft.id, draft.isServerBacked, draft.title, draft.templateSlug, draft.design, draft.content, editRevision, coordinator]);

  const retrySave = useCallback(() => coordinator.retryFailedSaves(useCvBuilderStore.getState().activeDraftId), [coordinator]);
  return { retrySave, isResolving };
}
