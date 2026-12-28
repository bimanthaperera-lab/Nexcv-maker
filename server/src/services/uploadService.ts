import crypto from 'node:crypto';
import fs from 'node:fs/promises';

import {
  CV_PHOTO_EXTENSION_TO_MIME,
  CV_PHOTO_FILENAME_REGEX,
  DeleteCvPhotoResponseSchema,
  UploadCvPhotoResponseSchema,
  type CvPhotoExtension,
  type CvPhotoMimeType,
  type DeleteCvPhotoResponse,
  type UploadCvPhotoResponse,
} from '@nexcv/shared';

import type { CvRepository } from '../repositories/cvRepository.js';
import { AppError } from '../utils/appError.js';
import { assertValidCvPhotoBuffer } from '../utils/imageSignature.js';
import {
  assertCanonicalCvPhotoFilename,
  assertSafeOwnerUserId,
  isEnoentError,
  isPhotoFilenameOwnedBy,
  resolveContainedExistingRegularFile,
  resolveContainedUploadDestination,
} from '../utils/uploadPathSafety.js';

const PHOTO_NOT_FOUND_MESSAGE = 'Photo not found';
const FORBIDDEN_DELETE_MESSAGE = 'You do not have permission to delete this photo.';
const INVALID_RESUME_ID_MESSAGE = 'Invalid resume identifier.';
const UPLOAD_FILE_MODE = 0o644;

export interface DeleteCvPhotoOptions {
  readonly cvId?: string;
}

export interface StoredCvPhoto {
  readonly buffer: Buffer;
  readonly contentType: CvPhotoMimeType;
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
  constructor(
    private readonly uploadDir: string,
    private readonly cvRepo?: CvRepository,
  ) {}

  async saveCvPhoto(
    ownerUserId: string,
    fileBuffer: Buffer,
  ): Promise<UploadCvPhotoResponse> {
    const safeOwnerUserId = assertSafeOwnerUserId(ownerUserId);
    const detected = assertValidCvPhotoBuffer(fileBuffer);
    const filename = `${safeOwnerUserId}_${crypto.randomUUID()}.${detected.extension}`;

    try {
      const targetPath = await resolveContainedUploadDestination(
        this.uploadDir,
        filename,
      );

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
      const realTargetPath = await resolveContainedExistingRegularFile(
        this.uploadDir,
        filename,
      );
      if (!realTargetPath) {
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

  async deleteCvPhoto(
    ownerUserId: string,
    filename: string,
    options?: DeleteCvPhotoOptions,
  ): Promise<DeleteCvPhotoResponse> {
    const safeOwnerUserId = assertSafeOwnerUserId(ownerUserId);
    const safeFilename = assertCanonicalCvPhotoFilename(filename);

    if (!isPhotoFilenameOwnedBy(safeFilename, safeOwnerUserId)) {
      throw new AppError(403, 'FORBIDDEN', FORBIDDEN_DELETE_MESSAGE);
    }

    if (!this.cvRepo) {
      throw new AppError(500, 'INTERNAL_ERROR', 'Photo deletion is currently unavailable');
    }

    const photoUrl = `/uploads/${safeFilename}`;
    let shouldUnlink = true;

    if (options?.cvId !== undefined) {
      if (!this.cvRepo.isValidId(options.cvId)) {
        throw new AppError(400, 'BAD_REQUEST', INVALID_RESUME_ID_MESSAGE);
      }

      const cv = await this.cvRepo.findByIdForUser(options.cvId, safeOwnerUserId);
      if (!cv || cv.content.personal.photoUrl !== photoUrl) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }

      const referencedElsewhere = await this.cvRepo.isPhotoUrlReferencedElsewhere(
        photoUrl,
        options.cvId,
      );
      shouldUnlink = !referencedElsewhere;
    } else {
      const ownedByUserCv = await this.cvRepo.hasPhotoUrlForUser(
        safeOwnerUserId,
        photoUrl,
      );
      if (!ownedByUserCv) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }
    }

    try {
      const realTargetPath = await resolveContainedExistingRegularFile(
        this.uploadDir,
        safeFilename,
      );
      if (!realTargetPath) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }

      if (!shouldUnlink) {
        return DeleteCvPhotoResponseSchema.parse({
          deleted: false,
          filename: safeFilename,
        });
      }

      await fs.unlink(realTargetPath);
      return DeleteCvPhotoResponseSchema.parse({
        deleted: true,
        filename: safeFilename,
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      if (isEnoentError(error)) {
        throw new AppError(404, 'NOT_FOUND', PHOTO_NOT_FOUND_MESSAGE);
      }
      throw new AppError(500, 'INTERNAL_ERROR', 'Failed to delete uploaded photo');
    }
  }
}
