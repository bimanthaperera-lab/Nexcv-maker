import {
  ListAdminTemplatesQuerySchema,
  TemplateSlugParamSchema,
  type ApiSuccess,
  type CreateTemplateInput,
  type TemplateBundle,
  type TemplateCategory,
  type TemplateMetadata,
  type TemplateTier,
  type UpdateTemplateInput,
} from '@nexcv/shared';
import type { RequestHandler } from 'express';

import { formatZodError } from '../middleware/validate.js';
import type { TemplateService } from '../services/templateService.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface TemplateController {
  listPublic: RequestHandler;
  getBySlug: RequestHandler;
  listAdmin: RequestHandler;
  getAdminBySlug: RequestHandler;
  createAdmin: RequestHandler;
  updateAdmin: RequestHandler;
  deleteAdmin: RequestHandler;
}

export function createTemplateController(
  templateService: TemplateService,
): TemplateController {
  return {
    listPublic: asyncHandler(async (req, res) => {
      const query = req.query as {
        category?: TemplateCategory;
        tier?: TemplateTier;
      };
      const templates = await templateService.listPublicTemplates({
        ...(query.category ? { category: query.category } : {}),
        ...(query.tier ? { tier: query.tier } : {}),
      });
      const body: ApiSuccess<TemplateMetadata[]> = {
        success: true,
        data: templates,
      };
      res.status(200).json(body);
    }),

    getBySlug: asyncHandler(async (req, res) => {
      const { slug } = req.params as { slug: string };
      const template = await templateService.getPublicTemplateBySlug(slug);
      const body: ApiSuccess<TemplateBundle> = {
        success: true,
        data: template,
      };
      res.status(200).json(body);
    }),

    listAdmin: asyncHandler(async (req, res) => {
      const parsed = ListAdminTemplatesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new AppError(
          422,
          'VALIDATION_ERROR',
          'Validation failed',
          formatZodError(parsed.error, 'query'),
        );
      }

      const templates = await templateService.listAdminTemplates(parsed.data);
      const body: ApiSuccess<TemplateMetadata[]> = {
        success: true,
        data: templates,
      };
      res.status(200).json(body);
    }),

    getAdminBySlug: asyncHandler(async (req, res) => {
      const parsed = TemplateSlugParamSchema.safeParse(req.params);
      if (!parsed.success) {
        throw new AppError(
          422,
          'VALIDATION_ERROR',
          'Validation failed',
          formatZodError(parsed.error, 'params'),
        );
      }

      const template = await templateService.getAdminTemplateBySlug(parsed.data.slug);
      const body: ApiSuccess<TemplateBundle> = {
        success: true,
        data: template,
      };
      res.status(200).json(body);
    }),

    createAdmin: asyncHandler(async (req, res) => {
      const input = req.body as CreateTemplateInput;
      const created = await templateService.createTemplate(input);
      const body: ApiSuccess<TemplateBundle> = {
        success: true,
        data: created,
      };
      res.status(201).json(body);
    }),

    updateAdmin: asyncHandler(async (req, res) => {
      const { slug } = req.params as { slug: string };
      const input = req.body as UpdateTemplateInput;
      const updated = await templateService.updateTemplate(slug, input);
      const body: ApiSuccess<TemplateBundle> = {
        success: true,
        data: updated,
      };
      res.status(200).json(body);
    }),

    deleteAdmin: asyncHandler(async (req, res) => {
      const { slug } = req.params as { slug: string };
      await templateService.deleteTemplate(slug);
      const body: ApiSuccess<{ deleted: true; slug: string }> = {
        success: true,
        data: { deleted: true, slug },
      };
      res.status(200).json(body);
    }),
  };
}
