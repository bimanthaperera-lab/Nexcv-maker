import { createDefaultCvDesign, type CvDocument, type TemplateDefaultDesign } from '@nexcv/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { hydratePersistedState, useCvBuilderStore } from './cvBuilderStore';
import { getDraftCompletionPercent, getSectionCompletionCount } from './sectionMeta';
import { createItemId, createNewDraft, cvDocumentToDraft, isDefaultTypographyDesign } from './types';

const CLASSIC_DEFAULT_DESIGN: TemplateDefaultDesign = {
  accentColor: '#1E293B',
  fontFamily: 'Inter',
  fontScale: 0.95,
  lineHeight: 1.4,
  sectionGap: 14,
};

const EXECUTIVE_DEFAULT_DESIGN: TemplateDefaultDesign = {
  accentColor: '#0F172A',
  fontFamily: 'Merriweather',
  fontScale: 1.05,
  lineHeight: 1.6,
  sectionGap: 20,
};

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

  it('TC-TPL-008: applies template defaultDesign on brand-new unmodified CV while preserving content and layout', () => {
    const store = useCvBuilderStore.getState();
    store.updatePersonal({ fullName: 'Maya Lin', headline: 'Staff Engineer' });
    store.updateSummary('Deterministic A4 typesetting.');
    store.reorderSections(1, 2);
    store.toggleSectionVisibility('references');
    const expectedOrder = [...useCvBuilderStore.getState().getActiveDraft().design.sectionOrder];
    const expectedHidden = [...useCvBuilderStore.getState().getActiveDraft().design.hiddenSections];

    store.applyTemplateSelection('classic-minimal', CLASSIC_DEFAULT_DESIGN);
    let active = useCvBuilderStore.getState().getActiveDraft();
    expect(active.templateSlug).toBe('classic-minimal');
    expect(active.hasCustomDesign).toBe(false);
    expect(active.design).toMatchObject(CLASSIC_DEFAULT_DESIGN);
    expect(active.design.sectionOrder).toEqual(expectedOrder);
    expect(active.design.hiddenSections).toEqual(expectedHidden);
    expect(active.content.personal.fullName).toBe('Maya Lin');
    expect(active.content.summary).toBe('Deterministic A4 typesetting.');

    store.applyTemplateSelection('executive-serif', EXECUTIVE_DEFAULT_DESIGN);
    active = useCvBuilderStore.getState().getActiveDraft();
    expect(active.templateSlug).toBe('executive-serif');
    expect(active.hasCustomDesign).toBe(false);
    expect(active.design).toMatchObject(EXECUTIVE_DEFAULT_DESIGN);
    expect(active.design.sectionOrder).toEqual(expectedOrder);
    expect(active.design.hiddenSections).toEqual(expectedHidden);
    expect(active.content.personal.fullName).toBe('Maya Lin');
  });

  it('TC-TPL-009: preserves customized design when switching templates with strict per-CV isolation', () => {
    const store = useCvBuilderStore.getState();
    const firstId = store.getActiveDraft().id;
    store.updatePersonal({ fullName: 'Kasun Perera' });
    store.updateDesign({ accentColor: '#DC2626', fontFamily: 'Playfair Display', fontScale: 1.15 });

    store.applyTemplateSelection('executive-serif', EXECUTIVE_DEFAULT_DESIGN);
    const customized = useCvBuilderStore.getState().getActiveDraft();
    expect(customized.templateSlug).toBe('executive-serif');
    expect(customized.hasCustomDesign).toBe(true);
    expect(customized.design).toMatchObject({
      accentColor: '#DC2626',
      fontFamily: 'Playfair Display',
      fontScale: 1.15,
    });
    expect(customized.content.personal.fullName).toBe('Kasun Perera');

    // A second fresh CV draft remains unaffected and still receives template defaults
    const secondId = store.createDraft('Fresh Second CV');
    expect(useCvBuilderStore.getState().getActiveDraft().hasCustomDesign).toBe(false);
    store.applyTemplateSelection('executive-serif', EXECUTIVE_DEFAULT_DESIGN);
    const second = useCvBuilderStore.getState().getActiveDraft();
    expect(second.id).toBe(secondId);
    expect(second.design).toMatchObject(EXECUTIVE_DEFAULT_DESIGN);
    expect(second.hasCustomDesign).toBe(false);

    // Duplicating customized CV copies hasCustomDesign independently; reset clears it
    const copyId = store.duplicateDraft(firstId);
    expect(useCvBuilderStore.getState().drafts.find((d) => d.id === copyId)?.hasCustomDesign).toBe(
      true,
    );
    store.resetActiveDraft();
    expect(useCvBuilderStore.getState().getActiveDraft().hasCustomDesign).toBe(false);
  });

  it('clears templateSlug via applyTemplateSelection(null) without altering design or hasCustomDesign', () => {
    const store = useCvBuilderStore.getState();
    store.updateDesign({ accentColor: '#059669', fontFamily: 'Merriweather' });
    store.applyTemplateSelection('classic-minimal', CLASSIC_DEFAULT_DESIGN);
    const beforeClear = useCvBuilderStore.getState().getActiveDraft();

    store.applyTemplateSelection(null);
    const afterClear = useCvBuilderStore.getState().getActiveDraft();
    expect(afterClear.templateSlug).toBeNull();
    expect(afterClear.hasCustomDesign).toBe(true);
    expect(afterClear.design).toEqual(beforeClear.design);
  });

  it('derives cloud CV hasCustomDesign cleanly and preserves in-memory flag on same-timestamp upsert', () => {
    const store = useCvBuilderStore.getState();
    const now = '2026-04-01T10:00:00.000Z';
    const baseDoc: CvDocument = {
      id: '65f000000000000000000010',
      userId: '65f000000000000000000099',
      title: 'Existing Cloud CV',
      templateSlug: 'classic-minimal',
      design: { ...createDefaultCvDesign(), accentColor: '#7C3AED' },
      content: store.getActiveDraft().content,
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };

    expect(isDefaultTypographyDesign({ ...createDefaultCvDesign(), accentColor: ' #2563eb ' })).toBe(true);
    expect(cvDocumentToDraft(baseDoc).hasCustomDesign).toBe(true);

    store.hydrateServerDrafts([baseDoc]);
    store.applyTemplateSelection('executive-serif', EXECUTIVE_DEFAULT_DESIGN);
    expect(useCvBuilderStore.getState().getActiveDraft().design.accentColor).toBe('#7C3AED');

    const freshCloudDoc: CvDocument = {
      ...baseDoc,
      id: '65f000000000000000000011',
      title: 'Brand-New Cloud CV',
      templateSlug: null,
      design: createDefaultCvDesign(),
    };
    expect(cvDocumentToDraft(freshCloudDoc).hasCustomDesign).toBe(false);
    store.upsertServerDraft(freshCloudDoc, true);
    store.applyTemplateSelection('executive-serif', EXECUTIVE_DEFAULT_DESIGN);
    expect(useCvBuilderStore.getState().getActiveDraft().design).toMatchObject(EXECUTIVE_DEFAULT_DESIGN);

    // Same id + updatedAt preserves in-memory hasCustomDesign (false) on upsert
    const syncedDoc: CvDocument = {
      ...freshCloudDoc,
      templateSlug: 'executive-serif',
      updatedAt: useCvBuilderStore.getState().getActiveDraft().updatedAt,
    };
    store.upsertServerDraft(syncedDoc, true);
    expect(useCvBuilderStore.getState().getActiveDraft().hasCustomDesign).toBe(false);

    // Newer server updatedAt recomputes via cvDocumentToDraft
    store.upsertServerDraft({ ...syncedDoc, updatedAt: '2026-04-01T11:00:00.000Z' }, true);
    expect(useCvBuilderStore.getState().getActiveDraft().hasCustomDesign).toBe(true);
  });

  it('derives hasCustomDesign safely when hydrating legacy localStorage drafts', () => {
    const cleanLegacy = createNewDraft('Legacy Clean');
    delete cleanLegacy.hasCustomDesign;
    const customColorLegacy = {
      ...createNewDraft('Legacy Custom Color'),
      design: { ...createDefaultCvDesign(), accentColor: '#18181B' },
    };
    delete customColorLegacy.hasCustomDesign;
    const templatedLegacy = { ...createNewDraft('Legacy Templated'), templateSlug: 'classic-minimal' };
    delete templatedLegacy.hasCustomDesign;
    const explicitUnmodified = {
      ...createNewDraft('Explicit Unmodified'),
      templateSlug: 'classic-minimal',
      hasCustomDesign: false,
    };

    const hydrated = hydratePersistedState(
      JSON.stringify({
        drafts: [cleanLegacy, customColorLegacy, templatedLegacy, explicitUnmodified],
        activeDraftId: cleanLegacy.id,
      }),
    );
    expect(hydrated.drafts.map((d) => d.hasCustomDesign)).toEqual([false, true, true, false]);
  });

  it('switches activeTab across content, templates, and design and returns to content on setActiveSection', () => {
    const store = useCvBuilderStore.getState();
    expect(useCvBuilderStore.getState().activeTab).toBe('content');

    store.setActiveTab('templates');
    expect(useCvBuilderStore.getState().activeTab).toBe('templates');

    store.setActiveTab('design');
    expect(useCvBuilderStore.getState().activeTab).toBe('design');

    store.setActiveSection('experience');
    expect(useCvBuilderStore.getState().activeTab).toBe('content');
    expect(useCvBuilderStore.getState().activeSection).toBe('experience');

    store.setActiveTab('templates');
    store.setActiveSection('summary');
    expect(useCvBuilderStore.getState().activeTab).toBe('content');
    expect(useCvBuilderStore.getState().activeSection).toBe('summary');
  });
});
