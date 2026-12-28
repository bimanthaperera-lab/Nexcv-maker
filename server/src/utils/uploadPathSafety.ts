import fs from 'node:fs/promises';
import path from 'node:path';

import { CV_PHOTO_FILENAME_REGEX, CV_PHOTO_URL_REGEX } from '@nexcv/shared';

import { AppError } from './appError.js';

export const SAFE_OWNER_ID_REGEX = /^[a-zA-Z0-9-]+$/;
export const INVALID_PHOTO_FILENAME_MESSAGE = 'Invalid photo filename.';

const INVALID_USER_ID_MESSAGE = 'Invalid user identifier';
const INVALID_UPLOAD_DESTINATION_MESSAGE = 'Invalid upload destination';
const CANONICAL_UPLOAD_URL_PREFIX = '/uploads/';
const SAFE_LEGACY_FILENAME_REGEX = /^[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i;

export interface ResolveExistingFileOptions {
  allowLegacySafeFilename?: boolean;
}

export function isEnoentError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

export function assertSafeOwnerUserId(ownerUserId: unknown): string {
  if (typeof ownerUserId !== 'string' || !SAFE_OWNER_ID_REGEX.test(ownerUserId)) {
    throw new AppError(400, 'BAD_REQUEST', INVALID_USER_ID_MESSAGE);
  }
  return ownerUserId;
}

export function assertCanonicalCvPhotoFilename(filename: unknown): string {
  if (typeof filename !== 'string' || !CV_PHOTO_FILENAME_REGEX.test(filename)) {
    throw new AppError(400, 'BAD_REQUEST', INVALID_PHOTO_FILENAME_MESSAGE);
  }
  return filename;
}

export function isPhotoFilenameOwnedBy(filename: string, ownerUserId: string): boolean {
  if (
    typeof filename !== 'string' ||
    typeof ownerUserId !== 'string' ||
    !SAFE_OWNER_ID_REGEX.test(ownerUserId)
  ) {
    return false;
  }
  return filename.startsWith(`${ownerUserId}_`);
}

export function extractCanonicalPhotoFilename(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string' || !CV_PHOTO_URL_REGEX.test(rawUrl)) {
    return null;
  }
  return rawUrl.slice(CANONICAL_UPLOAD_URL_PREFIX.length);
}

export function isPathInsideDir(dirPath: string, candidatePath: string): boolean {
  if (
    typeof dirPath !== 'string' ||
    typeof candidatePath !== 'string' ||
    dirPath.trim().length === 0 ||
    candidatePath.trim().length === 0
  ) {
    return false;
  }

  const relative = path.relative(path.resolve(dirPath), path.resolve(candidatePath));
  return (
    relative.length > 0 &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !relative.startsWith('../') &&
    !path.isAbsolute(relative)
  );
}

export async function resolveContainedUploadDestination(
  uploadDir: string,
  filename: string,
): Promise<string> {
  const safeFilename = assertCanonicalCvPhotoFilename(filename);
  if (typeof uploadDir !== 'string' || uploadDir.trim().length === 0) {
    throw new AppError(400, 'BAD_REQUEST', INVALID_UPLOAD_DESTINATION_MESSAGE);
  }

  const baseDir = path.resolve(uploadDir);
  await fs.mkdir(baseDir, { recursive: true });
  const realBaseDir = await fs.realpath(baseDir);
  const targetPath = path.resolve(realBaseDir, safeFilename);

  if (!isPathInsideDir(realBaseDir, targetPath)) {
    throw new AppError(400, 'BAD_REQUEST', INVALID_UPLOAD_DESTINATION_MESSAGE);
  }
  return targetPath;
}

export async function resolveContainedExistingRegularFile(
  uploadDir: string,
  filename: string,
  options: ResolveExistingFileOptions = {},
): Promise<string | null> {
  if (typeof uploadDir !== 'string' || uploadDir.trim().length === 0 || typeof filename !== 'string') {
    return null;
  }

  const isAllowed = options.allowLegacySafeFilename
    ? SAFE_LEGACY_FILENAME_REGEX.test(filename)
    : CV_PHOTO_FILENAME_REGEX.test(filename);
  if (!isAllowed) {
    return null;
  }

  let realBaseDir: string;
  try {
    realBaseDir = await fs.realpath(path.resolve(uploadDir));
  } catch (error) {
    if (isEnoentError(error)) return null;
    throw error;
  }

  const targetPath = path.resolve(realBaseDir, filename);
  if (!isPathInsideDir(realBaseDir, targetPath)) {
    return null;
  }

  try {
    const stat = await fs.lstat(targetPath);
    if (stat.isSymbolicLink() || !stat.isFile()) return null;

    const realTargetPath = await fs.realpath(targetPath);
    return isPathInsideDir(realBaseDir, realTargetPath) ? realTargetPath : null;
  } catch (error) {
    if (isEnoentError(error)) return null;
    throw error;
  }
}
