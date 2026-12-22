// @vitest-environment jsdom
import {
  CV_SECTION_KEYS,
  createDefaultCvDesign,
  createEmptyCvContent,
  type CreateCvInput,
  type CvDocument,
  type PersonalInfo,
  type UserProfile,
} from '@nexcv/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_QUERY_KEY, purgeClientAuthState } from '../auth/useAuth';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { loadInitialState, STORAGE_KEY } from '../builder/store/persistence';
import { createNewDraft, type StudioCvDraft } from '../builder/store/types';
import {
  clearLocalGuestDrafts,
  isMeaningfulGuestDraft,
  readLocalGuestDrafts,
  readMeaningfulGuestDrafts,
  readMeaningfulGuestDraftSnapshot,
  removeLocalDraftsByIds,
  toCreateCvInput,
} from './guestDraftStorage';
import { useGuestDraftImport } from './useGuestDraftImport';

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

function writeDraftsToStorage(drafts: StudioCvDraft[], activeDraftId?: string): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ drafts, activeDraftId: activeDraftId ?? drafts[0]?.id ?? '' }),
  );
}

function makeStarterDraft(title = 'Software Engineer Resume'): StudioCvDraft {
  return createNewDraft(title);
}

function makeMeaningfulDraft(id: string, title: string, fullName: string): StudioCvDraft {
  const draft = createNewDraft(title);
  return {
    ...draft,
    id,
    templateSlug: 'modern-minimal',
    design: { ...createDefaultCvDesign(), accentColor: '#0F766E' },
    content: {
      ...createEmptyCvContent(),
      personal: { ...createEmptyCvContent().personal, fullName },
      summary: `Summary for ${fullName}`,
    },
  };
}

function makeServerDoc(id: string, userId: string, input: CreateCvInput): CvDocument {
  return {
    id,
    userId,
    title: input.title,
    templateSlug: input.templateSlug ?? null,
    design: { ...createDefaultCvDesign(), ...input.design },
    content: input.content ?? createEmptyCvContent(),
    isPublic: false,
    shareSlug: null,
    createdAt: '2026-04-05T10:00:00.000Z',
    updatedAt: '2026-04-05T10:00:00.000Z',
  };
}

