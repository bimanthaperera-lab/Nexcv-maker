import type { CvDocument } from '@nexcv/shared';
import type { QueryClient } from '@tanstack/react-query';
import { ApiClientError } from '../../lib/apiClient';
import { createCvApi } from '../builder/api/cvApi';
import { uploadCvPhotoApi } from '../builder/api/uploadApi';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import {
  getGuestPhoto,
  guestPhotoRecordToFile,
  removeGuestPhoto,
} from '../builder/store/guestPhotoStore';
import type { StudioCvDraft } from '../builder/store/types';
import {
  readMeaningfulGuestDrafts,
  removeLocalDraftsByIds,
  toCreateCvInput,
} from './guestDraftStorage';

export interface GuestDraftImportProgress {
  current: number;
  total: number;
}

export interface GuestDraftImportError {
  failedCount: number;
  importedCount: number;
  message: string;
}

export interface ImportLocalGuestDraftsOptions {
  queryClient: QueryClient;
  userId: string | null;
  syncStoreOnSuccess?: boolean;
  shouldContinue?: () => boolean;
  onProgress?: (progress: GuestDraftImportProgress) => void;
  onDraftImported?: (created: CvDocument, remainingDrafts: StudioCvDraft[]) => void;
}

export interface ImportLocalGuestDraftsResult {
  importedCount: number;
  failedCount: number;
  remainingDrafts: StudioCvDraft[];
  firstErrorMessage: string;
  aborted: boolean;
}

const DEFAULT_IMPORT_ERROR_MESSAGE = 'Unable to save browser draft.';

function formatImportErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError && err.message.trim().length > 0) {
    return err.message;
  }
  return DEFAULT_IMPORT_ERROR_MESSAGE;
}

export async function importLocalGuestDrafts(
  options: ImportLocalGuestDraftsOptions,
): Promise<ImportLocalGuestDraftsResult> {
  const {
    queryClient,
    userId,
    syncStoreOnSuccess = true,
    shouldContinue,
    onProgress,
    onDraftImported,
  } = options;

  if (shouldContinue?.() === false) {
    return {
      importedCount: 0,
      failedCount: 0,
      remainingDrafts: readMeaningfulGuestDrafts(),
      firstErrorMessage: '',
      aborted: true,
    };
  }

  const targets = readMeaningfulGuestDrafts();
  if (targets.length === 0) {
    return {
      importedCount: 0,
      failedCount: 0,
      remainingDrafts: [],
      firstErrorMessage: '',
      aborted: false,
    };
  }

  let importedCount = 0;
  let failedCount = 0;
  let firstErrorMessage = '';
  let aborted = false;

  for (let i = 0; i < targets.length; i += 1) {
    if (shouldContinue?.() === false) {
      aborted = true;
      break;
    }

    const draft = targets[i]!;
    onProgress?.({ current: i + 1, total: targets.length });

    try {
      const input = toCreateCvInput(draft);
      const guestPhoto = await getGuestPhoto(draft.id);

      if (shouldContinue?.() === false) {
        aborted = true;
        break;
      }

      if (guestPhoto) {
        const photoFile = guestPhotoRecordToFile(guestPhoto);
        if (!photoFile) {
          void removeGuestPhoto(draft.id);
        } else {
          const uploaded = await uploadCvPhotoApi(photoFile);

          if (shouldContinue?.() === false) {
            aborted = true;
            break;
          }

          if (input.content) {
            input.content.personal.photoUrl = uploaded.photoUrl;
          }
        }
      }

      const created = await createCvApi(input);

      if (shouldContinue?.() === false) {
        aborted = true;
        break;
      }

      importedCount += 1;
      const remainingDrafts = removeLocalDraftsByIds(new Set([draft.id]));
      void removeGuestPhoto(draft.id);

      if (syncStoreOnSuccess) {
        useCvBuilderStore.getState().upsertServerDraft(created, false);
      }

      if (userId) {
        queryClient.setQueryData<CvDocument[]>(['cvs', userId], (previous) => {
          const existing = previous ?? [];
          return [created, ...existing.filter((item) => item.id !== created.id)];
        });
      }

      onDraftImported?.(created, remainingDrafts);
    } catch (err: unknown) {
      if (shouldContinue?.() === false) {
        aborted = true;
        break;
      }
      failedCount += 1;
      if (!firstErrorMessage) {
        firstErrorMessage = formatImportErrorMessage(err);
      }
    }
  }

  if (!aborted && shouldContinue?.() === false) {
    aborted = true;
  }

  if (importedCount > 0 && !aborted) {
    void queryClient.invalidateQueries({ queryKey: ['cvs'] });
  }

  return {
    importedCount,
    failedCount,
    remainingDrafts: readMeaningfulGuestDrafts(),
    firstErrorMessage,
    aborted,
  };
}
