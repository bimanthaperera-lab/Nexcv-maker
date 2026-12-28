import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import {
  CV_PHOTO_EXTENSION_TO_MIME,
  CV_PHOTO_FILENAME_REGEX,
  UploadCvPhotoResponseSchema,
  type CvPhotoExtension,
  type CvPhotoMimeType,
  type UploadCvPhotoResponse,
} from '@nexcv/shared';

import { AppError } from '../utils/appError.js';
import { assertValidCvPhotoBuffer } from '../utils/imageSignature.js';

const SAFE_OWNER_ID_REGEX = /^[a-zA-Z0-9-]+$/;
const INVALID_USER_ID_MESSAGE = 'Invalid user identifier';
const PHOTO_NOT_FOUND_MESSAGE = 'Photo not found';
const UPLOAD_FILE_MODE = 0o644;

export interface StoredCvPhoto {
  readonly buffer: Buffer;
  readonly contentType: CvPhotoMimeType;
}

function isEnoentError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

function isPathInsideDir(dirPath: string, candidatePath: string): boolean {
  const dirPrefix = dirPath.endsWith(path.sep) ? dirPath : `${dirPath}${path.sep}`;
  return candidatePath.startsWith(dirPrefix);
}

function resolveContentTypeFromFilename(filename: string): CvPhotoMimeType | null {
  const dotIndex = filename.lastIndexOf('.');
  if (dotIndex < 0) {
    return null;
  }

  const ext = filename.slice(dotIndex + 1);
  if (!Object.prototype.hasOwnProperty.call(CV_PHOTO_EXTENSION_TO_MIME, ext)) {
    return null;
  }

  return CV_PHOTO_EXTENSION_TO_MIME[ext as CvPhotoExtension];
}

export class UploadService {
  constructor(private readonly uploadDir: string) {}

  async saveCvPhoto(
    ownerUserId: string,
    fileBuffer: Buffer,
  ): Promise<UploadCvPhotoResponse> {
    if (typeof ownerUserId !== 'string' || !SAFE_OWNER_ID_REGEX.test(ownerUserId)) {
      throw new AppError(400, 'BAD_REQUEST', INVALID_USER_ID_MESSAGE);
    }

    const detected = assertValidCvPhotoBuffer(fileBuffer);
    const filename = `${ownerUserId}_${crypto.randomUUID()}.${detected.extension}`;

    if (!CV_PHOTO_FILENAME_REGEX.test(filename)) {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid upload filename');
    }

    try {
      const baseDir = path.resolve(this.uploadDir);
      await fs.mkdir(baseDir, { recursive: true });
      const realBaseDir = await fs.realpath(baseDir);
      const targetPath = path.resolve(realBaseDir, filename);

      if (!isPathInsideDir(realBaseDir, targetPath)) {
        throw new AppError(400, 'BAD_REQUEST', 'Invalid upload destination');
      }

      await fs.writeFile(targetPath, fileBuffer, {
        flag: 'wx',
        mode: UPLOAD_FILE_MODE,
      });

      return UploadCvPhotoResponseSchema.parse({
        photoUrl: `/uploads/${filename}`,
        filename,
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(500, 'INTERNAL_ERROR', 'Failed to store uploaded photo');
    }
  }

  async readCvPhoto(filename: string): Promise<StoredCvPhoto> {
    if (typeof filename !== 'string' || !CV_PHOTO_FILENAME_REGEX.test(filename)) {
      throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
    }

    const contentType = resolveContentTypeFromFilename(filename);
    if (!contentType) {
      throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
    }

    try {
      const baseDir = path.resolve(this.uploadDir);
      const realBaseDir = await fs.realpath(baseDir);
      const targetPath = path.resolve(realBaseDir, filename);

      if (!isPathInsideDir(realBaseDir, targetPath)) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }

      const stat = await fs.lstat(targetPath);
      if (stat.isSymbolicLink() || !stat.isFile()) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }

      const realTargetPath = await fs.realpath(targetPath);
      if (!isPathInsideDir(realBaseDir, realTargetPath)) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }

      const buffer = await fs.readFile(realTargetPath);
      return { buffer, contentType };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      if (isEnoentError(error)) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }
      throw new AppError(500, 'INTERNAL_ERROR', 'Failed to read uploaded photo');
    }
  }
}
