import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvDocument,
  type UpdateCvInput,
} from '@nexcv/shared';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncStatus } from '../store/types';
import {
  createBuilderSyncCoordinator,
  resolveDraftOnReopen,
  syncSavedCvToQueryCache,
  upsertCvInCacheList,
  type BuilderSyncCoordinatorDeps,
  type QueuedSave,
} from './builderSyncQueue';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeCv(id: string, userId: string, title: string): CvDocument {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    id, userId, title, templateSlug: null,
    design: createDefaultCvDesign(), content: createEmptyCvContent(),
    isPublic: false, shareSlug: null, createdAt: now, updatedAt: now,
  };
}

function makeSave(id: string, userId: string, revision: number, title: string): QueuedSave {
  return {
    id, userId, revision,
    payload: {
      title, templateSlug: null,
      design: createDefaultCvDesign(), content: createEmptyCvContent(),
    },
  };
}

function makeDeps(
  overrides: Partial<BuilderSyncCoordinatorDeps> = {},
): BuilderSyncCoordinatorDeps {
  return {
    updateCv: vi.fn(async (id: string, payload: UpdateCvInput) =>
      makeCv(id, 'user-1', payload.title ?? 'Untitled'),
    ),
    getActiveUserId: () => 'user-1',
    isBuilderMounted: () => true,
    getStoreSnapshot: () => ({ activeDraftId: 'cv-1' }),
    setSyncStatus: vi.fn(),
    onSaveSuccess: vi.fn(),
    onBackgroundError: vi.fn(),
    ...overrides,
  };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('builderSyncQueue', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  describe('BUG-2.1: TanStack Query cvs cache sync on autosave success', () => {
    it('replaces existing CV or prepends missing CV in cache list without mutating undefined', () => {
      const doc1 = makeCv('cv-1', 'user-1', 'Old Title');
      const doc2 = makeCv('cv-2', 'user-1', 'Second CV');
      const updatedDoc1 = makeCv('cv-1', 'user-1', 'Updated Title');
      const doc3 = makeCv('cv-3', 'user-1', 'New CV');

      expect(upsertCvInCacheList(undefined, updatedDoc1)).toBeUndefined();
      expect(upsertCvInCacheList([doc1, doc2], updatedDoc1)).toEqual([updatedDoc1, doc2]);
      expect(upsertCvInCacheList([doc1, doc2], doc3)).toEqual([doc3, doc1, doc2]);
    });

    it('updates and invalidates current user cvs cache on autosave success', async () => {
      const queryClient = new QueryClient();
      const updatedDoc = makeCv('cv-1', 'user-1', 'Saved Title');
      queryClient.setQueryData<CvDocument[]>(['cvs', 'user-1'], [makeCv('cv-1', 'user-1', 'Old')]);
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
      const syncStatuses: SyncStatus[] = [];

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(async () => updatedDoc),
          setSyncStatus: (status) => syncStatuses.push(status),
          onSaveSuccess: (doc, userId) => {
            queryClient.setQueriesData<CvDocument[]>({ queryKey: ['cvs', userId] }, (existing) =>
              upsertCvInCacheList(existing, doc),
            );
            void queryClient.invalidateQueries({ queryKey: ['cvs', userId] });
          },
        }),
      );

      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'Saved Title'));
      await vi.advanceTimersByTimeAsync(800);

      expect(queryClient.getQueryData<CvDocument[]>(['cvs', 'user-1'])).toEqual([updatedDoc]);
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['cvs', 'user-1'] });
      expect(syncStatuses).toEqual(['saving', 'saved']);
      queryClient.clear();
    });
  });

  describe('BUG-2.2: waitForDraft and hasPendingOrFailedWork prevent stale GET overwrite', () => {
    it('awaits in-flight and queued saves for the same draft before resolving waitForDraft', async () => {
      const first = createDeferred<CvDocument>();
      const second = createDeferred<CvDocument>();
      let calls = 0;
      const updateCv = vi.fn(() => (++calls === 1 ? first.promise : second.promise));

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-A' }),
        }),
      );

      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 1, 'Edit 1'));
      expect(coordinator.hasPendingOrFailedWork('cv-A')).toBe(true);
      coordinator.flushPendingSave();
      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 2, 'Edit 2'));
      coordinator.flushPendingSave();

      let waitResolved = false;
      const waitPromise = coordinator.waitForDraft('cv-A').then(() => {
        waitResolved = true;
      });

      await flushMicrotasks();
      expect(waitResolved).toBe(false);

      first.resolve(makeCv('cv-A', 'user-1', 'Edit 1'));
      await flushMicrotasks();
      expect(updateCv).toHaveBeenCalledTimes(2);
      expect(waitResolved).toBe(false);

      second.resolve(makeCv('cv-A', 'user-1', 'Edit 2'));
      await waitPromise;

      expect(waitResolved).toBe(true);
      expect(coordinator.hasPendingOrFailedWork('cv-A')).toBe(false);
    });
  });

  describe('BUG-2.3: auth transitions drop stale PATCHes and prevent cross-user leaks', () => {
    it('drops queued saves and ignores in-flight settlement when user switches mid-flight', async () => {
      const queryClient = new QueryClient();
      const user2Doc = makeCv('cv-u2', 'user-2', 'User 2 Resume');
      queryClient.setQueryData<CvDocument[]>(['cvs', 'user-2'], [user2Doc]);

      const inFlight = createDeferred<CvDocument>();
      const updateCv = vi.fn(() => inFlight.promise);
      let activeUserId: string | null = 'user-1';
      const syncStatuses: SyncStatus[] = [];
      const onBackgroundError = vi.fn();

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getActiveUserId: () => activeUserId,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-u1' }),
          setSyncStatus: (status) => syncStatuses.push(status),
          onSaveSuccess: (doc, userId) => {
            queryClient.setQueriesData<CvDocument[]>({ queryKey: ['cvs', userId] }, (existing) =>
              upsertCvInCacheList(existing, doc),
            );
          },
          onBackgroundError,
        }),
      );

      coordinator.scheduleSave(makeSave('cv-u1', 'user-1', 1, 'User 1 Draft A'));
      coordinator.flushPendingSave();
      coordinator.scheduleSave(makeSave('cv-u1-b', 'user-1', 2, 'User 1 Draft B'));
      coordinator.flushPendingSave();
      expect(updateCv).toHaveBeenCalledTimes(1);

      activeUserId = 'user-2';
      coordinator.resetForAuthChange();

      inFlight.resolve(makeCv('cv-u1', 'user-1', 'User 1 Draft A'));
      await flushMicrotasks();

      expect(updateCv).toHaveBeenCalledTimes(1);
      expect(queryClient.getQueryData<CvDocument[]>(['cvs', 'user-2'])).toEqual([user2Doc]);
      expect(syncStatuses).toEqual(['saving', 'saving']);
      expect(onBackgroundError).not.toHaveBeenCalled();
      queryClient.clear();
    });

    it('never sends PATCH on flushPendingSave or debounce timer after logout and ignores late failure', async () => {
      const inFlight = createDeferred<CvDocument>();
      const updateCv = vi.fn(() => inFlight.promise);
      let activeUserId: string | null = 'user-1';
      const syncStatuses: SyncStatus[] = [];
      const onBackgroundError = vi.fn();

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getActiveUserId: () => activeUserId,
          setSyncStatus: (status) => syncStatuses.push(status),
          onBackgroundError,
        }),
      );

      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'Unsaved Edit'));
      activeUserId = null;
      coordinator.flushPendingSave();
      await vi.advanceTimersByTimeAsync(1000);
      expect(updateCv).not.toHaveBeenCalled();

      // Now verify late rejection after logout does not set error or retain failed save
      activeUserId = 'user-1';
      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 2, 'In-Flight Before Logout'));
      coordinator.flushPendingSave();
      activeUserId = null;
      coordinator.resetForAuthChange();

      inFlight.reject(new Error('401 Unauthorized'));
      await flushMicrotasks();

      expect(coordinator.hasFailedSave('cv-1')).toBe(false);
      expect(syncStatuses).not.toContain('error');
      expect(onBackgroundError).not.toHaveBeenCalled();
    });
  });

  describe('BUG-2.4: preserve draft A edits when uncached draft B finishes loading', () => {
    it('flushes pending dirty snapshot for draft A instead of discarding it when draft B loads', async () => {
      const updateCv = vi.fn(async (id: string, payload: UpdateCvInput) =>
        makeCv(id, 'user-1', payload.title ?? 'Untitled'),
      );

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-B' }),
        }),
      );

      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 1, 'Important cv-A Edit'));
      coordinator.flushPendingForOtherDraft('cv-B');
      await flushMicrotasks();

      expect(updateCv).toHaveBeenCalledTimes(1);
      expect(updateCv).toHaveBeenCalledWith(
        'cv-A',
        expect.objectContaining({ title: 'Important cv-A Edit' }),
      );
    });
  });

  describe('BUG-2.5: retain failed saves, toast background errors, and support retryFailedSaves', () => {
    it('retains failed active save, prioritizes preferredDraftId on retry, and clears failure on newer edit', async () => {
      let shouldFail = true;
      const attemptedIds: string[] = [];
      const updateCv = vi.fn(async (id: string, payload: UpdateCvInput) => {
        attemptedIds.push(id);
        if (shouldFail) {
          throw new Error('Network unavailable');
        }
        return makeCv(id, 'user-1', payload.title ?? 'Untitled');
      });

      let activeDraftId = 'cv-1';
      const syncStatuses: SyncStatus[] = [];
      const onBackgroundError = vi.fn();

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getStoreSnapshot: () => ({ activeDraftId }),
          setSyncStatus: (status) => syncStatuses.push(status),
          onBackgroundError,
        }),
      );

      // Fail cv-1 (active) and cv-2 (background)
      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'Draft 1'));
      await vi.advanceTimersByTimeAsync(800);
      expect(coordinator.hasFailedSave('cv-1')).toBe(true);
      expect(syncStatuses).toEqual(['saving', 'error']);
      expect(onBackgroundError).not.toHaveBeenCalled();

      coordinator.scheduleSave(makeSave('cv-2', 'user-1', 1, 'Draft 2'));
      coordinator.flushPendingSave();
      await flushMicrotasks();

      expect(coordinator.hasFailedSave('cv-2')).toBe(true);
      expect(onBackgroundError).toHaveBeenCalledTimes(1);
      expect(onBackgroundError).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'cv-2' }),
        expect.any(Error),
      );

      // Retry with preferredDraftId = cv-2 -> cv-2 must run before cv-1
      attemptedIds.length = 0;
      shouldFail = false;
      activeDraftId = 'cv-2';
      coordinator.retryFailedSaves('cv-2');
      await flushMicrotasks();

      expect(attemptedIds).toEqual(['cv-2', 'cv-1']);
      expect(coordinator.hasFailedSave('cv-1')).toBe(false);
      expect(coordinator.hasFailedSave('cv-2')).toBe(false);
      expect(syncStatuses.at(-1)).toBe('saved');

      // Newer edit supersedes an older failed save immediately
      shouldFail = true;
      coordinator.scheduleSave(makeSave('cv-2', 'user-1', 2, 'Will Fail'));
      coordinator.flushPendingSave();
      await flushMicrotasks();
      expect(coordinator.hasFailedSave('cv-2')).toBe(true);
      coordinator.scheduleSave(makeSave('cv-2', 'user-1', 3, 'Newer Superseding Edit'));
      expect(coordinator.hasFailedSave('cv-2')).toBe(false);
    });

    it('does not retain stale failure when a newer edit for the same draft is already pending', async () => {
      const first = createDeferred<CvDocument>();
      const second = createDeferred<CvDocument>();
      let calls = 0;
      const updateCv = vi.fn(() => (++calls === 1 ? first.promise : second.promise));
      const syncStatuses: SyncStatus[] = [];

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          setSyncStatus: (status) => syncStatuses.push(status),
        }),
      );

      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'Edit 1'));
      coordinator.flushPendingSave();
      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 2, 'Edit 2'));

      first.reject(new Error('Transient failure'));
      await flushMicrotasks();

      expect(coordinator.hasFailedSave('cv-1')).toBe(false);
      expect(syncStatuses).toEqual(['saving', 'saving']);

      await vi.advanceTimersByTimeAsync(800);
      second.resolve(makeCv('cv-1', 'user-1', 'Edit 2'));
      await flushMicrotasks();

      expect(syncStatuses).toEqual(['saving', 'saving', 'saved']);
    });
  });

  describe('P1-1: shared coordinator across unmount/remount, mounted flag, and user switch', () => {
    it('awaits unmount-flushed PATCH on remount and updates cache while unmounted', async () => {
      const inFlight = createDeferred<CvDocument>();
      let mounted = true;
      const syncStatuses: SyncStatus[] = [];
      const onSaveSuccess = vi.fn();
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(() => inFlight.promise),
          isBuilderMounted: () => mounted,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-A' }),
          setSyncStatus: (s) => syncStatuses.push(s),
          onSaveSuccess,
        }),
      );

      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 1, 'Edited Before Unmount'));
      mounted = false;
      coordinator.flushPendingSave();

      let waitDone = false;
      const waitPromise = coordinator.waitForDraft('cv-A').then(() => {
        waitDone = true;
      });
      await flushMicrotasks();
      expect(waitDone).toBe(false);

      const savedDoc = makeCv('cv-A', 'user-1', 'Edited Before Unmount');
      inFlight.resolve(savedDoc);
      await waitPromise;

      expect(waitDone).toBe(true);
      expect(onSaveSuccess).toHaveBeenCalledWith(savedDoc, 'user-1');
      expect(syncStatuses).toEqual(['saving']);
    });

    it('toasts background error when unmounted even for activeDraftId, retains payload, and isolates users', async () => {
      const inFlight = createDeferred<CvDocument>();
      let mounted = true;
      let activeUserId: string | null = 'user-1';
      const syncStatuses: SyncStatus[] = [];
      const onBackgroundError = vi.fn();
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(() => inFlight.promise),
          getActiveUserId: () => activeUserId,
          isBuilderMounted: () => mounted,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-A' }),
          setSyncStatus: (s) => syncStatuses.push(s),
          onBackgroundError,
        }),
      );

      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 1, 'Unsaved Unmount Edit'));
      mounted = false;
      coordinator.flushPendingSave();

      inFlight.reject(new Error('Offline'));
      await flushMicrotasks();

      expect(onBackgroundError).toHaveBeenCalledTimes(1);
      expect(syncStatuses).toEqual(['saving']);
      expect(coordinator.getFailedSave('cv-A', 'user-1')?.payload.title).toBe('Unsaved Unmount Edit');
      expect(coordinator.getFailedSave('cv-A', 'user-2')).toBeNull();

      activeUserId = 'user-2';
      coordinator.syncActiveUser('user-2');
      expect(coordinator.getFailedSave('cv-A', 'user-1')).toBeNull();
      expect(coordinator.getFailedSave('cv-A', 'user-2')).toBeNull();
      expect(coordinator.hasFailedSave('cv-A')).toBe(false);
    });
  });

  describe('P1-2: per-draft revision tracking on cross-draft edit and retry', () => {
    it('transitions syncStatus to saved after retrying cv-1 even when cv-2 advanced revisions, and guards newer cv-1 edits', async () => {
      const first = createDeferred<CvDocument>();
      const second = createDeferred<CvDocument>();
      const retryAttempt = createDeferred<CvDocument>();
      const retryAttempt2 = createDeferred<CvDocument>();
      const newerCv1 = createDeferred<CvDocument>();
      let call = 0;
      const promises = [first.promise, second.promise, retryAttempt.promise, retryAttempt2.promise, newerCv1.promise];
      const updateCv = vi.fn(() => promises[call++]!);

      let activeDraftId = 'cv-1';
      const syncStatuses: SyncStatus[] = [];
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getStoreSnapshot: () => ({ activeDraftId }),
          setSyncStatus: (s) => syncStatuses.push(s),
        }),
      );

      // Fail cv-1 at rev 1, edit cv-2 at rev 2, switch back to cv-1 and retry
      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'CV 1 Rev 1'));
      coordinator.flushPendingSave();
      first.reject(new Error('Network down'));
      await flushMicrotasks();

      activeDraftId = 'cv-2';
      coordinator.scheduleSave(makeSave('cv-2', 'user-1', 2, 'CV 2 Rev 2'));
      coordinator.flushPendingSave();
      second.resolve(makeCv('cv-2', 'user-1', 'CV 2 Rev 2'));
      await flushMicrotasks();

      activeDraftId = 'cv-1';
      syncStatuses.length = 0;
      coordinator.retryFailedSaves('cv-1');
      expect(syncStatuses).toEqual(['saving']);
      retryAttempt.resolve(makeCv('cv-1', 'user-1', 'CV 1 Rev 1'));
      await flushMicrotasks();
      expect(syncStatuses).toEqual(['saving', 'saved']);

      // Now fail cv-1 at rev 1 again, start retry, schedule rev 3 while in-flight -> must not flip to saved on rev 1
      syncStatuses.length = 0;
      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'CV 1 Older'));
      coordinator.flushPendingSave();
      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 3, 'CV 1 Newer'));
      retryAttempt2.resolve(makeCv('cv-1', 'user-1', 'CV 1 Older'));
      await flushMicrotasks();
      expect(syncStatuses).not.toContain('saved');

      coordinator.flushPendingSave();
      newerCv1.resolve(makeCv('cv-1', 'user-1', 'CV 1 Newer'));
      await flushMicrotasks();
      expect(syncStatuses.at(-1)).toBe('saved');
    });
  });

  describe('P1-3: offline reopen skips getCvApi when failed save exists', () => {
    it('returns retained failed save immediately and skips getCv when already failed', async () => {
      const getCv = vi.fn(async () => makeCv('cv-A', 'user-1', 'Stale Remote'));
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(async () => {
            throw new Error('Offline');
          }),
          getStoreSnapshot: () => ({ activeDraftId: 'cv-A' }),
        }),
      );

      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 1, 'Local Offline Edit'));
      coordinator.flushPendingSave();
      await flushMicrotasks();

      const resolution = await resolveDraftOnReopen({
        coordinator,
        draftId: 'cv-A',
        expectedUserId: 'user-1',
        getCv,
        isStillValid: () => true,
      });

      expect(coordinator.hasFailedSave('cv-A')).toBe(true);
      expect(resolution).toEqual({
        kind: 'restore-failed',
        failed: expect.objectContaining({
          id: 'cv-A',
          payload: expect.objectContaining({ title: 'Local Offline Edit' }),
        }),
      });
      expect(getCv).not.toHaveBeenCalled();
    });

    it('awaits in-flight PATCH, returns failed save if it rejects, and skips getCv', async () => {
      const inFlight = createDeferred<CvDocument>();
      const getCv = vi.fn(async () => makeCv('cv-A', 'user-1', 'Stale Remote'));
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(() => inFlight.promise),
          getStoreSnapshot: () => ({ activeDraftId: 'cv-A' }),
        }),
      );

      coordinator.scheduleSave(makeSave('cv-A', 'user-1', 1, 'In-Flight Offline Edit'));
      coordinator.flushPendingSave();

      const reopenPromise = resolveDraftOnReopen({
        coordinator,
        draftId: 'cv-A',
        expectedUserId: 'user-1',
        getCv,
        isStillValid: () => true,
      });

      await flushMicrotasks();
      inFlight.reject(new Error('Network lost mid-flight'));
      const resolution = await reopenPromise;

      expect(coordinator.hasFailedSave('cv-A')).toBe(true);
      expect(resolution).toEqual({
        kind: 'restore-failed',
        failed: expect.objectContaining({
          id: 'cv-A',
          payload: expect.objectContaining({ title: 'In-Flight Offline Edit' }),
        }),
      });
      expect(getCv).not.toHaveBeenCalled();
    });
  });

  describe('waitForAllPending & getPendingOrFailedDraftIds', () => {
    it('flushes dirty snapshot and awaits both in-flight and queued saves for matching user', async () => {
      const first = createDeferred<CvDocument>();
      const second = createDeferred<CvDocument>();
      let calls = 0;
      const updateCv = vi.fn(() => (++calls === 1 ? first.promise : second.promise));

      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-2' }),
        }),
      );

      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'CV 1'));
      coordinator.flushPendingSave('user-1');
      // cv-2 remains in dirtySnapshot (debounced)
      coordinator.scheduleSave(makeSave('cv-2', 'user-1', 1, 'CV 2'));

      let allDone = false;
      const waitPromise = coordinator.waitForAllPending('user-1').then(() => {
        allDone = true;
      });

      await flushMicrotasks();
      expect(allDone).toBe(false);
      expect(updateCv).toHaveBeenCalledTimes(1);

      first.resolve(makeCv('cv-1', 'user-1', 'CV 1'));
      await flushMicrotasks();
      expect(updateCv).toHaveBeenCalledTimes(2);
      expect(allDone).toBe(false);

      second.resolve(makeCv('cv-2', 'user-1', 'CV 2'));
      await waitPromise;
      expect(allDone).toBe(true);
      expect(coordinator.getPendingOrFailedDraftIds('user-1').size).toBe(0);
    });

    it('exits waitForAllPending immediately on logout or auth switch without hanging', async () => {
      const neverResolving = createDeferred<CvDocument>();
      let activeUserId: string | null = 'user-1';
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(() => neverResolving.promise),
          getActiveUserId: () => activeUserId,
        }),
      );

      coordinator.scheduleSave(makeSave('cv-1', 'user-1', 1, 'In Flight'));
      coordinator.flushPendingSave('user-1');

      let waitResolved = false;
      const waitPromise = coordinator.waitForAllPending('user-1').then(() => {
        waitResolved = true;
      });

      await flushMicrotasks();
      expect(waitResolved).toBe(false);

      activeUserId = null;
      coordinator.resetForAuthChange();
      await waitPromise;
      expect(waitResolved).toBe(true);

      // Also returns immediately when expectedUserId does not match active user
      activeUserId = 'user-2';
      await coordinator.waitForAllPending('user-1');
    });

    it('collects dirty, in-flight, queued, and failed draft IDs scoped by user', async () => {
      const failOnce = createDeferred<CvDocument>();
      const inFlight = createDeferred<CvDocument>();
      let call = 0;
      let activeUserId: string | null = 'user-1';
      const coordinator = createBuilderSyncCoordinator(
        makeDeps({
          updateCv: vi.fn(() => (++call === 1 ? failOnce.promise : inFlight.promise)),
          getActiveUserId: () => activeUserId,
          getStoreSnapshot: () => ({ activeDraftId: 'cv-dirty' }),
        }),
      );

      // Create a failed save for cv-failed
      coordinator.scheduleSave(makeSave('cv-failed', 'user-1', 1, 'Failed'));
      coordinator.flushPendingSave('user-1');
      failOnce.reject(new Error('Network down'));
      await flushMicrotasks();

      // Create in-flight (cv-inflight), queued (cv-queued), and dirty (cv-dirty)
      coordinator.scheduleSave(makeSave('cv-inflight', 'user-1', 1, 'In Flight'));
      coordinator.flushPendingSave('user-1');
      coordinator.scheduleSave(makeSave('cv-queued', 'user-1', 1, 'Queued'));
      coordinator.flushPendingSave('user-1');
      coordinator.scheduleSave(makeSave('cv-dirty', 'user-1', 1, 'Dirty'));

      expect(coordinator.getPendingOrFailedDraftIds('user-1')).toEqual(
        new Set(['cv-failed', 'cv-inflight', 'cv-queued', 'cv-dirty']),
      );
      expect(coordinator.getPendingOrFailedDraftIds()).toEqual(
        new Set(['cv-failed', 'cv-inflight', 'cv-queued', 'cv-dirty']),
      );
      expect(coordinator.getPendingOrFailedDraftIds('user-2')).toEqual(new Set());

      activeUserId = null;
      expect(coordinator.getPendingOrFailedDraftIds()).toEqual(new Set());
    });
  });

  describe('TC-FIX-002: onSaveSuccess cancels stale in-flight GET and invalidates with cancelRefetch', () => {
    it('cancels stale in-flight GET query so it cannot clobber patched CV in cache', async () => {
      vi.useRealTimers();
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const staleDoc = makeCv('cv-1', 'user-1', 'Pre-PATCH Stale');
      const patchedDoc = makeCv('cv-1', 'user-1', 'Post-PATCH Updated');
      queryClient.setQueryData<CvDocument[]>(['cvs', 'user-1'], [staleDoc]);

      const staleGet = createDeferred<CvDocument[]>();
      const abortSignals: AbortSignal[] = [];
      const cancelSpy = vi.spyOn(queryClient, 'cancelQueries');
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

      // Start an in-flight pre-PATCH GET query
      const staleFetchPromise = queryClient
        .fetchQuery({
          queryKey: ['cvs', 'user-1'],
          queryFn: ({ signal }) => {
            abortSignals.push(signal);
            return staleGet.promise;
          },
        })
        .catch(() => undefined);

      await flushMicrotasks();
      expect(abortSignals).toHaveLength(1);
      expect(abortSignals[0]?.aborted).toBe(false);

      // PATCH resolves and runs syncSavedCvToQueryCache
      await syncSavedCvToQueryCache({
        queryClient,
        updated: patchedDoc,
        userId: 'user-1',
        getActiveUserId: () => 'user-1',
      });

      expect(cancelSpy).toHaveBeenCalledWith({ queryKey: ['cvs', 'user-1'] });
      expect(abortSignals[0]?.aborted).toBe(true);
      expect(invalidateSpy).toHaveBeenCalledWith(
        { queryKey: ['cvs', 'user-1'] },
        { cancelRefetch: true },
      );

      // Even if the stale pre-PATCH GET resolves late, cache retains patchedDoc
      staleGet.resolve([staleDoc]);
      await staleFetchPromise;
      await flushMicrotasks();

      expect(queryClient.getQueryData<CvDocument[]>(['cvs', 'user-1'])).toEqual([patchedDoc]);
      queryClient.clear();
    });
  });
});
