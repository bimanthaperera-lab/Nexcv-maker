import type {
  ApiSuccess,
  CreateCvInput,
  CvDocument,
  UpdateCvInput,
} from '@nexcv/shared';
import type { RequestHandler } from 'express';

import { getAuthUserOrThrow } from '../middleware/auth.js';
import type { CvService } from '../services/cvService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface CvController {
  listMine: RequestHandler;
  create: RequestHandler;
  getById: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
  duplicate: RequestHandler;
}

export function createCvController(cvService: CvService): CvController {
  return {
    listMine: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const cvs = await cvService.listUserCvs(authUser.id);
      const body: ApiSuccess<CvDocument[]> = {
        success: true,
        data: cvs,
      };
      res.status(200).json(body);
    }),

    create: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const input = req.body as CreateCvInput;
      const created = await cvService.createCv(authUser.id, input);
      const body: ApiSuccess<CvDocument> = {
        success: true,
        data: created,
      };
      res.status(201).json(body);
    }),

    getById: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const { id } = req.params as { id: string };
      const cv = await cvService.getUserCvById(authUser.id, id);
      const body: ApiSuccess<CvDocument> = {
        success: true,
        data: cv,
      };
      res.status(200).json(body);
    }),

    update: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const { id } = req.params as { id: string };
      const input = req.body as UpdateCvInput;
      const updated = await cvService.updateUserCv(authUser.id, id, input);
      const body: ApiSuccess<CvDocument> = {
        success: true,
        data: updated,
      };
      res.status(200).json(body);
    }),

    remove: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const { id } = req.params as { id: string };
      await cvService.deleteUserCv(authUser.id, id);
      const body: ApiSuccess<{ deleted: true; id: string }> = {
        success: true,
        data: { deleted: true, id },
      };
      res.status(200).json(body);
    }),

    duplicate: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const { id } = req.params as { id: string };
      const copy = await cvService.duplicateUserCv(authUser.id, id);
      const body: ApiSuccess<CvDocument> = {
        success: true,
        data: copy,
      };
      res.status(201).json(body);
    }),
  };
}