function makeUserProfile(id: string): UserProfile {
  return {
    id,
    name: `User ${id}`,
    email: `${id}@nexcv.dev`,
    plan: 'free',
    role: 'user',
    isSuspended: false,
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-04-01T09:00:00.000Z',
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function createQueryWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return { queryClient, wrapper };
}

beforeEach(() => {
  localStorage.clear();
  useCvBuilderStore.setState({
    drafts: [],
    activeDraftId: '',
    activeTemplateBundle: null,
    syncStatus: 'local',
    editRevision: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('guestDraftStorage & useGuestDraftImport', () => {
  it('TC-G2C-001: handles null, malformed JSON, and empty drafts array without throwing or seeding', () => {
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(readLocalGuestDrafts()).toEqual([]);
    expect(readMeaningfulGuestDrafts()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    expect(readLocalGuestDrafts()).toEqual([]);
    expect(readMeaningfulGuestDrafts()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{not-valid-json');

    const emptyPayload = JSON.stringify({ drafts: [], activeDraftId: '' });
    localStorage.setItem(STORAGE_KEY, emptyPayload);
    expect(readLocalGuestDrafts()).toEqual([]);
    expect(readMeaningfulGuestDrafts()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(emptyPayload);

    const serverBacked = { ...makeMeaningfulDraft('srv-1', 'Server CV', 'Alice'), isServerBacked: true };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: [serverBacked, { invalid: true }], activeDraftId: 'srv-1' }),
    );
    expect(readLocalGuestDrafts()).toEqual([]);
  });

  it('TC-G2C-002: untouched starter drafts return false and are excluded from meaningful drafts', () => {
    const starterA = makeStarterDraft('Software Engineer Resume');
    const starterB = makeStarterDraft('Untitled Resume');

    expect(isMeaningfulGuestDraft(starterA)).toBe(false);
    expect(isMeaningfulGuestDraft(starterB)).toBe(false);

    writeDraftsToStorage([starterA, starterB], starterA.id);
    expect(readLocalGuestDrafts()).toHaveLength(2);
    expect(readMeaningfulGuestDrafts()).toEqual([]);
  });

  it('TC-G2C-003: every meaningful edit dimension independently returns true', () => {
    const customTitle = makeStarterDraft('Principal Architect CV');
    expect(isMeaningfulGuestDraft(customTitle)).toBe(true);

    const withTemplate: StudioCvDraft = { ...makeStarterDraft(), templateSlug: 'executive-slate' };
    expect(isMeaningfulGuestDraft(withTemplate)).toBe(true);

    const withAccent: StudioCvDraft = {
      ...makeStarterDraft(),
      design: { ...createDefaultCvDesign(), accentColor: '#DC2626' },
    };
    expect(isMeaningfulGuestDraft(withAccent)).toBe(true);

    const withFont: StudioCvDraft = {
      ...makeStarterDraft(),
      design: { ...createDefaultCvDesign(), fontFamily: 'Merriweather' },
    };
    expect(isMeaningfulGuestDraft(withFont)).toBe(true);

    const reordered = [...CV_SECTION_KEYS];
    [reordered[1], reordered[2]] = [reordered[2]!, reordered[1]!];
    const withReorder: StudioCvDraft = {
      ...makeStarterDraft(),
      design: { ...createDefaultCvDesign(), sectionOrder: reordered },
    };
    expect(isMeaningfulGuestDraft(withReorder)).toBe(true);

    const withHidden: StudioCvDraft = {
      ...makeStarterDraft(),
      design: { ...createDefaultCvDesign(), hiddenSections: ['references'] },
    };
    expect(isMeaningfulGuestDraft(withHidden)).toBe(true);

    const personalFields: Array<keyof PersonalInfo> = [
      'fullName',
      'headline',
      'email',
      'phone',
      'location',
      'website',
      'linkedin',
      'github',
      'photoUrl',
    ];
    for (const field of personalFields) {
      const base = makeStarterDraft();
      base.content.personal[field] = 'non-empty-value';
      expect(isMeaningfulGuestDraft(base)).toBe(true);
    }

    const withSummary = makeStarterDraft();
    withSummary.content.summary = 'Impact-driven engineer.';
    expect(isMeaningfulGuestDraft(withSummary)).toBe(true);

    const withExp = makeStarterDraft();
    withExp.content.experience = [
      { id: 'e1', company: 'Acme', role: 'SWE', location: '', startDate: '', endDate: '', current: false, summary: '', highlights: [] },
    ];
    expect(isMeaningfulGuestDraft(withExp)).toBe(true);

    const withEdu = makeStarterDraft();
    withEdu.content.education = [
      { id: 'ed1', institution: 'MIT', degree: 'BS', fieldOfStudy: 'CS', location: '', startDate: '', endDate: '', gpa: '', highlights: [] },
    ];
    expect(isMeaningfulGuestDraft(withEdu)).toBe(true);

    const withSkills = makeStarterDraft();
    withSkills.content.skills = [{ id: 's1', category: 'Core', items: ['TypeScript'] }];
    expect(isMeaningfulGuestDraft(withSkills)).toBe(true);

    const withProjects = makeStarterDraft();
    withProjects.content.projects = [
      { id: 'p1', name: 'NexCV', role: 'Creator', url: '', startDate: '', endDate: '', description: '', technologies: [], highlights: [] },
    ];
    expect(isMeaningfulGuestDraft(withProjects)).toBe(true);

    const withCerts = makeStarterDraft();
    withCerts.content.certifications = [
      { id: 'c1', name: 'AWS SA', issuer: 'AWS', issueDate: '', expiryDate: '', credentialId: '', url: '' },
    ];
    expect(isMeaningfulGuestDraft(withCerts)).toBe(true);

    const withLangs = makeStarterDraft();
    withLangs.content.languages = [{ id: 'l1', name: 'English', proficiency: 'Native' }];
    expect(isMeaningfulGuestDraft(withLangs)).toBe(true);

    const withRefs = makeStarterDraft();
    withRefs.content.references = [
      { id: 'r1', name: 'Jane Doe', title: 'VP', company: 'Acme', email: '', phone: '', relationship: 'Manager' },
    ];
    expect(isMeaningfulGuestDraft(withRefs)).toBe(true);
  });

  it('TC-G2C-004: toCreateCvInput trims/caps title & templateSlug and deep-clones design & content', () => {
    const longTitle = `  ${'A'.repeat(180)}  `;
    const longSlug = `  ${'s'.repeat(120)}  `;
    const draft = makeMeaningfulDraft('d1', 'Initial', 'Sam Patel');
    draft.title = longTitle;
    draft.templateSlug = longSlug;

    const input = toCreateCvInput(draft);
    expect(input.title).toBe('A'.repeat(160));
    expect(input.templateSlug).toBe('s'.repeat(100));

    input.design!.accentColor = '#000000';
    input.content!.personal.fullName = 'Mutated';
    expect(draft.design.accentColor).toBe('#0F766E');
    expect(draft.content.personal.fullName).toBe('Sam Patel');

    const blankDraft = makeMeaningfulDraft('d2', '   ', 'Blank Title');
    blankDraft.title = '   ';
    blankDraft.templateSlug = '   ';
    const blankInput = toCreateCvInput(blankDraft);
    expect(blankInput.title).toBe('Untitled Resume');
    expect(blankInput.templateSlug).toBeNull();
  });

  it('TC-G2C-005: removeLocalDraftsByIds removes target draft and preserves remaining with valid activeDraftId', () => {
    const draftA = makeMeaningfulDraft('draft-a', 'Draft A', 'Alice');
    const draftB = makeMeaningfulDraft('draft-b', 'Draft B', 'Bob');
    writeDraftsToStorage([draftA, draftB], draftA.id);

    const remaining = removeLocalDraftsByIds(new Set([draftA.id]));
    expect(remaining.map((d) => d.id)).toEqual([draftB.id]);

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      drafts: StudioCvDraft[];
      activeDraftId: string;
    };
    expect(stored.drafts.map((d) => d.id)).toEqual([draftB.id]);
    expect(stored.activeDraftId).toBe(draftB.id);
  });

  it('TC-G2C-006: removing last meaningful draft or calling clearLocalGuestDrafts writes empty sentinel and prevents re-seeding', () => {
    const meaningful = makeMeaningfulDraft('draft-1', 'My Resume', 'Jordan');
    const untouched = makeStarterDraft('Software Engineer Resume');
    writeDraftsToStorage([meaningful, untouched], meaningful.id);

    const remaining = removeLocalDraftsByIds(new Set([meaningful.id]));
    expect(remaining).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ drafts: [], activeDraftId: '' }));
    expect(loadInitialState()).toEqual({ drafts: [], activeDraftId: '' });

    writeDraftsToStorage([meaningful], meaningful.id);
    clearLocalGuestDrafts();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ drafts: [], activeDraftId: '' }));
    expect(loadInitialState()).toEqual({ drafts: [], activeDraftId: '' });
  });

  it('TC-G2C-007: useGuestDraftImport sequentially imports 2 drafts, updates store & query cache, and clears storage', async () => {
    const draft1 = makeMeaningfulDraft('local-1', 'Frontend Engineer', 'Maya Lin');
    const draft2 = makeMeaningfulDraft('local-2', 'Staff Engineer', 'Devon Park');
    writeDraftsToStorage([draft1, draft2], draft1.id);

    const postedInputs: CreateCvInput[] = [];
    let activeCalls = 0;
    let maxConcurrentCalls = 0;
    let seq = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/cvs') && (init?.method ?? 'GET').toUpperCase() === 'POST') {
        activeCalls += 1;
        maxConcurrentCalls = Math.max(maxConcurrentCalls, activeCalls);
        const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
        postedInputs.push(body);
        await new Promise((resolve) => setTimeout(resolve, 10));
        seq += 1;
        activeCalls -= 1;
        return jsonResponse({ success: true, data: makeServerDoc(`srv-${seq}`, 'user-1', body) }, 201);
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { queryClient, wrapper } = createQueryWrapper();
    queryClient.setQueryData<CvDocument[]>(['cvs', 'user-1'], []);

    const { result } = renderHook(() => useGuestDraftImport(true, 'user-1'), { wrapper });
    expect(result.current.pendingDrafts.map((d) => d.id)).toEqual(['local-1', 'local-2']);

    await act(async () => {
      await result.current.importDrafts();
    });

    expect(maxConcurrentCalls).toBe(1);
    expect(postedInputs).toHaveLength(2);
    expect(postedInputs[0]).toEqual(toCreateCvInput(draft1));
    expect(postedInputs[1]).toEqual(toCreateCvInput(draft2));

    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ drafts: [], activeDraftId: '' }));
    expect(result.current.pendingDrafts).toEqual([]);
    expect(result.current.isImporting).toBe(false);
    expect(result.current.progress).toBeNull();
    expect(result.current.error).toBeNull();

    const storeDrafts = useCvBuilderStore.getState().drafts;
    expect(storeDrafts.map((d) => d.id)).toEqual(['srv-2', 'srv-1']);
    expect(storeDrafts.every((d) => d.isServerBacked)).toBe(true);

    const cached = queryClient.getQueryData<CvDocument[]>(['cvs', 'user-1']);
    expect(cached?.map((d) => d.id)).toEqual(['srv-2', 'srv-1']);
  });

  it('TC-G2C-008: partial failure removes only succeeded draft and retry posts only failed draft with zero duplicates', async () => {
    const draft1 = makeMeaningfulDraft('local-1', 'First Draft', 'Ada Lovelace');
    const draft2 = makeMeaningfulDraft('local-2', 'Second Draft', 'Alan Turing');
    writeDraftsToStorage([draft1, draft2], draft1.id);

    const postedTitles: string[] = [];
    let attempt = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/cvs') && (init?.method ?? 'GET').toUpperCase() === 'POST') {
        attempt += 1;
        const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
        postedTitles.push(body.title);
        if (attempt === 2) {
          return jsonResponse(
            { success: false, error: { code: 'INTERNAL_ERROR', message: 'Database unavailable' } },
            500,
          );
        }
        return jsonResponse({ success: true, data: makeServerDoc(`srv-${attempt}`, 'user-1', body) }, 201);
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useGuestDraftImport(true, 'user-1'), { wrapper });

    await act(async () => {
      await result.current.importDrafts();
    });

    expect(postedTitles).toEqual(['First Draft', 'Second Draft']);
    expect(result.current.error).toEqual({
      importedCount: 1,
      failedCount: 1,
      message: 'Database unavailable',
    });
    expect(result.current.pendingDrafts.map((d) => d.id)).toEqual(['local-2']);
    expect(readMeaningfulGuestDrafts().map((d) => d.id)).toEqual(['local-2']);

    await act(async () => {
      await result.current.importDrafts();
    });

    await waitFor(() => {
      expect(result.current.pendingDrafts).toEqual([]);
    });
    expect(postedTitles).toEqual(['First Draft', 'Second Draft', 'Second Draft']);
    expect(result.current.error).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify({ drafts: [], activeDraftId: '' }));
  });

  it('TC-G2C-009: aborts cleanly on mid-import unmount + logout without posting draft #2 or polluting store/cache/storage', async () => {
    const draft1 = makeMeaningfulDraft('local-1', 'Draft One', 'Grace Hopper');
    const draft2 = makeMeaningfulDraft('local-2', 'Draft Two', 'Barbara Liskov');
    writeDraftsToStorage([draft1, draft2], draft1.id);

    const firstPostDeferred = createDeferred<Response>();
    let postCount = 0;
    let firstBody: CreateCvInput | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/cvs') && (init?.method ?? 'GET').toUpperCase() === 'POST') {
        postCount += 1;
        const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
        if (postCount === 1) {
          firstBody = body;
          return firstPostDeferred.promise;
        }
        return jsonResponse({ success: true, data: makeServerDoc(`srv-${postCount}`, 'user-A', body) }, 201);
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { queryClient, wrapper } = createQueryWrapper();
    queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, makeUserProfile('user-A'));
    queryClient.setQueryData<CvDocument[]>(['cvs', 'user-A'], []);

    const { result, unmount } = renderHook(() => useGuestDraftImport(true, 'user-A'), { wrapper });
    expect(result.current.pendingDrafts.map((d) => d.id)).toEqual(['local-1', 'local-2']);

    let importPromise!: Promise<void>;
    act(() => {
      importPromise = result.current.importDrafts();
    });

    await waitFor(() => {
      expect(postCount).toBe(1);
    });

    act(() => {
      unmount();
      purgeClientAuthState(queryClient);
    });

    await act(async () => {
      firstPostDeferred.resolve(
        jsonResponse({ success: true, data: makeServerDoc('srv-1', 'user-A', firstBody!) }, 201),
      );
      await importPromise;
    });

    expect(postCount).toBe(1);
    expect(useCvBuilderStore.getState().drafts.some((d) => d.isServerBacked)).toBe(false);
    expect(queryClient.getQueryData<CvDocument[]>(['cvs', 'user-A'])).toBeUndefined();
    expect(readMeaningfulGuestDrafts().map((d) => d.id)).toEqual(['local-1', 'local-2']);
  });

  it('TC-G2C-010: aborts cleanly on mounted account switch (user-A -> user-B) without posting draft #2 or polluting caches', async () => {
    const draft1 = makeMeaningfulDraft('local-1', 'Draft One', 'Katherine Johnson');
    const draft2 = makeMeaningfulDraft('local-2', 'Draft Two', 'Margaret Hamilton');
    writeDraftsToStorage([draft1, draft2], draft1.id);

    const firstPostDeferred = createDeferred<Response>();
    let postCount = 0;
    let firstBody: CreateCvInput | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/cvs') && (init?.method ?? 'GET').toUpperCase() === 'POST') {
        postCount += 1;
        const body = JSON.parse(String(init?.body ?? '{}')) as CreateCvInput;
        if (postCount === 1) {
          firstBody = body;
          return firstPostDeferred.promise;
        }
        return jsonResponse({ success: true, data: makeServerDoc(`srv-${postCount}`, 'user-A', body) }, 201);
      }
      return jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { queryClient, wrapper } = createQueryWrapper();
    queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, makeUserProfile('user-A'));

    const { result, rerender } = renderHook(
      ({ isAuthenticated, userId }: { isAuthenticated: boolean; userId: string | null }) =>
        useGuestDraftImport(isAuthenticated, userId),
      {
        initialProps: { isAuthenticated: true, userId: 'user-A' as string | null },
        wrapper,
      },
    );

    let importPromise!: Promise<void>;
    act(() => {
      importPromise = result.current.importDrafts();
    });

    await waitFor(() => {
      expect(postCount).toBe(1);
      expect(result.current.isImporting).toBe(true);
    });

    act(() => {
      queryClient.setQueryData<UserProfile | null>(AUTH_QUERY_KEY, makeUserProfile('user-B'));
      queryClient.removeQueries({ queryKey: ['cvs'] });
      useCvBuilderStore.getState().resetToLocalDrafts();
      rerender({ isAuthenticated: true, userId: 'user-B' });
    });

    await act(async () => {
      firstPostDeferred.resolve(
        jsonResponse({ success: true, data: makeServerDoc('srv-1', 'user-A', firstBody!) }, 201),
      );
      await importPromise;
    });

    expect(postCount).toBe(1);
    expect(queryClient.getQueryData<CvDocument[]>(['cvs', 'user-A'])).toBeUndefined();
    expect(queryClient.getQueryData<CvDocument[]>(['cvs', 'user-B'])).toBeUndefined();
    expect(useCvBuilderStore.getState().drafts.some((d) => d.isServerBacked)).toBe(false);
    expect(result.current.isImporting).toBe(false);
    expect(result.current.pendingDrafts.map((d) => d.id)).toEqual(['local-1', 'local-2']);
    expect(readMeaningfulGuestDrafts().map((d) => d.id)).toEqual(['local-1', 'local-2']);
  });

  it('readMeaningfulGuestDraftSnapshot returns empty snapshot for null, corrupt, empty, and starter-only storage without mutating it', () => {
    expect(readMeaningfulGuestDraftSnapshot()).toEqual({ drafts: [], activeDraftId: '' });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    localStorage.setItem(STORAGE_KEY, '{corrupt-json');
    expect(readMeaningfulGuestDraftSnapshot()).toEqual({ drafts: [], activeDraftId: '' });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{corrupt-json');

    const emptyRaw = JSON.stringify({ drafts: [], activeDraftId: '' });
    localStorage.setItem(STORAGE_KEY, emptyRaw);
    expect(readMeaningfulGuestDraftSnapshot()).toEqual({ drafts: [], activeDraftId: '' });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(emptyRaw);

    const starter = makeStarterDraft('Software Engineer Resume');
    writeDraftsToStorage([starter], starter.id);
    expect(readMeaningfulGuestDraftSnapshot()).toEqual({ drafts: [], activeDraftId: '' });
  });

  it('readMeaningfulGuestDraftSnapshot preserves meaningful activeDraftId and falls back to drafts[0].id when activeDraftId is non-meaningful or missing', () => {
    const starter = makeStarterDraft('Untitled Resume');
    const draftA = makeMeaningfulDraft('draft-a', 'Backend Resume', 'Alice Chen');
    const draftB = makeMeaningfulDraft('draft-b', 'Staff Resume', 'Bob Rivera');
    const serverBacked = { ...makeMeaningfulDraft('srv-9', 'Server Leak', 'Mallory'), isServerBacked: true };

    // Preferred activeDraftId matches meaningful draftB
    const rawPreferred = JSON.stringify({
      drafts: [starter, draftA, draftB, serverBacked],
      activeDraftId: draftB.id,
    });
    localStorage.setItem(STORAGE_KEY, rawPreferred);
    const snapPreferred = readMeaningfulGuestDraftSnapshot();
    expect(snapPreferred.drafts.map((d) => d.id)).toEqual([draftA.id, draftB.id]);
    expect(snapPreferred.activeDraftId).toBe(draftB.id);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(rawPreferred);

    // Stored activeDraftId points to untouched starter -> falls back to first meaningful draft
    writeDraftsToStorage([starter, draftA, draftB], starter.id);
    const snapStarterActive = readMeaningfulGuestDraftSnapshot();
    expect(snapStarterActive.drafts.map((d) => d.id)).toEqual([draftA.id, draftB.id]);
    expect(snapStarterActive.activeDraftId).toBe(draftA.id);

    // Stored activeDraftId is missing/non-matching -> falls back to first meaningful draft
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [draftA, draftB], activeDraftId: 'unknown-id' }));
    const snapUnknown = readMeaningfulGuestDraftSnapshot();
    expect(snapUnknown.drafts.map((d) => d.id)).toEqual([draftA.id, draftB.id]);
    expect(snapUnknown.activeDraftId).toBe(draftA.id);

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ drafts: [draftA, draftB] }));
    const snapMissing = readMeaningfulGuestDraftSnapshot();
    expect(snapMissing.activeDraftId).toBe(draftA.id);
  });
});
