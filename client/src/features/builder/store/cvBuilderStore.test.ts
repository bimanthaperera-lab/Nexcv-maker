// @vitest-environment jsdom
import { createDefaultCvDesign, type CvDocument, type TemplateDefaultDesign } from '@nexcv/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hydratePersistedState, STORAGE_KEY, useCvBuilderStore } from './cvBuilderStore';
import { getGuestPhoto, resetGuestPhotoStoreForTests, saveGuestPhoto } from './guestPhotoStore';
import { persistState } from './persistence';
import { getDraftCompletionPercent, getSectionCompletionCount } from './sectionMeta';
import {
  createItemId,
  createNewDraft,
  cvDocumentToDraft,
  isDefaultTypographyDesign,
} from './types';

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
    window.localStorage.clear();
    resetGuestPhotoStoreForTests();
    vi.restoreAllMocks();
    const fresh = createNewDraft('Initial Draft');
    useCvBuilderStore.setState({
      drafts: [fresh],
      activeDraftId: fresh.id,
      activeSection: 'personal',
      activeTab: 'content',
      previewZoom: 0.75,
      activeTemplateBundle: null,
      lastSavedAt: null,
      syncStatus: 'local',
      editRevision: 0,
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

    // Deleting the last remaining draft leaves the local workspace cleanly empty
    store.deleteDraft(firstId);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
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
    window.localStorage.clear();
    store.selectDraft('65f000000000000000000001');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    store.hydrateServerDrafts([]);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(useCvBuilderStore.getState().syncStatus).toBe('local');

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

  it('TC-FIX-003: persists empty local draft state on last delete and stays empty after reload', () => {
    const store = useCvBuilderStore.getState();
    const onlyId = store.getActiveDraft().id;

    store.deleteDraft(onlyId);

    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).toBe(JSON.stringify({ drafts: [], activeDraftId: '' }));

    const reloaded = hydratePersistedState(raw);
    expect(reloaded).toEqual({ drafts: [], activeDraftId: '' });

    // Brand-new visitor (null storage) still receives 1 starter draft
    const firstVisit = hydratePersistedState(null);
    expect(firstVisit.drafts).toHaveLength(1);
    expect(firstVisit.activeDraftId).toBe(firstVisit.drafts[0]?.id);

    // Corrupt non-empty payload where every entry fails schema recovers with 1 starter draft
    const corrupt = hydratePersistedState(JSON.stringify({ drafts: [{ broken: true }], activeDraftId: 'x' }));
    expect(corrupt.drafts).toHaveLength(1);
    expect(corrupt.activeDraftId).toBe(corrupt.drafts[0]?.id);
  });

  it('TC-FIX-003: returns referentially stable fallback from getActiveDraft and no-ops mutations when empty', () => {
    const store = useCvBuilderStore.getState();
    store.deleteDraft(store.getActiveDraft().id);

    const fallbackA = useCvBuilderStore.getState().getActiveDraft();
    const fallbackB = useCvBuilderStore.getState().getActiveDraft();
    expect(fallbackA).toBe(fallbackB);
    expect(fallbackA.title).toBe('Untitled Resume');

    const revisionBefore = useCvBuilderStore.getState().editRevision;
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    store.updateTitle('Should Not Mutate');
    store.updatePersonal({ fullName: 'Ghost User' });
    store.updateDesign({ accentColor: '#DC2626' });

    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().editRevision).toBe(revisionBefore);
    expect(useCvBuilderStore.getState().getActiveDraft()).toBe(fallbackA);
    expect(useCvBuilderStore.getState().getActiveDraft().title).toBe('Untitled Resume');
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('TC-FIX-003: removeServerDraft clears last server draft without spawning local draft or wiping guest storage', () => {
    const guestDraft = createNewDraft('Guest Local Draft');
    const guestRaw = JSON.stringify({ drafts: [guestDraft], activeDraftId: guestDraft.id });
    window.localStorage.setItem(STORAGE_KEY, guestRaw);

    const store = useCvBuilderStore.getState();
    const now = '2026-04-01T10:00:00.000Z';
    const serverDoc: CvDocument = {
      id: '65f000000000000000000020',
      userId: '65f000000000000000000099',
      title: 'Cloud Only Resume',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: store.getActiveDraft().content,
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };

    store.hydrateServerDrafts([serverDoc]);
    persistState(useCvBuilderStore.getState().drafts, serverDoc.id);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);

    store.removeServerDraft(serverDoc.id);
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);
  });

  it('TC-FIX-002: hydrateServerDrafts preserves pending draft edits and syncStatus while updating non-pending drafts', () => {
    const store = useCvBuilderStore.getState();
    const now = '2026-04-01T10:00:00.000Z';
    const docA: CvDocument = {
      id: '65f000000000000000000031',
      userId: '65f000000000000000000099',
      title: 'Resume A',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: store.getActiveDraft().content,
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };
    const docB: CvDocument = {
      ...docA,
      id: '65f000000000000000000032',
      title: 'Resume B',
    };
    const docC: CvDocument = {
      ...docA,
      id: '65f000000000000000000033',
      title: 'Pending New Resume C',
    };

    store.hydrateServerDrafts([docA, docB, docC]);
    store.selectDraft(docA.id);
    store.updatePersonal({ fullName: 'Unsaved Local Edit' });
    store.setSyncStatus('saving');

    // Stale server response arrives with old docA, updated docB, and missing docC
    const staleDocA: CvDocument = { ...docA, title: 'Stale Server A' };
    const freshDocB: CvDocument = { ...docB, title: 'Updated Server B' };
    store.hydrateServerDrafts([staleDocA, freshDocB], {
      preserveDraftIds: new Set([docA.id, docC.id]),
    });

    const state = useCvBuilderStore.getState();
    expect(state.syncStatus).toBe('saving');
    expect(state.activeDraftId).toBe(docA.id);
    expect(state.drafts.map((d) => d.id)).toEqual([docC.id, docA.id, docB.id]);
    expect(state.drafts.find((d) => d.id === docA.id)?.content.personal.fullName).toBe(
      'Unsaved Local Edit',
    );
    expect(state.drafts.find((d) => d.id === docB.id)?.title).toBe('Updated Server B');
  });

  it('TC-FIX-002: upsertServerDraft repairs dangling activeDraftId when select is false', () => {
    const store = useCvBuilderStore.getState();
    const now = '2026-04-01T10:00:00.000Z';
    const docA: CvDocument = {
      id: '65f000000000000000000041',
      userId: '65f000000000000000000099',
      title: 'First Cloud Draft',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: store.getActiveDraft().content,
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };
    const docB: CvDocument = { ...docA, id: '65f000000000000000000042', title: 'Second Cloud Draft' };

    store.hydrateServerDrafts([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');

    // Empty/dangling activeDraftId is repaired even when select=false
    store.upsertServerDraft(docA, false);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(docA.id);

    // Valid existing activeDraftId is preserved when select=false
    store.upsertServerDraft(docB, false);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(docA.id);
  });

  it('TC-FIX-004: cross-tab StorageEvent syncs guest drafts without bumping editRevision and ignores server-backed mode', () => {
    const store = useCvBuilderStore.getState();
    const initialRevision = useCvBuilderStore.getState().editRevision;
    const remoteDraft = createNewDraft('Edited In Tab B');
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    // Unrelated storage key is ignored
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'unrelated_key',
        newValue: JSON.stringify({ drafts: [], activeDraftId: '' }),
      }),
    );
    expect(useCvBuilderStore.getState().drafts).toHaveLength(1);

    // Guest update from another tab hydrates store without bumping editRevision or re-persisting
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify({ drafts: [remoteDraft], activeDraftId: remoteDraft.id }),
      }),
    );
    expect(useCvBuilderStore.getState().drafts.map((d) => d.title)).toEqual(['Edited In Tab B']);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(remoteDraft.id);
    expect(useCvBuilderStore.getState().editRevision).toBe(initialRevision);
    expect(setItemSpy).not.toHaveBeenCalled();

    // Empty delete from another tab empties this tab too
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify({ drafts: [], activeDraftId: '' }),
      }),
    );
    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(useCvBuilderStore.getState().editRevision).toBe(initialRevision);

    // Server-backed store ignores guest StorageEvents
    const now = '2026-04-01T10:00:00.000Z';
    const serverDoc: CvDocument = {
      id: '65f000000000000000000051',
      userId: '65f000000000000000000099',
      title: 'Authenticated Cloud Resume',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: remoteDraft.content,
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };
    store.hydrateServerDrafts([serverDoc]);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: STORAGE_KEY,
        newValue: JSON.stringify({ drafts: [remoteDraft], activeDraftId: remoteDraft.id }),
      }),
    );
    expect(useCvBuilderStore.getState().drafts).toHaveLength(1);
    expect(useCvBuilderStore.getState().drafts[0]?.id).toBe(serverDoc.id);
    expect(useCvBuilderStore.getState().drafts[0]?.isServerBacked).toBe(true);
  });

  it('TC-BLD-001: purgeLocalDrafts strips guest drafts without touching localStorage while preserving cloud drafts', () => {
    const guestDraft = createNewDraft('Guest Draft');
    const guestRaw = JSON.stringify({ drafts: [guestDraft], activeDraftId: guestDraft.id });
    window.localStorage.setItem(STORAGE_KEY, guestRaw);

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const sampleBundle = { slug: 'classic', name: 'Classic', html: '<div/>', css: '', version: '1' };

    // Case 1: only guest draft active -> empties store & clears template bundle
    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: sampleBundle,
      lastSavedAt: '2026-04-01T10:00:00.000Z',
      syncStatus: 'saved',
    });
    useCvBuilderStore.getState().purgeLocalDrafts();

    expect(useCvBuilderStore.getState().drafts).toEqual([]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe('');
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    expect(useCvBuilderStore.getState().lastSavedAt).toBeNull();
    expect(useCvBuilderStore.getState().syncStatus).toBe('local');
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);

    // Case 2: active guest draft + remaining server draft -> promotes server draft & clears bundle
    const serverDraft = cvDocumentToDraft({
      id: '65f000000000000000000061',
      userId: 'user-1',
      title: 'Cloud Resume',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: guestDraft.content,
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });
    useCvBuilderStore.setState({
      drafts: [guestDraft, serverDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: sampleBundle,
      lastSavedAt: '2026-04-01T10:00:00.000Z',
      syncStatus: 'saved',
    });
    useCvBuilderStore.getState().purgeLocalDrafts();

    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([serverDraft.id]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(serverDraft.id);
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBeNull();
    expect(useCvBuilderStore.getState().lastSavedAt).toBeNull();
    expect(useCvBuilderStore.getState().syncStatus).toBe('saved');

    // Case 3: server draft already active -> preserves activeDraftId & bundle while stripping guest
    useCvBuilderStore.setState({
      drafts: [guestDraft, serverDraft],
      activeDraftId: serverDraft.id,
      activeTemplateBundle: sampleBundle,
      lastSavedAt: '2026-04-01T10:00:00.000Z',
      syncStatus: 'saved',
    });
    useCvBuilderStore.getState().purgeLocalDrafts();
    expect(useCvBuilderStore.getState().drafts.map((d) => d.id)).toEqual([serverDraft.id]);
    expect(useCvBuilderStore.getState().activeDraftId).toBe(serverDraft.id);
    expect(useCvBuilderStore.getState().activeTemplateBundle).toBe(sampleBundle);
    expect(useCvBuilderStore.getState().lastSavedAt).toBe('2026-04-01T10:00:00.000Z');
  });

  it('TC-BLD-002: clearForAuthenticatedSession empties in-memory drafts without touching guest localStorage', () => {
    const guestDraft = createNewDraft('Guest Storage Draft');
    const guestRaw = JSON.stringify({ drafts: [guestDraft], activeDraftId: guestDraft.id });
    window.localStorage.setItem(STORAGE_KEY, guestRaw);
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    useCvBuilderStore.setState({
      drafts: [guestDraft],
      activeDraftId: guestDraft.id,
      activeTemplateBundle: { slug: 'a', name: 'A', html: '', css: '', version: '1' },
      syncStatus: 'saved',
      lastSavedAt: '2026-04-01T10:00:00.000Z',
    });

    useCvBuilderStore.getState().clearForAuthenticatedSession();

    const state = useCvBuilderStore.getState();
    expect(state.drafts).toEqual([]);
    expect(state.activeDraftId).toBe('');
    expect(state.activeTemplateBundle).toBeNull();
    expect(state.syncStatus).toBe('local');
    expect(state.lastSavedAt).toBeNull();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(guestRaw);
  });

  it('hydrateLocalDrafts strips isServerBacked, restores preferredActiveId with fallback, resets bundle/syncStatus, and preserves localStorage', () => {
    const draftA = {
      ...createNewDraft('Local Resume A'),
      id: 'local-a',
      updatedAt: '2026-04-02T09:00:00.000Z',
      isServerBacked: true,
    };
    const draftB = {
      ...createNewDraft('Local Resume B'),
      id: 'local-b',
      updatedAt: '2026-04-03T12:30:00.000Z',
      isServerBacked: true,
    };
    const existingStorage = JSON.stringify({ drafts: [createNewDraft('Untouched Raw')], activeDraftId: 'raw-1' });
    window.localStorage.setItem(STORAGE_KEY, existingStorage);
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    useCvBuilderStore.setState({
      activeTemplateBundle: { slug: 'classic', name: 'Classic', html: '<div/>', css: '', version: '1' },
      syncStatus: 'saved',
      lastSavedAt: '2026-04-01T00:00:00.000Z',
    });

    useCvBuilderStore.getState().hydrateLocalDrafts([draftA, draftB], draftB.id);

    let state = useCvBuilderStore.getState();
    expect(state.drafts.map((d) => d.id)).toEqual(['local-a', 'local-b']);
    expect(state.drafts.every((d) => d.isServerBacked === undefined && !('isServerBacked' in d))).toBe(true);
    expect(state.activeDraftId).toBe('local-b');
    expect(state.activeTemplateBundle).toBeNull();
    expect(state.syncStatus).toBe('local');
    expect(state.lastSavedAt).toBe('2026-04-03T12:30:00.000Z');
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(existingStorage);

    // Falls back to first draft when preferredActiveId does not match
    useCvBuilderStore.getState().hydrateLocalDrafts([draftA, draftB], 'non-existent');
    state = useCvBuilderStore.getState();
    expect(state.activeDraftId).toBe('local-a');
    expect(state.lastSavedAt).toBe('2026-04-02T09:00:00.000Z');
    expect(setItemSpy).not.toHaveBeenCalled();

    // Empty input clears state safely without touching storage
    useCvBuilderStore.getState().hydrateLocalDrafts([]);
    state = useCvBuilderStore.getState();
    expect(state.drafts).toEqual([]);
    expect(state.activeDraftId).toBe('');
    expect(state.lastSavedAt).toBeNull();
    expect(state.syncStatus).toBe('local');
    expect(setItemSpy).not.toHaveBeenCalled();

    // Subsequent edit on hydrated local draft persists to STORAGE_KEY
    useCvBuilderStore.getState().hydrateLocalDrafts([draftA], draftA.id);
    useCvBuilderStore.getState().updatePersonal({ fullName: 'Edited Local User' });
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    const persisted = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      drafts: Array<{ id: string; content: { personal: { fullName: string } }; isServerBacked?: boolean }>;
      activeDraftId: string;
    };
    expect(persisted.activeDraftId).toBe('local-a');
    expect(persisted.drafts[0]?.content.personal.fullName).toBe('Edited Local User');
    expect(persisted.drafts[0]?.isServerBacked).toBeUndefined();
  });

  it('resetToLocalDrafts and clearForAuthenticatedSession reset workspace UI state (activeSection, activeTab, previewZoom)', () => {
    const store = useCvBuilderStore.getState();
    store.setActiveSection('experience');
    store.setActiveTab('design');
    store.setPreviewZoom(1.1);

    expect(useCvBuilderStore.getState().activeSection).toBe('experience');
    expect(useCvBuilderStore.getState().activeTab).toBe('design');
    expect(useCvBuilderStore.getState().previewZoom).toBe(1.1);

    store.resetToLocalDrafts();
    let state = useCvBuilderStore.getState();
    expect(state.activeSection).toBe('personal');
    expect(state.activeTab).toBe('content');
    expect(state.previewZoom).toBe(0.75);

    store.setActiveSection('skills');
    store.setActiveTab('templates');
    store.setPreviewZoom(0.6);

    store.clearForAuthenticatedSession();
    state = useCvBuilderStore.getState();
    expect(state.activeSection).toBe('personal');
    expect(state.activeTab).toBe('content');
    expect(state.previewZoom).toBe(0.75);
  });

  it('createDraft strips leftover isServerBacked drafts so guest drafts never coexist with server drafts', () => {
    const serverDraft = cvDocumentToDraft({
      id: '65f000000000000000000077',
      userId: 'user-1',
      title: 'Leftover Server CV',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: useCvBuilderStore.getState().getActiveDraft().content,
      isPublic: false,
      shareSlug: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });
    const localDraft = createNewDraft('Existing Guest Draft');

    useCvBuilderStore.setState({
      drafts: [serverDraft, localDraft],
      activeDraftId: serverDraft.id,
      syncStatus: 'saved',
    });

    const newId = useCvBuilderStore.getState().createDraft('Untitled Resume');
    const state = useCvBuilderStore.getState();

    expect(state.activeDraftId).toBe(newId);
    expect(state.drafts.some((d) => d.isServerBacked)).toBe(false);
    expect(state.drafts.map((d) => d.id)).toEqual([newId, localDraft.id]);
  });

  it('setDraftHasLocalPhoto persists hasLocalPhoto without touching photoUrl and ignores server drafts', () => {
    const store = useCvBuilderStore.getState();
    const draftId = store.getActiveDraft().id;
    expect(store.getActiveDraft().content.personal.photoUrl).toBe('');

    store.setDraftHasLocalPhoto(draftId, true);
    let active = useCvBuilderStore.getState().getActiveDraft();
    expect(active.hasLocalPhoto).toBe(true);
    expect(active.content.personal.photoUrl).toBe('');
    expect(useCvBuilderStore.getState().lastSavedAt).toBe(active.updatedAt);

    const hydratedTrue = hydratePersistedState(window.localStorage.getItem(STORAGE_KEY));
    expect(hydratedTrue.drafts[0]?.hasLocalPhoto).toBe(true);

    store.setDraftHasLocalPhoto(draftId, false);
    active = useCvBuilderStore.getState().getActiveDraft();
    expect('hasLocalPhoto' in active).toBe(false);
    expect(active.content.personal.photoUrl).toBe('');

    const hydratedFalse = hydratePersistedState(window.localStorage.getItem(STORAGE_KEY));
    expect('hasLocalPhoto' in (hydratedFalse.drafts[0] ?? {})).toBe(false);

    // Server-backed drafts are ignored without persisting
    const now = '2026-04-01T10:00:00.000Z';
    const serverDoc: CvDocument = {
      id: '65f000000000000000000088',
      userId: 'user-1',
      title: 'Server Resume',
      templateSlug: null,
      design: createDefaultCvDesign(),
      content: active.content,
      isPublic: false,
      shareSlug: null,
      createdAt: now,
      updatedAt: now,
    };
    store.hydrateServerDrafts([serverDoc]);
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    store.setDraftHasLocalPhoto(serverDoc.id, true);
    expect('hasLocalPhoto' in useCvBuilderStore.getState().getActiveDraft()).toBe(false);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('duplicateDraft clones guest photo, deleteDraft removes it, and resetActiveDraft clears hasLocalPhoto and removes it', async () => {
    const store = useCvBuilderStore.getState();
    const sourceId = store.getActiveDraft().id;
    const pngFile = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
      'avatar.png',
      { type: 'image/png' },
    );
    const saved = await saveGuestPhoto(sourceId, pngFile);
    store.setDraftHasLocalPhoto(sourceId, true);

    const copyId = store.duplicateDraft(sourceId);
    const copy = useCvBuilderStore.getState().drafts.find((d) => d.id === copyId);
    expect(copy?.hasLocalPhoto).toBe(true);
    await vi.waitFor(async () => {
      const cloned = await getGuestPhoto(copyId);
      expect(cloned?.dataUrl).toBe(saved.dataUrl);
      expect(cloned?.draftId).toBe(copyId);
    });

    // resetActiveDraft clears hasLocalPhoto and removes guest photo for active copy
    store.resetActiveDraft();
    const resetDraft = useCvBuilderStore.getState().getActiveDraft();
    expect(resetDraft.id).toBe(copyId);
    expect('hasLocalPhoto' in resetDraft).toBe(false);
    await vi.waitFor(async () => {
      expect(await getGuestPhoto(copyId)).toBeNull();
    });

    // deleteDraft removes guest photo for deleted source draft
    expect(await getGuestPhoto(sourceId)).not.toBeNull();
    store.deleteDraft(sourceId);
    await vi.waitFor(async () => {
      expect(await getGuestPhoto(sourceId)).toBeNull();
    });
  });
});
