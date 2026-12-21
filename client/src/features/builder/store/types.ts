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

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return 0.75;
  }
  return Math.min(1.25, Math.max(0.5, Math.round(zoom * 100) / 100));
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

  hydrateServerDrafts: (docs: CvDocument[]) => void;
  upsertServerDraft: (doc: CvDocument, select?: boolean) => void;
  removeServerDraft: (id: string) => void;
  resetToLocalDrafts: () => void;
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
