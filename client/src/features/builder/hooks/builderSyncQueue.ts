import type { CvContent, CvDesign, CvDocument, UpdateCvInput } from '@nexcv/shared';
import type { QueryClient } from '@tanstack/react-query';
import type { SyncStatus } from '../store/types';

export const AUTOSAVE_DEBOUNCE_MS = 800;

export interface BuilderSavePayload {
  title: string;
  templateSlug: string | null;
  design: CvDesign;
  content: CvContent;
}

export interface QueuedSave {
  id: string;
  userId: string;
  revision: number;
  payload: BuilderSavePayload;
}

export interface BuilderSyncCoordinatorDeps {
  debounceMs?: number;
  updateCv: (id: string, payload: UpdateCvInput) => Promise<CvDocument>;
  getActiveUserId: () => string | null;
  isBuilderMounted: () => boolean;
  getStoreSnapshot: () => { activeDraftId: string };
  setSyncStatus: (status: SyncStatus) => void;
  onSaveSuccess: (updated: CvDocument, userId: string) => void;
  onBackgroundError: (failed: QueuedSave, error: unknown) => void;
}

export interface BuilderSyncCoordinator {
  scheduleSave: (snapshot: QueuedSave) => void;
  flushPendingSave: (expectedUserId?: string) => void;
  flushPendingForOtherDraft: (targetDraftId: string) => void;
  clearPendingTimer: () => void;
  discardDraft: (draftId: string) => void;
  waitForDraft: (draftId: string) => Promise<void>;
  waitForAllPending: (expectedUserId?: string) => Promise<void>;
  getPendingOrFailedDraftIds: (expectedUserId?: string) => Set<string>;
  hasPendingOrFailedWork: (draftId: string) => boolean;
  hasFailedSave: (draftId: string) => boolean;
  getFailedSave: (draftId: string, expectedUserId?: string) => QueuedSave | null;
  retryFailedSaves: (preferredDraftId?: string) => void;
  syncActiveUser: (userId: string | null) => void;
  resetForAuthChange: () => void;
}

export type DraftReopenResolution =
  | { kind: 'cancelled' }
  | { kind: 'restore-failed'; failed: QueuedSave }
  | { kind: 'fetched'; doc: CvDocument };

export async function resolveDraftOnReopen(params: {
  coordinator: BuilderSyncCoordinator;
  draftId: string;
  expectedUserId: string;
  getCv: (id: string) => Promise<CvDocument>;
  isStillValid: () => boolean;
}): Promise<DraftReopenResolution> {
  const { coordinator, draftId, expectedUserId, getCv, isStillValid } = params;
  const immediateFailed = coordinator.getFailedSave(draftId, expectedUserId);
  if (immediateFailed) return { kind: 'restore-failed', failed: immediateFailed };

  await coordinator.waitForDraft(draftId);
  if (!isStillValid()) return { kind: 'cancelled' };

  const failedAfterWait = coordinator.getFailedSave(draftId, expectedUserId);
  if (failedAfterWait) return { kind: 'restore-failed', failed: failedAfterWait };

  const doc = await getCv(draftId);
  return isStillValid() ? { kind: 'fetched', doc } : { kind: 'cancelled' };
}

export function upsertCvInCacheList(
  existing: CvDocument[] | undefined,
  updated: CvDocument,
): CvDocument[] | undefined {
  if (!Array.isArray(existing)) return existing;
  return existing.some((doc) => doc.id === updated.id)
    ? existing.map((doc) => (doc.id === updated.id ? updated : doc))
    : [updated, ...existing];
}

export async function syncSavedCvToQueryCache(params: {
  queryClient: QueryClient;
  updated: CvDocument;
  userId: string;
  getActiveUserId: () => string | null;
}): Promise<void> {
  const { queryClient, updated, userId, getActiveUserId } = params;
  if (getActiveUserId() !== userId) return;
  const queryKey = ['cvs', userId] as const;
  const apply = () =>
    queryClient.setQueriesData<CvDocument[]>({ queryKey }, (cur) => upsertCvInCacheList(cur, updated));
  apply();
  await queryClient.cancelQueries({ queryKey });
  if (getActiveUserId() !== userId) return;
  apply();
  await queryClient.invalidateQueries({ queryKey }, { cancelRefetch: true });
}

