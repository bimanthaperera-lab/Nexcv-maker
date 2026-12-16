import type { UpdateCvInput } from '@nexcv/shared';
import { useCallback, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { getCvApi, listCvsApi, updateCvApi } from '../api/cvApi';
import { getTemplateBundleApi } from '../api/templateApi';
import { useCvBuilderStore } from '../store/cvBuilderStore';

const AUTOSAVE_DEBOUNCE_MS = 800;

interface QueuedSave {
  id: string;
  revision: number;
  payload: UpdateCvInput;
}

export function useBuilderSync(routeDraftId?: string) {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const selectDraft = useCvBuilderStore((state) => state.selectDraft);
  const hydrateServerDrafts = useCvBuilderStore((state) => state.hydrateServerDrafts);
  const upsertServerDraft = useCvBuilderStore((state) => state.upsertServerDraft);
  const setSyncStatus = useCvBuilderStore((state) => state.setSyncStatus);
  const activeTemplateBundle = useCvBuilderStore((state) => state.activeTemplateBundle);
  const setActiveTemplateBundle = useCvBuilderStore((state) => state.setActiveTemplateBundle);
  const editRevision = useCvBuilderStore((state) => state.editRevision);

  // Track last revision already scheduled/synced so switching draft.id never schedules a phantom save
  const lastHandledRevisionRef = useRef<number>(editRevision);
  const inFlightSaveRef = useRef<boolean>(false);
  // Keyed by draft.id so same-draft edits coalesce while cross-draft flushed saves never overwrite each other
  const queuedSavesRef = useRef<Map<string, QueuedSave>>(new Map());
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtySnapshotRef = useRef<QueuedSave | null>(null);

  const clearPendingTimer = useCallback(() => {
    if (pendingTimerRef.current) {
      globalThis.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    dirtySnapshotRef.current = null;
  }, []);

  const drainSaveQueue = useCallback(async () => {
    if (inFlightSaveRef.current) {
      return;
    }
    inFlightSaveRef.current = true;
    try {
      while (queuedSavesRef.current.size > 0) {
        const firstEntry = queuedSavesRef.current.entries().next().value as
          | [string, QueuedSave]
          | undefined;
        if (!firstEntry) {
          break;
        }
        const [draftId, next] = firstEntry;
        queuedSavesRef.current.delete(draftId);

        try {
          await updateCvApi(next.id, next.payload);
          const store = useCvBuilderStore.getState();
          if (
            store.activeDraftId === next.id &&
            store.editRevision === next.revision &&
            !queuedSavesRef.current.has(next.id) &&
            dirtySnapshotRef.current?.id !== next.id
          ) {
            store.setSyncStatus('saved');
          }
        } catch {
          const store = useCvBuilderStore.getState();
          if (store.activeDraftId === next.id && !queuedSavesRef.current.has(next.id)) {
            store.setSyncStatus('error');
          }
        }
      }
    } finally {
      inFlightSaveRef.current = false;
    }
  }, []);

  const flushPendingSave = useCallback(() => {
    const snapshot = dirtySnapshotRef.current;
    clearPendingTimer();
    if (!snapshot) {
      return;
    }
    queuedSavesRef.current.set(snapshot.id, snapshot);
    void drainSaveQueue();
  }, [clearPendingTimer, drainSaveQueue]);

  // Flush any pending unsaved edits when unmounting the builder
  useEffect(() => {
    return () => {
      flushPendingSave();
    };
  }, [flushPendingSave]);

  // Load route CV or resolve latest server CV when opening /builder while authenticated
  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!isAuthenticated) {
      if (routeDraftId) {
        selectDraft(routeDraftId);
      }
      setSyncStatus('local');
      return;
    }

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
          if (cancelled) return;
          if (serverCvs.length > 0) {
            clearPendingTimer();
            hydrateServerDrafts(serverCvs);
            lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
            navigate(`/builder/${serverCvs[0]!.id}`, { replace: true });
          } else {
            navigate('/dashboard', { replace: true });
          }
        } catch {
          if (!cancelled) {
            navigate('/dashboard', { replace: true });
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    const hadTargetInStore = useCvBuilderStore
      .getState()
      .drafts.some((d) => d.id === routeDraftId);
    if (hadTargetInStore) {
      selectDraft(routeDraftId);
    }

    const revBeforeFetch = useCvBuilderStore.getState().editRevision;
    lastHandledRevisionRef.current = revBeforeFetch;

    void (async () => {
      try {
        const remote = await getCvApi(routeDraftId);
        if (cancelled) return;
        const currentStore = useCvBuilderStore.getState();
        const userEditedDuringFetch =
          currentStore.activeDraftId === routeDraftId &&
          currentStore.editRevision !== revBeforeFetch;
        if (!userEditedDuringFetch) {
          clearPendingTimer();
          upsertServerDraft(remote, true);
          lastHandledRevisionRef.current = useCvBuilderStore.getState().editRevision;
        }
      } catch {
        if (cancelled) return;
        toast.error('Resume not found or inaccessible.');
        navigate('/dashboard', { replace: true });
      }
    })();

    return () => {
      cancelled = true;
      flushPendingSave();
    };
  }, [
    routeDraftId,
    isAuthenticated,
    authLoading,
    selectDraft,
    hydrateServerDrafts,
    upsertServerDraft,
    setSyncStatus,
    navigate,
    clearPendingTimer,
    flushPendingSave,
  ]);

  // Auto-load MongoDB template bundle whenever active draft's templateSlug changes
  useEffect(() => {
    const slug = draft.templateSlug;
    if (!slug) {
      if (activeTemplateBundle !== null) {
        setActiveTemplateBundle(null);
      }
      return;
    }
    if (activeTemplateBundle?.slug === slug) {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const bundle = await getTemplateBundleApi(slug);
        if (!cancelled) {
          setActiveTemplateBundle({
            slug: bundle.slug,
            name: bundle.name,
            html: bundle.html,
            css: bundle.css,
            version: bundle.version,
          });
        }
      } catch {
        if (!cancelled) {
          setActiveTemplateBundle(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [draft.templateSlug, activeTemplateBundle, setActiveTemplateBundle]);

  // Debounced, per-draft serialized autosave to MongoDB for authenticated server-backed drafts
  useEffect(() => {
    if (!isAuthenticated || !draft.isServerBacked) {
      setSyncStatus('local');
      return;
    }
    if (editRevision <= lastHandledRevisionRef.current) {
      return;
    }

    lastHandledRevisionRef.current = editRevision;

    const snapshot: QueuedSave = {
      id: draft.id,
      revision: editRevision,
      payload: {
        title: draft.title.trim() || 'Untitled Resume',
        templateSlug: draft.templateSlug,
        design: draft.design,
        content: draft.content,
      },
    };
    dirtySnapshotRef.current = snapshot;
    setSyncStatus('saving');

    if (pendingTimerRef.current) {
      globalThis.clearTimeout(pendingTimerRef.current);
    }
    pendingTimerRef.current = globalThis.setTimeout(() => {
      pendingTimerRef.current = null;
      const latest = dirtySnapshotRef.current;
      if (!latest) return;
      dirtySnapshotRef.current = null;
      queuedSavesRef.current.set(latest.id, latest);
      void drainSaveQueue();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [
    isAuthenticated,
    draft.id,
    draft.isServerBacked,
    draft.title,
    draft.templateSlug,
    draft.design,
    draft.content,
    editRevision,
    setSyncStatus,
    drainSaveQueue,
  ]);
}
