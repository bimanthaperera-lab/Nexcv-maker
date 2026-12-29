import {
  CV_SECTION_KEYS,
  CvContentSchema,
  CvDesignSchema,
  type CreateCvInput,
  type PersonalInfo,
} from '@nexcv/shared';
import { z } from 'zod';
import {
  clearAllGuestPhotos,
  removeGuestPhotosByIds,
} from '../builder/store/guestPhotoStore';
import { STORAGE_KEY } from '../builder/store/persistence';
import { isDefaultTypographyDesign, type StudioCvDraft } from '../builder/store/types';

export const UNTOUCHED_STARTER_TITLES: ReadonlySet<string> = new Set([
  'Software Engineer Resume',
  'Untitled Resume',
]);

const EMPTY_STORAGE_PAYLOAD = JSON.stringify({ drafts: [], activeDraftId: '' });

const PERSONAL_TEXT_FIELDS: ReadonlyArray<keyof PersonalInfo> = [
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

interface StoredLocalSnapshot {
  drafts: StudioCvDraft[];
  activeDraftId: string;
}

function isServerBackedEntry(entry: unknown): boolean {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    'isServerBacked' in entry &&
    (entry as { isServerBacked?: unknown }).isServerBacked === true
  );
}

function readStoredLocalSnapshot(): StoredLocalSnapshot {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { drafts: [], activeDraftId: '' };
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { drafts: [], activeDraftId: '' };
  }

  if (!raw) {
    return { drafts: [], activeDraftId: '' };
  }

  try {
    const parsedJson: unknown = JSON.parse(raw);
    if (!parsedJson || typeof parsedJson !== 'object' || !('drafts' in parsedJson)) {
      return { drafts: [], activeDraftId: '' };
    }

    const record = parsedJson as { drafts?: unknown; activeDraftId?: unknown };
    if (!Array.isArray(record.drafts) || record.drafts.length === 0) {
      return { drafts: [], activeDraftId: '' };
    }

    const recovered: StudioCvDraft[] = [];
    for (const entry of record.drafts) {
      if (isServerBackedEntry(entry)) {
        continue;
      }
      const parsedDraft = PersistedDraftSchema.safeParse(entry);
      if (!parsedDraft.success) {
        continue;
      }
      const draft = parsedDraft.data;
      const hasCustomDesign =
        draft.hasCustomDesign !== undefined
          ? draft.hasCustomDesign
          : !isDefaultTypographyDesign(draft.design) || draft.templateSlug !== null;
      const hydratedDraft: StudioCvDraft = {
        ...draft,
        hasCustomDesign,
      };
      if (draft.hasLocalPhoto === true) {
        hydratedDraft.hasLocalPhoto = true;
      } else {
        delete hydratedDraft.hasLocalPhoto;
      }
      recovered.push(hydratedDraft);
    }

    const activeDraftId = typeof record.activeDraftId === 'string' ? record.activeDraftId : '';
    return { drafts: recovered, activeDraftId };
  } catch {
    return { drafts: [], activeDraftId: '' };
  }
}

function writeLocalStoragePayload(drafts: StudioCvDraft[], activeDraftId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ drafts, activeDraftId }),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function isMeaningfulGuestDraft(draft: StudioCvDraft): boolean {
  if (draft.hasLocalPhoto === true) {
    return true;
  }

  const trimmedTitle = draft.title.trim();
  if (trimmedTitle.length > 0 && !UNTOUCHED_STARTER_TITLES.has(trimmedTitle)) {
    return true;
  }

  if (draft.templateSlug !== null && draft.templateSlug.trim().length > 0) {
    return true;
  }

  const { design, content } = draft;
  if (
    !isDefaultTypographyDesign(design) ||
    design.hiddenSections.length > 0 ||
    design.sectionOrder.length !== CV_SECTION_KEYS.length ||
    design.sectionOrder.some((key, idx) => key !== CV_SECTION_KEYS[idx])
  ) {
    return true;
  }

  if (PERSONAL_TEXT_FIELDS.some((field) => content.personal[field].trim().length > 0)) {
    return true;
  }

  if (content.summary.trim().length > 0) {
    return true;
  }

  return (
    content.experience.length > 0 ||
    content.education.length > 0 ||
    content.skills.length > 0 ||
    content.projects.length > 0 ||
    content.certifications.length > 0 ||
    content.languages.length > 0 ||
    content.references.length > 0
  );
}

export interface MeaningfulGuestDraftSnapshot {
  drafts: StudioCvDraft[];
  activeDraftId: string;
}

export function readLocalGuestDrafts(): StudioCvDraft[] {
  return readStoredLocalSnapshot().drafts;
}

export function readMeaningfulGuestDraftSnapshot(): MeaningfulGuestDraftSnapshot {
  const { drafts, activeDraftId } = readStoredLocalSnapshot();
  const meaningful = drafts.filter(isMeaningfulGuestDraft);
  if (meaningful.length === 0) {
    return { drafts: [], activeDraftId: '' };
  }
  const resolvedActiveId = meaningful.some((draft) => draft.id === activeDraftId)
    ? activeDraftId
    : meaningful[0]!.id;
  return { drafts: meaningful, activeDraftId: resolvedActiveId };
}

export function readMeaningfulGuestDrafts(): StudioCvDraft[] {
  return readMeaningfulGuestDraftSnapshot().drafts;
}

export function toCreateCvInput(draft: StudioCvDraft): CreateCvInput {
  const normalizedTitle = draft.title.trim().slice(0, 160) || 'Untitled Resume';
  const normalizedTemplateSlug = draft.templateSlug?.trim()
    ? draft.templateSlug.trim().slice(0, 100)
    : null;
  const clonedContent = structuredClone(draft.content);
  if (/^\s*data:/i.test(clonedContent.personal.photoUrl)) {
    clonedContent.personal.photoUrl = '';
  }

  return {
    title: normalizedTitle,
    templateSlug: normalizedTemplateSlug,
    design: structuredClone(draft.design),
    content: clonedContent,
  };
}

export function removeLocalDraftsByIds(idsToRemove: ReadonlySet<string>): StudioCvDraft[] {
  const { drafts, activeDraftId: prevActiveId } = readStoredLocalSnapshot();
  const remaining = drafts.filter((draft) => !idsToRemove.has(draft.id));
  const remainingMeaningful = remaining.filter(isMeaningfulGuestDraft);

  if (remainingMeaningful.length === 0) {
    clearLocalGuestDrafts();
    return [];
  }

  void removeGuestPhotosByIds(idsToRemove);

  const nextActiveId = remaining.some((draft) => draft.id === prevActiveId)
    ? prevActiveId
    : remaining[0]!.id;

  writeLocalStoragePayload(remaining, nextActiveId);
  return remainingMeaningful;
}

export function clearLocalGuestDrafts(): void {
  void clearAllGuestPhotos();
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, EMPTY_STORAGE_PAYLOAD);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
