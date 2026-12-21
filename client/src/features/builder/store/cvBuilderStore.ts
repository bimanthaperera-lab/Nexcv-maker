import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvContent,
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
  clampZoom,
  createItemId,
  createNewDraft,
  cvDocumentToDraft,
  isDefaultTypographyDesign,
  type CvBuilderStoreState,
  type StudioCvDraft,
} from './types';

export { hydratePersistedState, STORAGE_KEY };
export type { CvBuilderStoreState };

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
      const localDrafts = nextDrafts.filter((draft) => !draft.isServerBacked);
      if (localDrafts.length > 0) {
        const localActiveId = localDrafts.some((d) => d.id === state.activeDraftId)
          ? state.activeDraftId
          : localDrafts[0]!.id;
        persistState(localDrafts, localActiveId);
      }
      return {
        drafts: nextDrafts,
        lastSavedAt: now,
        editRevision: state.editRevision + 1,
      };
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
    syncStatus: 'local',
    editRevision: 0,

    getActiveDraft: () => {
      const { drafts, activeDraftId } = get();
      return drafts.find((draft) => draft.id === activeDraftId) ?? drafts[0]!;
    },

    selectDraft: (id) => {
      set((state) => {
        const target = state.drafts.find((draft) => draft.id === id);
        if (!target) {
          return state;
        }
        if (!target.isServerBacked) {
          persistState(state.drafts, id);
        }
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
        hasCustomDesign:
          source.hasCustomDesign ?? !isDefaultTypographyDesign(source.design),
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

    hydrateServerDrafts: (docs) => {
      const converted = docs.map(cvDocumentToDraft);
      set((state) => {
        if (converted.length === 0) {
          const fresh = createNewDraft('Software Engineer Resume');
          return {
            drafts: [fresh],
            activeDraftId: fresh.id,
            syncStatus: 'local',
          };
        }
        const activeExists = converted.some((d) => d.id === state.activeDraftId);
        const nextActiveId = activeExists ? state.activeDraftId : converted[0]!.id;
        return {
          drafts: converted,
          activeDraftId: nextActiveId,
          syncStatus: 'saved',
        };
      });
    },

    upsertServerDraft: (doc, select = false) => {
      const converted = cvDocumentToDraft(doc);
      set((state) => {
        const serverOnly = state.drafts.filter((d) => d.isServerBacked);
        const existing = state.drafts.find((d) => d.id === converted.id);
        const merged: StudioCvDraft =
          existing &&
          existing.updatedAt === converted.updatedAt &&
          existing.hasCustomDesign !== undefined
            ? { ...converted, hasCustomDesign: existing.hasCustomDesign }
            : converted;
        const exists = serverOnly.some((d) => d.id === merged.id);
        const nextDrafts = exists
          ? serverOnly.map((d) => (d.id === merged.id ? merged : d))
          : [merged, ...serverOnly];
        return {
          drafts: nextDrafts,
          activeDraftId: select ? merged.id : state.activeDraftId,
          syncStatus: 'saved',
          lastSavedAt: merged.updatedAt,
        };
      });
    },

    removeServerDraft: (id) => {
      set((state) => {
        const remaining = state.drafts.filter((d) => d.id !== id);
        const nextDrafts = remaining.length > 0 ? remaining : [createNewDraft()];
        const nextActiveId =
          state.activeDraftId === id || !nextDrafts.some((d) => d.id === state.activeDraftId)
            ? nextDrafts[0]!.id
            : state.activeDraftId;
        return { drafts: nextDrafts, activeDraftId: nextActiveId };
      });
    },

    resetToLocalDrafts: () => {
      const restored = loadInitialState();
      set({
        drafts: restored.drafts,
        activeDraftId: restored.activeDraftId,
        activeTemplateBundle: null,
        syncStatus: 'local',
        lastSavedAt: null,
      });
    },

    setSyncStatus: (syncStatus) => set({ syncStatus }),

    setActiveSection: (activeSection) => set({ activeSection, activeTab: 'content' }),
    setActiveTab: (activeTab) => set({ activeTab }),
    setPreviewZoom: (zoom) => set({ previewZoom: clampZoom(zoom) }),
    setActiveTemplateBundle: (activeTemplateBundle) => set({ activeTemplateBundle }),
    setTemplateSlug: (templateSlug) => {
      mutateActiveDraft((draft) => ({ ...draft, templateSlug }));
    },

    applyTemplateSelection: (templateSlug, defaultDesign) => {
      mutateActiveDraft((draft) => {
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
      });
    },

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
        hasCustomDesign: true,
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
        hasCustomDesign: false,
        design: createDefaultCvDesign(),
        content: createEmptyCvContent(),
      }));
    },
  };
});