export function createBuilderSyncCoordinator(
  deps: BuilderSyncCoordinatorDeps,
): BuilderSyncCoordinator {
  const debounceMs = deps.debounceMs ?? AUTOSAVE_DEBOUNCE_MS;
  const queuedSaves = new Map<string, QueuedSave>();
  const failedSaves = new Map<string, QueuedSave>();
  const latestRevisionByDraft = new Map<string, number>();

  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  let dirtySnapshot: QueuedSave | null = null;
  let inFlightDraftId: string | null = null;
  let inFlightUserId: string | null = null;
  let inFlightDiscarded = false;
  let drainPromise: Promise<void> | null = null;
  let lastKnownUserId: string | null = deps.getActiveUserId();
  let generation = 0;
  const generationWaiters = new Set<() => void>();

  function clearInFlight(): void {
    inFlightDraftId = null;
    inFlightUserId = null;
    inFlightDiscarded = false;
  }

  function notifyWaiters(): void {
    const waiters = Array.from(generationWaiters);
    generationWaiters.clear();
    for (const resolve of waiters) resolve();
  }

  function recordDraftRevision(draftId: string, revision: number): void {
    const existing = latestRevisionByDraft.get(draftId);
    if (existing === undefined || revision > existing) {
      latestRevisionByDraft.set(draftId, revision);
    }
  }

  function clearPendingTimer(): void {
    if (pendingTimer) {
      globalThis.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    dirtySnapshot = null;
  }

  function drainSaveQueue(): Promise<void> {
    if (drainPromise) return drainPromise;

    const myGeneration = generation;
    const run = (async () => {
      try {
        while (queuedSaves.size > 0 && generation === myGeneration) {
          const firstEntry = queuedSaves.entries().next().value as [string, QueuedSave] | undefined;
          if (!firstEntry) break;
          const [draftId, next] = firstEntry;
          queuedSaves.delete(draftId);
          if (deps.getActiveUserId() !== next.userId) continue;

          inFlightDraftId = next.id;
          inFlightUserId = next.userId;
          inFlightDiscarded = false;
          try {
            const updated = await deps.updateCv(next.id, next.payload);
            if (generation !== myGeneration || inFlightDiscarded || deps.getActiveUserId() !== next.userId) continue;
            deps.onSaveSuccess(updated, next.userId);
            const store = deps.getStoreSnapshot();
            const latestRevision = latestRevisionByDraft.get(next.id);
            if (
              deps.isBuilderMounted() &&
              store.activeDraftId === next.id &&
              (latestRevision === undefined || latestRevision === next.revision) &&
              !queuedSaves.has(next.id) &&
              dirtySnapshot?.id !== next.id &&
              !failedSaves.has(next.id)
            ) {
              deps.setSyncStatus('saved');
            }
          } catch (error: unknown) {
            if (generation !== myGeneration || inFlightDiscarded || deps.getActiveUserId() !== next.userId) continue;
            if (!queuedSaves.has(next.id) && dirtySnapshot?.id !== next.id) {
              failedSaves.set(next.id, next);
              if (deps.isBuilderMounted() && deps.getStoreSnapshot().activeDraftId === next.id) {
                deps.setSyncStatus('error');
              } else {
                deps.onBackgroundError(next, error);
              }
            }
          } finally {
            if (generation === myGeneration) clearInFlight();
          }
        }
      } finally {
        if (generation === myGeneration) {
          clearInFlight();
          drainPromise = null;
        }
      }
    })();

    drainPromise = run;
    return run;
  }

  function enqueueAndDrain(snapshot: QueuedSave): void {
    const activeUserId = deps.getActiveUserId();
    if (!activeUserId || activeUserId !== snapshot.userId) return;
    if (lastKnownUserId === null) lastKnownUserId = activeUserId;
    recordDraftRevision(snapshot.id, snapshot.revision);
    failedSaves.delete(snapshot.id);
    queuedSaves.set(snapshot.id, snapshot);
    void drainSaveQueue();
  }

  function scheduleSave(snapshot: QueuedSave): void {
    if (lastKnownUserId === null) lastKnownUserId = snapshot.userId;
    const previousDirty = dirtySnapshot;
    if (previousDirty && previousDirty.id !== snapshot.id) {
      clearPendingTimer();
      enqueueAndDrain(previousDirty);
    } else if (pendingTimer) {
      globalThis.clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    latestRevisionByDraft.set(snapshot.id, snapshot.revision);
    failedSaves.delete(snapshot.id);
    dirtySnapshot = snapshot;
    if (deps.isBuilderMounted()) deps.setSyncStatus('saving');

    pendingTimer = globalThis.setTimeout(() => {
      pendingTimer = null;
      const latest = dirtySnapshot;
      if (!latest) return;
      dirtySnapshot = null;
      enqueueAndDrain(latest);
    }, debounceMs);
  }

  function flushPendingSave(expectedUserId?: string): void {
    const snapshot = dirtySnapshot;
    clearPendingTimer();
    if (!snapshot) return;
    if (expectedUserId !== undefined && snapshot.userId !== expectedUserId) return;
    enqueueAndDrain(snapshot);
  }

  function flushPendingForOtherDraft(targetDraftId: string): void {
    if (dirtySnapshot && dirtySnapshot.id !== targetDraftId) flushPendingSave();
  }

  function discardDraft(draftId: string): void {
    if (dirtySnapshot?.id === draftId) clearPendingTimer();
    const removedQueued = queuedSaves.delete(draftId);
    failedSaves.delete(draftId);
    latestRevisionByDraft.delete(draftId);
    if (inFlightDraftId === draftId) inFlightDiscarded = true;
    if (inFlightDraftId === draftId || removedQueued) notifyWaiters();
  }

  async function waitForDraft(draftId: string): Promise<void> {
    while ((inFlightDraftId === draftId && !inFlightDiscarded) || queuedSaves.has(draftId)) {
      await (drainPromise ?? drainSaveQueue());
    }
  }

  async function waitForAllPending(expectedUserId?: string): Promise<void> {
    const activeUserId = deps.getActiveUserId();
    if (expectedUserId !== undefined && activeUserId !== expectedUserId) return;
    const flushUserId = expectedUserId ?? activeUserId ?? undefined;
    if (dirtySnapshot && flushUserId && dirtySnapshot.userId === flushUserId) {
      flushPendingSave(flushUserId);
    }
    const matches = (userId: string | null) => expectedUserId === undefined || userId === expectedUserId;
    const startGeneration = generation;
    while (generation === startGeneration) {
      if (expectedUserId !== undefined && deps.getActiveUserId() !== expectedUserId) break;
      const hasInFlight = inFlightDraftId !== null && !inFlightDiscarded && matches(inFlightUserId);
      const hasQueued = Array.from(queuedSaves.values()).some((e) => matches(e.userId));
      if (!hasInFlight && !hasQueued) break;
      let onReset: (() => void) | null = null;
      const resetRace = new Promise<void>((resolve) => {
        onReset = resolve;
        generationWaiters.add(resolve);
      });
      try {
        await Promise.race([drainPromise ?? drainSaveQueue(), resetRace]);
      } finally {
        if (onReset) generationWaiters.delete(onReset);
      }
    }
  }

  function getPendingOrFailedDraftIds(expectedUserId?: string): Set<string> {
    const targetUserId = expectedUserId ?? deps.getActiveUserId();
    const ids = new Set<string>();
    if (!targetUserId) return ids;
    if (dirtySnapshot?.userId === targetUserId) ids.add(dirtySnapshot.id);
    if (inFlightDraftId !== null && !inFlightDiscarded && inFlightUserId === targetUserId) {
      ids.add(inFlightDraftId);
    }
    for (const map of [queuedSaves, failedSaves]) {
      for (const [id, entry] of map.entries()) {
        if (entry.userId === targetUserId) ids.add(id);
      }
    }
    return ids;
  }

  function getFailedSave(draftId: string, expectedUserId?: string): QueuedSave | null {
    const activeUserId = deps.getActiveUserId();
    if (!activeUserId) return null;
    const entry = failedSaves.get(draftId);
    if (!entry || entry.userId !== activeUserId) return null;
    if (expectedUserId !== undefined && entry.userId !== expectedUserId) return null;
    return entry;
  }

  function hasFailedSave(draftId: string): boolean {
    return getFailedSave(draftId) !== null;
  }

  function hasPendingOrFailedWork(draftId: string): boolean {
    return (
      dirtySnapshot?.id === draftId ||
      queuedSaves.has(draftId) ||
      (inFlightDraftId === draftId && !inFlightDiscarded) ||
      hasFailedSave(draftId)
    );
  }

  function retryFailedSaves(preferredDraftId?: string): void {
    const activeUserId = deps.getActiveUserId();
    if (!activeUserId) {
      failedSaves.clear();
      return;
    }

    const toRetry: QueuedSave[] = [];
    for (const [id, entry] of failedSaves.entries()) {
      if (entry.userId !== activeUserId) failedSaves.delete(id);
      else toRetry.push(entry);
    }
    if (toRetry.length === 0) return;

    if (preferredDraftId) {
      toRetry.sort((a, b) => (a.id === preferredDraftId ? -1 : b.id === preferredDraftId ? 1 : 0));
    }

    const activeDraftId = deps.getStoreSnapshot().activeDraftId;
    let retryingActive = false;
    for (const entry of toRetry) {
      failedSaves.delete(entry.id);
      if (!queuedSaves.has(entry.id)) queuedSaves.set(entry.id, entry);
      if (entry.id === activeDraftId) retryingActive = true;
    }

    if (retryingActive && deps.isBuilderMounted()) deps.setSyncStatus('saving');
    void drainSaveQueue();
  }

  function resetForAuthChange(): void {
    generation += 1;
    clearPendingTimer();
    queuedSaves.clear();
    failedSaves.clear();
    latestRevisionByDraft.clear();
    clearInFlight();
    drainPromise = null;
    notifyWaiters();
  }

  function syncActiveUser(userId: string | null): void {
    if (userId === null) {
      if (
        lastKnownUserId !== null || queuedSaves.size > 0 || failedSaves.size > 0 ||
        dirtySnapshot !== null || inFlightDraftId !== null
      ) {
        resetForAuthChange();
      }
      lastKnownUserId = null;
      return;
    }
    if (lastKnownUserId !== null && lastKnownUserId !== userId) resetForAuthChange();
    lastKnownUserId = userId;
  }

  return {
    scheduleSave, flushPendingSave, flushPendingForOtherDraft, clearPendingTimer, discardDraft,
    waitForDraft, waitForAllPending, getPendingOrFailedDraftIds, hasPendingOrFailedWork,
    hasFailedSave, getFailedSave, retryFailedSaves, syncActiveUser, resetForAuthChange,
  };
}
