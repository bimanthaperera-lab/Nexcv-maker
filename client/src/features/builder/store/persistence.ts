import { CvContentSchema, CvDesignSchema, type CvContent } from '@nexcv/shared';
import { z } from 'zod';
import {
  createItemId,
  createNewDraft,
  isDefaultTypographyDesign,
  type StudioCvDraft,
} from './types';

export const STORAGE_KEY = 'nexcv_studio_drafts_v1';

const PersistedDraftSchema = z.object({
  id: z.string().min(1),
  title: z
    .string()
    .max(160)
    .transform((value) => value.trim() || 'Untitled Resume'),
  templateSlug: z.string().min(1).max(100).nullable().default(null),
  design: CvDesignSchema,
  content: CvContentSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  hasCustomDesign: z.boolean().optional(),
  hasLocalPhoto: z.boolean().optional(),
});

export function cloneContentWithFreshIds(content: CvContent): CvContent {
  const cloned = structuredClone(content);
  return {
    ...cloned,
    experience: cloned.experience.map((item) => ({ ...item, id: createItemId() })),
    education: cloned.education.map((item) => ({ ...item, id: createItemId() })),
    skills: cloned.skills.map((item) => ({ ...item, id: createItemId() })),
    projects: cloned.projects.map((item) => ({ ...item, id: createItemId() })),
    certifications: cloned.certifications.map((item) => ({ ...item, id: createItemId() })),
    languages: cloned.languages.map((item) => ({ ...item, id: createItemId() })),
    references: cloned.references.map((item) => ({ ...item, id: createItemId() })),
  };
}

export function hydratePersistedState(
  raw: string | null,
): { drafts: StudioCvDraft[]; activeDraftId: string } {
  if (raw) {
    try {
      const parsedJson: unknown = JSON.parse(raw);
      if (parsedJson && typeof parsedJson === 'object' && 'drafts' in parsedJson) {
        const record = parsedJson as { drafts?: unknown; activeDraftId?: unknown };
        if (Array.isArray(record.drafts)) {
          if (record.drafts.length === 0) {
            return { drafts: [], activeDraftId: '' };
          }
          const recovered: StudioCvDraft[] = [];
          for (const entry of record.drafts) {
            const parsedDraft = PersistedDraftSchema.safeParse(entry);
            if (parsedDraft.success) {
              const draft = parsedDraft.data;
              const hasCustomDesign =
                draft.hasCustomDesign !== undefined
                  ? draft.hasCustomDesign
                  : !isDefaultTypographyDesign(draft.design) || draft.templateSlug !== null;
              const hydratedDraft: StudioCvDraft = {
                ...draft,
                hasCustomDesign,
              };
              if (draft.hasLocalPhoto) {
                hydratedDraft.hasLocalPhoto = true;
              } else {
                delete hydratedDraft.hasLocalPhoto;
              }
              recovered.push(hydratedDraft);
            }
          }
          if (recovered.length > 0) {
            const candidateId =
              typeof record.activeDraftId === 'string' ? record.activeDraftId : '';
            const exists = recovered.some((draft) => draft.id === candidateId);
            return {
              drafts: recovered,
              activeDraftId: exists ? candidateId : recovered[0]!.id,
            };
          }
        }
      }
    } catch {
      // Ignore malformed storage and start with a clean draft
    }
  }
  const initialDraft = createNewDraft('Software Engineer Resume');
  return { drafts: [initialDraft], activeDraftId: initialDraft.id };
}

export function loadInitialState(): { drafts: StudioCvDraft[]; activeDraftId: string } {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      return hydratePersistedState(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return hydratePersistedState(null);
    }
  }
  return hydratePersistedState(null);
}

export function persistState(drafts: StudioCvDraft[], activeDraftId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const localDrafts = drafts.filter((draft) => !draft.isServerBacked);
  if (localDrafts.length === 0 && drafts.some((draft) => draft.isServerBacked)) {
    return;
  }
  const safeActiveId =
    localDrafts.length === 0
      ? ''
      : localDrafts.some((draft) => draft.id === activeDraftId)
        ? activeDraftId
        : localDrafts[0]!.id;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts: localDrafts, activeDraftId: safeActiveId }),
    );
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}
