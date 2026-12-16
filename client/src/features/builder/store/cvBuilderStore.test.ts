import { beforeEach, describe, expect, it } from 'vitest';
import { hydratePersistedState, useCvBuilderStore } from './cvBuilderStore';
import { getDraftCompletionPercent, getSectionCompletionCount } from './sectionMeta';
import { createItemId, createNewDraft } from './types';

describe('useCvBuilderStore', () => {
  beforeEach(() => {
    const fresh = createNewDraft('Initial Draft');
    useCvBuilderStore.setState({
      drafts: [fresh],
      activeDraftId: fresh.id,
      activeSection: 'personal',
      activeTab: 'content',
      previewZoom: 0.75,
      activeTemplateBundle: null,
      lastSavedAt: null,
    });
  });

  it('creates, selects, duplicates, renames, and deletes drafts safely', () => {
    const store = useCvBuilderStore.getState();
    const firstId = store.getActiveDraft().id;

    const secondId = store.createDraft('Backend Engineer');
    expect(useCvBuilderStore.getState().drafts).toHaveLength(2);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(secondId);

    store.renameDraft(secondId, 'Senior Backend Engineer');
    expect(useCvBuilderStore.getState().getActiveDraft().title).toBe('Senior Backend Engineer');

    const copyId = store.duplicateDraft(secondId);
    expect(useCvBuilderStore.getState().drafts).toHaveLength(3);
    expect(useCvBuilderStore.getState().getActiveDraft().title).toBe(
      'Senior Backend Engineer (Copy)',
    );

    store.deleteDraft(copyId);
    store.deleteDraft(secondId);
    expect(useCvBuilderStore.getState().drafts).toHaveLength(1);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(firstId);

    // Deleting the last remaining draft creates a clean fallback draft
    store.deleteDraft(firstId);
    expect(useCvBuilderStore.getState().drafts).toHaveLength(1);
    expect(useCvBuilderStore.getState().drafts[0]?.id).not.toBe(firstId);
  });

  it('updates personal details, summary, experience, and computes completion counts', () => {
    const store = useCvBuilderStore.getState();
    store.updatePersonal({
      fullName: 'Kasun Perera',
      email: 'kasun@example.com',
      headline: 'Full-Stack Engineer',
    });
    store.updateSummary('Building clean MERN applications.');
    store.setExperience([
      {
        id: createItemId(),
        company: 'NexCV Studio',
        role: 'Engineer',
        location: 'Colombo',
        startDate: '2024-01',
        endDate: '',
        current: true,
        summary: 'Led architecture cleanup.',
        highlights: ['Reduced bundle size by 40%'],
      },
    ]);

    const active = useCvBuilderStore.getState().getActiveDraft();
    expect(active.content.personal.fullName).toBe('Kasun Perera');
    expect(getSectionCompletionCount(active.content, 'personal')).toBe(3);
    expect(getSectionCompletionCount(active.content, 'summary')).toBe(1);
    expect(getSectionCompletionCount(active.content, 'experience')).toBe(1);
    expect(getDraftCompletionPercent(active.content)).toBe(60);
  });

  it('reorders non-personal sections and prevents hiding personal section', () => {
    const store = useCvBuilderStore.getState();
    const initialOrder = [...store.getActiveDraft().design.sectionOrder];
    expect(initialOrder[0]).toBe('personal');
    expect(initialOrder[1]).toBe('summary');
    expect(initialOrder[2]).toBe('experience');

    store.reorderSections(1, 2);
    const reordered = useCvBuilderStore.getState().getActiveDraft().design.sectionOrder;
    expect(reordered[1]).toBe('experience');
    expect(reordered[2]).toBe('summary');

    // Moving personal or moving another section to index 0 is ignored
    store.reorderSections(0, 2);
    store.reorderSections(2, 0);
    expect(useCvBuilderStore.getState().getActiveDraft().design.sectionOrder[0]).toBe('personal');

    store.toggleSectionVisibility('personal');
    expect(useCvBuilderStore.getState().getActiveDraft().design.hiddenSections).toEqual([]);

    store.toggleSectionVisibility('references');
    expect(useCvBuilderStore.getState().getActiveDraft().design.hiddenSections).toEqual([
      'references',
    ]);

    store.toggleSectionVisibility('references');
    expect(useCvBuilderStore.getState().getActiveDraft().design.hiddenSections).toEqual([]);
  });

  it('clamps preview zoom to 0.5–1.25 and updates design tokens', () => {
    const store = useCvBuilderStore.getState();
    store.setPreviewZoom(0.1);
    expect(useCvBuilderStore.getState().previewZoom).toBe(0.5);

    store.setPreviewZoom(2.5);
    expect(useCvBuilderStore.getState().previewZoom).toBe(1.25);

    store.updateDesign({ accentColor: '#18181B', fontFamily: 'Plus Jakarta Sans', fontScale: 1.1 });
    const design = useCvBuilderStore.getState().getActiveDraft().design;
    expect(design.accentColor).toBe('#18181B');
    expect(design.fontFamily).toBe('Plus Jakarta Sans');
    expect(design.fontScale).toBe(1.1);
  });

  it('preserves all persisted drafts when one draft has an empty title or another entry is corrupt', () => {
    const first = createNewDraft('Primary Resume');
    const second = { ...createNewDraft('Secondary'), title: '' };
    const payload = JSON.stringify({
      drafts: [first, second, { broken: true }],
      activeDraftId: second.id,
    });

    const hydrated = hydratePersistedState(payload);
    expect(hydrated.drafts).toHaveLength(2);
    expect(hydrated.drafts[0]?.title).toBe('Primary Resume');
    expect(hydrated.drafts[1]?.title).toBe('Untitled Resume');
    expect(hydrated.activeDraftId).toBe(second.id);
  });

  it('assigns fresh nested item IDs when duplicating a draft', () => {
    const store = useCvBuilderStore.getState();
    const projectId = createItemId();
    const expId = createItemId();
    store.setProjects([
      {
        id: projectId,
        name: 'NexCV',
        role: 'Author',
        url: '',
        startDate: '2025',
        endDate: '2026',
        description: 'MERN builder',
        technologies: ['React', 'MongoDB'],
        highlights: [],
      },
    ]);
    store.setExperience([
      {
        id: expId,
        company: 'Acme',
        role: 'Engineer',
        location: '',
        startDate: '',
        endDate: '',
        current: false,
        summary: '',
        highlights: [],
      },
    ]);

    const originalId = store.getActiveDraft().id;
    const copyId = store.duplicateDraft(originalId);
    const copy = useCvBuilderStore.getState().drafts.find((d) => d.id === copyId);

    expect(copy?.content.projects[0]?.id).toBeTruthy();
    expect(copy?.content.projects[0]?.id).not.toBe(projectId);
    expect(copy?.content.experience[0]?.id).toBeTruthy();
    expect(copy?.content.experience[0]?.id).not.toBe(expId);
  });

  it('hydrates server drafts cleanly and isolates state on resetToLocalDrafts', () => {
    const store = useCvBuilderStore.getState();
    const now = new Date().toISOString();
    store.hydrateServerDrafts([
      {
        id: '65f000000000000000000001',
        userId: '65f000000000000000000099',
        title: 'MongoDB Synced Resume',
        templateSlug: 'clean-ats',
        design: store.getActiveDraft().design,
        content: store.getActiveDraft().content,
        isPublic: false,
        shareSlug: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    expect(useCvBuilderStore.getState().drafts).toHaveLength(1);
    expect(useCvBuilderStore.getState().getActiveDraft().title).toBe('MongoDB Synced Resume');
    expect(useCvBuilderStore.getState().getActiveDraft().isServerBacked).toBe(true);

    store.setTemplateSlug('modern-two-col');
    expect(useCvBuilderStore.getState().getActiveDraft().templateSlug).toBe('modern-two-col');

    // Selecting a server-backed draft must never leak it into localStorage
    const fakeStorage = new Map<string, string>();
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => fakeStorage.get(k) ?? null,
          setItem: (k: string, v: string) => {
            fakeStorage.set(k, v);
          },
        },
      },
    });
    try {
      store.selectDraft('65f000000000000000000001');
      expect(fakeStorage.size).toBe(0);

      store.hydrateServerDrafts([]);
      expect(useCvBuilderStore.getState().syncStatus).toBe('local');
    } finally {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: prevWindow });
    }

    store.resetToLocalDrafts();
    expect(useCvBuilderStore.getState().getActiveDraft().isServerBacked).toBeUndefined();
    expect(useCvBuilderStore.getState().syncStatus).toBe('local');
  });
});
