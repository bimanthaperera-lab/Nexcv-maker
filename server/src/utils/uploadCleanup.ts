import fs from 'node:fs/promises';
import path from 'node:path';

import { CV_PHOTO_FILENAME_REGEX } from '@nexcv/shared';

import type { CvRepository } from '../repositories/cvRepository.js';
import {
  SAFE_OWNER_ID_REGEX,
  isEnoentError,
  isPhotoFilenameOwnedBy,
  resolveContainedExistingRegularFile,
} from './uploadPathSafety.js';

const SAFE_UPLOAD_PATH_REGEX =
  /^\/(?:api\/v1\/)?uploads\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp))$/i;

export type PhotoReferenceLookup = Pick<CvRepository, 'findReferencedPhotoUrls'>;

function extractOwnedFilename(ownerUserId: string, rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const match = SAFE_UPLOAD_PATH_REGEX.exec(rawUrl.trim());
  const filename = match?.[1];
  return filename && isPhotoFilenameOwnedBy(filename, ownerUserId) ? filename : null;
}

function extractOwnedFilenames(ownerUserId: string, photoUrls: string[]): string[] {
  const unique = new Set<string>();
  for (const rawUrl of photoUrls) {
    const filename = extractOwnedFilename(ownerUserId, rawUrl);
    if (filename) {
      unique.add(filename);
    }
  }
  return Array.from(unique);
}

export async function deleteOwnedUploadFiles(
  uploadDir: string,
  ownerUserId: string,
  photoUrls: string[],
): Promise<number> {
  if (
    !uploadDir ||
    uploadDir.trim().length === 0 ||
    typeof ownerUserId !== 'string' ||
    !SAFE_OWNER_ID_REGEX.test(ownerUserId) ||
    photoUrls.length === 0
  ) {
    return 0;
  }

  const filenames = extractOwnedFilenames(ownerUserId, photoUrls);
  if (filenames.length === 0) {
    return 0;
  }

  let deletedCount = 0;

  for (const filename of filenames) {
    const realTargetPath = await resolveContainedExistingRegularFile(
      uploadDir,
      filename,
      { allowLegacySafeFilename: true },
    );
    if (!realTargetPath) {
      continue;
    }

    try {
      await fs.unlink(realTargetPath);
      deletedCount += 1;
    } catch (error) {
      if (isEnoentError(error)) {
        continue;
      }
      throw error;
    }
  }

  return deletedCount;
}

export async function deleteUnreferencedOwnedUploadFiles(
  uploadDir: string,
  ownerUserId: string,
  candidatePhotoUrls: string[],
  cvRepo: PhotoReferenceLookup,
): Promise<number> {
  if (
    !uploadDir ||
    uploadDir.trim().length === 0 ||
    typeof ownerUserId !== 'string' ||
    !SAFE_OWNER_ID_REGEX.test(ownerUserId) ||
    candidatePhotoUrls.length === 0
  ) {
    return 0;
  }

  const ownedFilenames = new Set<string>();
  const lookupUrls = new Set<string>();

  for (const rawUrl of candidatePhotoUrls) {
    if (typeof rawUrl !== 'string') {
      continue;
    }
    const trimmed = rawUrl.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const filename = extractOwnedFilename(ownerUserId, trimmed);
    if (!filename) {
      continue;
    }
    ownedFilenames.add(filename);
    lookupUrls.add(trimmed);
    lookupUrls.add(`/uploads/${filename}`);
    lookupUrls.add(`/api/v1/uploads/${filename}`);
  }

  if (ownedFilenames.size === 0) {
    return 0;
  }

  const referencedUrls = await cvRepo.findReferencedPhotoUrls(Array.from(lookupUrls));
  const referencedFilenames = new Set<string>();
  for (const refUrl of referencedUrls) {
    const filename = extractOwnedFilename(ownerUserId, refUrl);
    if (filename) {
      referencedFilenames.add(filename);
    }
  }

  const unreferencedUrls: string[] = [];
  for (const filename of ownedFilenames) {
    if (!referencedFilenames.has(filename)) {
      unreferencedUrls.push(`/uploads/${filename}`);
    }
  }

  if (unreferencedUrls.length === 0) {
    return 0;
  }

  return deleteOwnedUploadFiles(uploadDir, ownerUserId, unreferencedUrls);
}

export async function collectOwnedCanonicalUploadUrls(
  uploadDir: string,
  ownerUserId: string,
): Promise<string[]> {
  if (
    !uploadDir ||
    uploadDir.trim().length === 0 ||
    typeof ownerUserId !== 'string' ||
    !SAFE_OWNER_ID_REGEX.test(ownerUserId)
  ) {
    return [];
  }

  let entries;
  try {
    entries = await fs.readdir(path.resolve(uploadDir), { withFileTypes: true });
  } catch (error) {
    if (isEnoentError(error)) {
      return [];
    }
    throw error;
  }

  const urls: string[] = [];
  for (const entry of entries) {
    if (
      entry.isFile() &&
      !entry.isSymbolicLink() &&
      CV_PHOTO_FILENAME_REGEX.test(entry.name) &&
      isPhotoFilenameOwnedBy(entry.name, ownerUserId)
    ) {
      urls.push(`/uploads/${entry.name}`);
    }
  }

  return urls;
}

export async function cleanupAllOwnedUserPhotos(
  uploadDir: string,
  ownerUserId: string,
  cvPhotoUrls: string[],
  cvRepo: PhotoReferenceLookup,
): Promise<number> {
  if (
    !uploadDir ||
    uploadDir.trim().length === 0 ||
    typeof ownerUserId !== 'string' ||
    !SAFE_OWNER_ID_REGEX.test(ownerUserId)
  ) {
    return 0;
  }

  const diskCanonicalUrls = await collectOwnedCanonicalUploadUrls(uploadDir, ownerUserId);
  const mergedCandidates = [...cvPhotoUrls, ...diskCanonicalUrls];
  if (mergedCandidates.length === 0) {
    return 0;
  }

  return deleteUnreferencedOwnedUploadFiles(
    uploadDir,
    ownerUserId,
    mergedCandidates,
    cvRepo,
  );
}
