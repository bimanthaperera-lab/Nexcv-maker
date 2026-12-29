import {
  createDefaultCvDesign,
  createEmptyCvContent,
  type CvContent,
} from '@nexcv/shared';
import { create } from 'zustand';
import { duplicateGuestPhoto, removeGuestPhoto } from './guestPhotoStore';
import {
  cloneContentWithFreshIds,
  hydratePersistedState,
  loadInitialState,
  persistState,
  STORAGE_KEY,
} from './persistence';
import {
  applyTemplateToDraft,
  clampZoom,
  createItemId,
  createNewDraft,
  cvDocumentToDraft,
  isDefaultTypographyDesign,
  mergeServerDrafts,
  reorderDraftSections,
  stripGuestLocalDrafts,
  type CvBuilderStoreState,
  type HydrateServerDraftsOptions,
  type StudioCvDraft,
} from './types';

export { hydratePersistedState, STORAGE_KEY };
export type { CvBuilderStoreState, HydrateServerDraftsOptions };

const EMPTY_FALLBACK_DRAFT: StudioCvDraft = createNewDraft('Untitled Resume');
const initial = loadInitialState();

export const useCvBuilderStore = create<CvBuilderStoreState>((set, get) => {
  const mutateActiveDraft = (updater: (draft: StudioCvDraft) => StudioCvDraft): void => {
    const now = new Date().toISOString();
    set((state) => {
      const activeBefore = state.drafts.find((d) => d.id === state.activeDraftId);
      if (!activeBefore) return state;
      const nextDrafts = state.drafts.map((draft) =>
        draft.id === state.activeDraftId ? { ...updater(draft), updatedAt: now } : draft,
      );
      if (!activeBefore.isServerBacked) {
        const localDrafts = nextDrafts.filter((draft) => !draft.isServerBacked);
        if (localDrafts.length > 0) {
          persistState(localDrafts, state.activeDraftId);
        }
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
      return drafts.find((draft) => draft.id === activeDraftId) ?? drafts[0] ?? EMPTY_FALLBACK_DRAFT;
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
        const existingLocal = state.drafts.filter((d) => !d.isServerBacked);
        const nextDrafts = [nextDraft, ...existingLocal];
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
      if (!source.isServerBacked && source.hasLocalPhoto) copy.hasLocalPhoto = true;
      else delete copy.hasLocalPhoto;
      set((state) => {
        const nextDrafts = [copy, ...state.drafts];
        persistState(nextDrafts, copy.id);
        return { drafts: nextDrafts, activeDraftId: copy.id, lastSavedAt: now };
      });
      if (!source.isServerBacked && source.hasLocalPhoto) void duplicateGuestPhoto(source.id, copy.id);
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
      const target = get().drafts.find((draft) => draft.id === id);
      set((state) => {
        const remaining = state.drafts.filter((draft) => draft.id !== id);
        if (remaining.length === 0) {
          persistState([], '');
          return { drafts: [], activeDraftId: '' };
        }
        const nextActiveId =
          state.activeDraftId === id || !remaining.some((d) => d.id === state.activeDraftId)
            ? remaining[0]!.id
            : state.activeDraftId;
        persistState(remaining, nextActiveId);
        return { drafts: remaining, activeDraftId: nextActiveId };
      });
      if (target && !target.isServerBacked) void removeGuestPhoto(id);
    },

    setDraftHasLocalPhoto: (draftId, hasLocalPhoto) => {
      const now = new Date().toISOString();
      set((state) => {
        const target = state.drafts.find((d) => d.id === draftId && !d.isServerBacked);
        if (!target) return state;
        const nextDrafts = state.drafts.map((d) => {
          if (d.id !== draftId) return d;
          const updated: StudioCvDraft = { ...d, updatedAt: now };
          if (hasLocalPhoto) updated.hasLocalPhoto = true;
          else delete updated.hasLocalPhoto;
          return updated;
        });
        persistState(nextDrafts.filter((d) => !d.isServerBacked), state.activeDraftId);
        return { drafts: nextDrafts, lastSavedAt: now };
      });
    },

    hydrateServerDrafts: (docs, options) => {
      set((state) => {
        const { merged, keptPreserved } = mergeServerDrafts(state.drafts, docs, options);
        if (merged.length === 0) {
          return {
            drafts: [],
            activeDraftId: '',
            syncStatus: 'local',
          };
        }
        const activeExists = merged.some((d) => d.id === state.activeDraftId);
        const nextActiveId = activeExists ? state.activeDraftId : merged[0]!.id;
        return {
          drafts: merged,
          activeDraftId: nextActiveId,
          syncStatus: keptPreserved ? state.syncStatus : 'saved',
        };
      });
    },

    hydrateLocalDrafts: (drafts, preferredActiveId) => {
      const cleanDrafts = drafts.map((draft): StudioCvDraft => {
        const copy: StudioCvDraft = { ...draft };
        delete copy.isServerBacked;
        return copy;
      });
      const nextActiveId =
        preferredActiveId && cleanDrafts.some((d) => d.id === preferredActiveId)
          ? preferredActiveId
          : (cleanDrafts[0]?.id ?? '');
      const activeDraft = cleanDrafts.find((d) => d.id === nextActiveId);
      set({
        drafts: cleanDrafts, activeDraftId: nextActiveId, activeTemplateBundle: null,
        syncStatus: 'local', lastSavedAt: activeDraft?.updatedAt ?? null,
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
        const activeStillPresent = nextDrafts.some((d) => d.id === state.activeDraftId);
        const nextActiveId = select || !activeStillPresent ? merged.id : state.activeDraftId;
        return {
          drafts: nextDrafts,
          activeDraftId: nextActiveId,
          syncStatus: 'saved',
          lastSavedAt: merged.updatedAt,
        };
      });
    },

    removeServerDraft: (id) => {
      set((state) => {
        const remaining = state.drafts.filter((d) => d.id !== id);
        if (remaining.length === 0) {
          return { drafts: [], activeDraftId: '' };
        }
        const nextActiveId =
          state.activeDraftId === id || !remaining.some((d) => d.id === state.activeDraftId)
            ? remaining[0]!.id
            : state.activeDraftId;
        return { drafts: remaining, activeDraftId: nextActiveId };
      });
    },

    resetToLocalDrafts: () => {
      const restored = loadInitialState();
      set({
        drafts: restored.drafts,
        activeDraftId: restored.activeDraftId,
        activeSection: 'personal',
        activeTab: 'content',
        previewZoom: 0.75,
        activeTemplateBundle: null,
        syncStatus: 'local',
        lastSavedAt: null,
      });
    },

    purgeLocalDrafts: () =>
      set((state) => stripGuestLocalDrafts(state.drafts, state.activeDraftId, state.syncStatus) ?? state),

    clearForAuthenticatedSession: () =>
      set({
        drafts: [],
        activeDraftId: '',
        activeSection: 'personal',
        activeTab: 'content',
        previewZoom: 0.75,
        activeTemplateBundle: null,
        syncStatus: 'local',
        lastSavedAt: null,
      }),

    syncFromStorage: (raw) => {
      set((state) => {
        if (state.drafts.some((d) => d.isServerBacked)) {
          return state;
        }
        const hydrated = hydratePersistedState(raw);
        const activeExists = hydrated.drafts.some((d) => d.id === state.activeDraftId);
        return {
          drafts: hydrated.drafts,
          activeDraftId: activeExists ? state.activeDraftId : hydrated.activeDraftId,
        };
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
      mutateActiveDraft((draft) => applyTemplateToDraft(draft, templateSlug, defaultDesign));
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
      mutateActiveDraft((draft) => reorderDraftSections(draft, fromIndex, toIndex));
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
      const activeBefore = get().drafts.find((d) => d.id === get().activeDraftId);
      mutateActiveDraft(({ hasLocalPhoto: _ignored, ...draft }) => ({
        ...draft,
        hasCustomDesign: false,
        design: createDefaultCvDesign(),
        content: createEmptyCvContent(),
      }));
      if (activeBefore && !activeBefore.isServerBacked) void removeGuestPhoto(activeBefore.id);
    },
  };
});

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      useCvBuilderStore.getState().syncFromStorage(event.newValue);
    }
  });
}
