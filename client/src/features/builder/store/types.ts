import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CertificationItem,
  type CvContent,
  type CvDesign,
  type CvDocument,
  type CvSectionKey,
  type EducationItem,
  type ExperienceItem,
  type LanguageItem,
  type PersonalInfo,
  type ProjectItem,
  type ReferenceItem,
  type SkillGroup,
  type TemplateDefaultDesign,
} from '@nexcv/shared';

export type SyncStatus = 'local' | 'saving' | 'saved' | 'error';

export interface StudioCvDraft {
  id: string;
  title: string;
  templateSlug: string | null;
  design: CvDesign;
  content: CvContent;
  createdAt: string;
  updatedAt: string;
  isServerBacked?: boolean;
  hasCustomDesign?: boolean;
  hasLocalPhoto?: boolean;
}

export function isDefaultTypographyDesign(design: CvDesign): boolean {
  const defaults = createDefaultCvDesign();
  return (
    design.accentColor.trim().toLowerCase() === defaults.accentColor.trim().toLowerCase() &&
    design.fontFamily === defaults.fontFamily &&
    design.fontScale === defaults.fontScale &&
    design.lineHeight === defaults.lineHeight &&
    design.sectionGap === defaults.sectionGap
  );
}

export function cvDocumentToDraft(doc: CvDocument): StudioCvDraft {
  return {
    id: doc.id,
    title: doc.title,
    templateSlug: doc.templateSlug,
    design: doc.design,
    content: doc.content,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    isServerBacked: true,
    hasCustomDesign: !isDefaultTypographyDesign(doc.design) || doc.templateSlug !== null,
  };
}

export type BuilderEditorTab = 'content' | 'templates' | 'design';

export interface ActiveTemplateBundle {
  slug: string;
  name: string;
  html: string;
  css: string;
  version: string;
}

let fallbackCounter = 0;

