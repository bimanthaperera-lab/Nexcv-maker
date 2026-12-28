import { CV_PHOTO_FIELD_NAME, CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import type { RequestHandler } from 'express';
import multer from 'multer';

import { AppError } from '../utils/appError.js';

const MAX_FILE_COUNT = 1;
const MAX_NON_FILE_FIELDS = 5;
const MAX_FIELD_VALUE_BYTES = 16 * 1024;

const PHOTO_TOO_LARGE_MESSAGE =
  'Photo exceeds the maximum allowed size of 2 MB.';
const INVALID_PHOTO_UPLOAD_MESSAGE =
  "A single image file is required in the 'photo' field.";

export function mapPhotoUploadError(err: unknown): AppError | null {
  if (!err) {
    return null;
  }

  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError(413, 'PAYLOAD_TOO_LARGE', PHOTO_TOO_LARGE_MESSAGE);
    }
    return new AppError(400, 'BAD_REQUEST', INVALID_PHOTO_UPLOAD_MESSAGE);
  }

  return new AppError(400, 'BAD_REQUEST', INVALID_PHOTO_UPLOAD_MESSAGE);
}

export function createPhotoUploadMiddleware(): RequestHandler {
  const uploadSingle = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: CV_PHOTO_MAX_SIZE_BYTES,
      files: MAX_FILE_COUNT,
      fields: MAX_NON_FILE_FIELDS,
      fieldSize: MAX_FIELD_VALUE_BYTES,
    },
  }).single(CV_PHOTO_FIELD_NAME);

  return (req, res, next) => {
    uploadSingle(req, res, (err: unknown) => {
      const mappedError = mapPhotoUploadError(err);
      if (mappedError) {
        next(mappedError);
        return;
      }
      next();
    });
  };
}
