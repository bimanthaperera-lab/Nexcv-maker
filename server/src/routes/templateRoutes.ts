import {
  CreateTemplateInputSchema,
  ListAdminTemplatesQuerySchema,
  TemplateCategorySchema,
  TemplateSlugParamSchema,
  TemplateTierSchema,
  UpdateTemplateInputSchema,
} from '@nexcv/shared';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';

import type { TemplateController } from '../controllers/templateController.js';
import { requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const ListTemplatesQuerySchema = z.object({
  category: TemplateCategorySchema.optional(),
  tier: TemplateTierSchema.optional(),
});

export interface TemplateRouterDeps {
  controller: TemplateController;
  requireAuth: RequestHandler;
  requireDb: RequestHandler;
}

export function createPublicTemplateRouter(deps: TemplateRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb);

  router.get(
    '/',
    validateRequest({ query: ListTemplatesQuerySchema }),
    deps.controller.listPublic,
  );
  router.get(
    '/:slug',
    validateRequest({ params: TemplateSlugParamSchema }),
    deps.controller.getBySlug,
  );

  return router;
}

export function createAdminTemplateRouter(deps: TemplateRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb, deps.requireAuth, requireRole('admin'));

  router.get(
    '/',
    validateRequest({ query: ListAdminTemplatesQuerySchema }),
    deps.controller.listAdmin,
  );
  router.get(
    '/:slug',
    validateRequest({ params: TemplateSlugParamSchema }),
    deps.controller.getAdminBySlug,
  );
  router.post(
    '/',
    validateRequest({ body: CreateTemplateInputSchema }),
    deps.controller.createAdmin,
  );
  router.patch(
    '/:slug',
    validateRequest({
      params: TemplateSlugParamSchema,
      body: UpdateTemplateInputSchema,
    }),
    deps.controller.updateAdmin,
  );
  router.delete(
    '/:slug',
    validateRequest({ params: TemplateSlugParamSchema }),
    deps.controller.deleteAdmin,
  );

  return router;
}
