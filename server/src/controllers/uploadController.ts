import {
  DeleteCvPhotoQuerySchema,
  type ApiSuccess,
  type DeleteCvPhotoResponse,
  type UploadCvPhotoResponse,
} from '@nexcv/shared';
import type { Request, Response } from 'express';

import { getAuthUserOrThrow } from '../middleware/auth.js';
import type { UploadService } from '../services/uploadService.js';
import { AppError } from '../utils/appError.js';
import { INVALID_PHOTO_FILENAME_MESSAGE } from '../utils/uploadPathSafety.js';

const MISSING_PHOTO_FILE_MESSAGE =
  "A single image file is required in the 'photo' field.";
const INVALID_RESUME_ID_MESSAGE = 'Invalid resume identifier.';
const PHOTO_CSP_HEADER = "default-src 'none'; sandbox";
const PHOTO_CACHE_CONTROL_HEADER = 'public, max-age=31536000, immutable';

export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  uploadPhoto = async (req: Request, res: Response): Promise<void> => {
    const authUser = getAuthUserOrThrow(req);

    if (!req.file || !Buffer.isBuffer(req.file.buffer)) {
      throw new AppError(400, 'BAD_REQUEST', MISSING_PHOTO_FILE_MESSAGE);
    }

    const data = await this.uploadService.saveCvPhoto(
      authUser.id,
      req.file.buffer,
    );

    const body: ApiSuccess<UploadCvPhotoResponse> = {
      success: true,
      data,
    };
    res.status(201).json(body);
  };

  servePhoto = async (req: Request, res: Response): Promise<void> => {
    const filename =
      typeof req.params.filename === 'string' ? req.params.filename : '';

    const photo = await this.uploadService.readCvPhoto(filename);

    res.setHeader('Content-Type', photo.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Security-Policy', PHOTO_CSP_HEADER);
    res.setHeader('Cache-Control', PHOTO_CACHE_CONTROL_HEADER);
    res.status(200).send(photo.buffer);
  };

  deletePhoto = async (req: Request, res: Response): Promise<void> => {
    const authUser = getAuthUserOrThrow(req);
    const filename =
      typeof req.params.filename === 'string' ? req.params.filename : '';

    const rawCvId = req.query.cvId;
    const parsedQuery = DeleteCvPhotoQuerySchema.safeParse(
      rawCvId === undefined ? {} : { cvId: rawCvId },
    );
    if (!parsedQuery.success) {
      throw new AppError(400, 'BAD_REQUEST', INVALID_RESUME_ID_MESSAGE);
    }

    const data = await this.uploadService.deleteCvPhoto(
      authUser.id,
      filename,
      parsedQuery.data.cvId ? { cvId: parsedQuery.data.cvId } : undefined,
    );

    const body: ApiSuccess<DeleteCvPhotoResponse> = {
      success: true,
      data,
    };
    res.status(200).json(body);
  };

  rejectInvalidPhotoPath = async (_req: Request, _res: Response): Promise<void> => {
    throw new AppError(400, 'BAD_REQUEST', INVALID_PHOTO_FILENAME_MESSAGE);
  };
}
