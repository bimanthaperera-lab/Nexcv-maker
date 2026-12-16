import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CertificationItem,
  type CvContent,
  type CvDesign,
  type CvSectionKey,
  type EducationItem,
  type ExperienceItem,
  type LanguageItem,
  type PersonalInfo,
  type ProjectItem,
  type ReferenceItem,
  type SkillGroup,
} from '@nexcv/shared';
import { create } from 'zustand';
import {
  cloneContentWithFreshIds,
  hydratePersistedState,
  loadInitialState,
  persistState,
  STORAGE_KEY,
} from './persistence';
import {
  createItemId,
  createNewDraft,
  type ActiveTemplateBundle,
  type BuilderEditorTab,
  type StudioCvDraft,
} from './types';

export { hydratePersistedState, STORAGE_KEY };

function clampZoom(zoom: number): number {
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

  getActiveDraft: () => StudioCvDraft;
  selectDraft: (id: string) => void;
  createDraft: (title?: string) => string;
  duplicateDraft: (id: string) => string;
  renameDraft: (id: string, title: string) => void;
  deleteDraft: (id: string) => void;

  setActiveSection: (section: CvSectionKey) => void;
  setActiveTab: (tab: BuilderEditorTab) => void;
  setPreviewZoom: (zoom: number) => void;
  setActiveTemplateBundle: (bundle: ActiveTemplateBundle | null) => void;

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

const initial = loadInitialState();

export const useCvBuilderStore = create<CvBuilderStoreState>((set, get) => {
  const mutateActiveDraft = (updater: (draft: StudioCvDraft) => StudioCvDraft): void => {
    const now = new Date().toISOString();
    set((state) => {
      const nextDrafts = state.drafts.map((draft) =>
        draft.id === state.activeDraftId
          ? { ...updater(draft), updatedAt: now }
          : draft,
      );
      persistState(nextDrafts, state.activeDraftId);
      return { drafts: nextDrafts, lastSavedAt: now };
    });
  };

  const mutateContent = (updater: (content: CvContent) => CvContent): void => {
    mutateActiveDraft((draft) => ({
      ...draft,
      content: updater(draft.content),
    }));
  };

  return {
    drafts: initial.drafts,
    activeDraftId: initial.activeDraftId,
    activeSection: 'personal',
    activeTab: 'content',
    previewZoom: 0.75,
    activeTemplateBundle: null,
    lastSavedAt: null,

    getActiveDraft: () => {
      const { drafts, activeDraftId } = get();
      return drafts.find((draft) => draft.id === activeDraftId) ?? drafts[0]!;
    },

    selectDraft: (id) => {
      set((state) => {
        if (!state.drafts.some((draft) => draft.id === id)) {
          return state;
        }
        persistState(state.drafts, id);
        return { activeDraftId: id };
      });
    },

    createDraft: (title) => {
      const nextDraft = createNewDraft(title);
      set((state) => {
        const nextDrafts = [nextDraft, ...state.drafts];
        persistState(nextDrafts, nextDraft.id);
        return {
          drafts: nextDrafts,
          activeDraftId: nextDraft.id,
          activeSection: 'personal',
          lastSavedAt: nextDraft.updatedAt,
        };
      });
      return nextDraft.id;
    },

    duplicateDraft: (id) => {
      const source = get().drafts.find((draft) => draft.id === id);
      if (!source) {
        return get().createDraft();
      }
      const now = new Date().toISOString();
      const copy: StudioCvDraft = {
        ...structuredClone(source),
        id: createItemId(),
        title: `${source.title} (Copy)`.slice(0, 160),
        content: cloneContentWithFreshIds(source.content),
        createdAt: now,
        updatedAt: now,
      };
      set((state) => {
        const nextDrafts = [copy, ...state.drafts];
        persistState(nextDrafts, copy.id);
        return { drafts: nextDrafts, activeDraftId: copy.id, lastSavedAt: now };
      });
      return copy.id;
    },

    renameDraft: (id, title) => {
      const normalized = title.trim();
      if (!normalized) {
        return;
      }
      const now = new Date().toISOString();
      set((state) => {
        const nextDrafts = state.drafts.map((draft) =>
          draft.id === id ? { ...draft, title: normalized.slice(0, 160), updatedAt: now } : draft,
        );
        persistState(nextDrafts, state.activeDraftId);
        return { drafts: nextDrafts, lastSavedAt: now };
      });
    },

    deleteDraft: (id) => {
      set((state) => {
        const remaining = state.drafts.filter((draft) => draft.id !== id);
        const nextDrafts = remaining.length > 0 ? remaining : [createNewDraft()];
        const nextActiveId =
          state.activeDraftId === id || !nextDrafts.some((d) => d.id === state.activeDraftId)
            ? nextDrafts[0]!.id
            : state.activeDraftId;
        persistState(nextDrafts, nextActiveId);
        return { drafts: nextDrafts, activeDraftId: nextActiveId };
      });
    },

    setActiveSection: (activeSection) => set({ activeSection, activeTab: 'content' }),
    setActiveTab: (activeTab) => set({ activeTab }),
    setPreviewZoom: (zoom) => set({ previewZoom: clampZoom(zoom) }),
    setActiveTemplateBundle: (activeTemplateBundle) => set({ activeTemplateBundle }),

    updateTitle: (title) => {
      const trimmed = title.slice(0, 160);
      mutateActiveDraft((draft) => ({ ...draft, title: trimmed }));
    },

    updatePersonal: (patch) => {
      mutateContent((content) => ({
        ...content,
        personal: { ...content.personal, ...patch },
      }));
    },

    updateSummary: (summary) => {
      mutateContent((content) => ({ ...content, summary }));
    },

    setExperience: (experience) => mutateContent((content) => ({ ...content, experience })),
    setEducation: (education) => mutateContent((content) => ({ ...content, education })),
    setSkills: (skills) => mutateContent((content) => ({ ...content, skills })),
    setProjects: (projects) => mutateContent((content) => ({ ...content, projects })),
    setCertifications: (certifications) =>
      mutateContent((content) => ({ ...content, certifications })),
    setLanguages: (languages) => mutateContent((content) => ({ ...content, languages })),
    setReferences: (references) => mutateContent((content) => ({ ...content, references })),

    updateDesign: (patch) => {
      mutateActiveDraft((draft) => ({
        ...draft,
        design: { ...draft.design, ...patch },
      }));
    },

    reorderSections: (fromIndex, toIndex) => {
      mutateActiveDraft((draft) => {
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
      });
    },

    toggleSectionVisibility: (key) => {
      if (key === 'personal') {
        return;
      }
      mutateActiveDraft((draft) => {
        const hidden = new Set(draft.design.hiddenSections);
        if (hidden.has(key)) {
          hidden.delete(key);
        } else {
          hidden.add(key);
        }
        return {
          ...draft,
          design: { ...draft.design, hiddenSections: Array.from(hidden) },
        };
      });
    },

    resetActiveDraft: () => {
      mutateActiveDraft((draft) => ({
        ...draft,
        design: createDefaultCvDesign(),
        content: createEmptyCvContent(),
      }));
    },
  };
});