export function createItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  fallbackCounter += 1;
  return `item-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}

export function createNewDraft(title = 'Untitled Resume'): StudioCvDraft {
  const now = new Date().toISOString();
  const normalizedTitle = title.trim() || 'Untitled Resume';
  return {
    id: createItemId(),
    title: normalizedTitle,
    templateSlug: null,
    design: createDefaultCvDesign(),
    content: createEmptyCvContent(),
    createdAt: now,
    updatedAt: now,
    hasCustomDesign: false,
  };
}

export function stripGuestLocalDrafts(
  drafts: StudioCvDraft[],
  activeDraftId: string,
  syncStatus: SyncStatus,
): Partial<CvBuilderStoreState> | null {
  const remaining = drafts.filter((d) => Boolean(d.isServerBacked));
  if (!remaining.some((d) => d.id === activeDraftId) || remaining.length === 0) {
    return {
      drafts: remaining,
      activeDraftId: remaining[0]?.id ?? '',
      activeTemplateBundle: null,
      lastSavedAt: null,
      syncStatus: remaining.length === 0 ? 'local' : syncStatus,
    };
  }
  return remaining.length === drafts.length ? null : { drafts: remaining };
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return 0.75;
  }
  return Math.min(1.25, Math.max(0.5, Math.round(zoom * 100) / 100));
}

export interface HydrateServerDraftsOptions {
  preserveDraftIds?: ReadonlySet<string>;
}

export function mergeServerDrafts(
  currentDrafts: StudioCvDraft[],
  docs: CvDocument[],
  options?: HydrateServerDraftsOptions,
): { merged: StudioCvDraft[]; keptPreserved: boolean } {
  const converted = docs.map(cvDocumentToDraft);
  const preserveIds = options?.preserveDraftIds;
  if (!preserveIds || preserveIds.size === 0) {
    return { merged: converted, keptPreserved: false };
  }

  const preservedMap = new Map<string, StudioCvDraft>();
  for (const draft of currentDrafts) {
    if (draft.isServerBacked && preserveIds.has(draft.id)) {
      preservedMap.set(draft.id, draft);
    }
  }
  if (preservedMap.size === 0) {
    return { merged: converted, keptPreserved: false };
  }

  const seenIds = new Set<string>();
  const replaced = converted.map((draft) => {
    seenIds.add(draft.id);
    return preservedMap.get(draft.id) ?? draft;
  });

  const missingPreserved: StudioCvDraft[] = [];
  for (const [id, draft] of preservedMap) {
    if (!seenIds.has(id)) {
      missingPreserved.push(draft);
    }
  }

  return { merged: [...missingPreserved, ...replaced], keptPreserved: true };
}

export function applyTemplateToDraft(
  draft: StudioCvDraft,
  templateSlug: string | null,
  defaultDesign?: TemplateDefaultDesign,
): StudioCvDraft {
  if (templateSlug === null) {
    return { ...draft, templateSlug: null };
  }
  if (!draft.hasCustomDesign && defaultDesign) {
    return {
      ...draft,
      templateSlug,
      hasCustomDesign: false,
      design: {
        ...draft.design,
        accentColor: defaultDesign.accentColor,
        fontFamily: defaultDesign.fontFamily,
        fontScale: defaultDesign.fontScale,
        lineHeight: defaultDesign.lineHeight,
        sectionGap: defaultDesign.sectionGap,
      },
    };
  }
  return { ...draft, templateSlug };
}

export function reorderDraftSections(
  draft: StudioCvDraft,
  fromIndex: number,
  toIndex: number,
): StudioCvDraft {
  const order = [...draft.design.sectionOrder];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= order.length ||
    toIndex >= order.length ||
    fromIndex === toIndex
  ) {
    return draft;
  }
  const [moved] = order.splice(fromIndex, 1);
  if (!moved || moved === 'personal' || toIndex === 0) {
    return draft;
  }
  order.splice(toIndex, 0, moved);
  return {
    ...draft,
    design: { ...draft.design, sectionOrder: order },
  };
}

export interface CvBuilderStoreState {
  drafts: StudioCvDraft[];
  activeDraftId: string;
  activeSection: CvSectionKey;
  activeTab: BuilderEditorTab;
  previewZoom: number;
  activeTemplateBundle: ActiveTemplateBundle | null;
  lastSavedAt: string | null;
  syncStatus: SyncStatus;
  editRevision: number;

  getActiveDraft: () => StudioCvDraft;
  selectDraft: (id: string) => void;
  createDraft: (title?: string) => string;
  duplicateDraft: (id: string) => string;
  renameDraft: (id: string, title: string) => void;
  deleteDraft: (id: string) => void;
  setDraftHasLocalPhoto: (draftId: string, hasLocalPhoto: boolean) => void;

  hydrateServerDrafts: (docs: CvDocument[], options?: HydrateServerDraftsOptions) => void;
  hydrateLocalDrafts: (drafts: StudioCvDraft[], preferredActiveId?: string) => void;
  upsertServerDraft: (doc: CvDocument, select?: boolean) => void;
  removeServerDraft: (id: string) => void;
  resetToLocalDrafts: () => void;
  purgeLocalDrafts: () => void;
  clearForAuthenticatedSession: () => void;
  syncFromStorage: (raw: string | null) => void;
  setSyncStatus: (status: SyncStatus) => void;

  setActiveSection: (section: CvSectionKey) => void;
  setActiveTab: (tab: BuilderEditorTab) => void;
  setPreviewZoom: (zoom: number) => void;
  setActiveTemplateBundle: (bundle: ActiveTemplateBundle | null) => void;
  setTemplateSlug: (slug: string | null) => void;
  applyTemplateSelection: (slug: string | null, defaultDesign?: TemplateDefaultDesign) => void;

  updateTitle: (title: string) => void;
  updatePersonal: (patch: Partial<PersonalInfo>) => void;
  updateSummary: (summary: string) => void;
  setExperience: (items: ExperienceItem[]) => void;
  setEducation: (items: EducationItem[]) => void;
  setSkills: (items: SkillGroup[]) => void;
  setProjects: (items: ProjectItem[]) => void;
  setCertifications: (items: CertificationItem[]) => void;
  setLanguages: (items: LanguageItem[]) => void;
  setReferences: (items: ReferenceItem[]) => void;

  updateDesign: (patch: Partial<CvDesign>) => void;
  reorderSections: (fromIndex: number, toIndex: number) => void;
  toggleSectionVisibility: (key: CvSectionKey) => void;
  resetActiveDraft: () => void;
}
