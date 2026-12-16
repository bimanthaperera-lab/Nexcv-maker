import { CreateCvInputSchema, UpdateCvInputSchema } from '@nexcv/shared';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';

import type { CvController } from '../controllers/cvController.js';
import { validateRequest } from '../middleware/validate.js';

const CvIdParamSchema = z.object({
  id: z.string().trim().min(1).max(64),
});

export interface CvRouterDeps {
  controller: CvController;
  requireAuth: RequestHandler;
  requireDb: RequestHandler;
}

export function createCvRouter(deps: CvRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb, deps.requireAuth);

  router.get('/', deps.controller.listMine);
  router.post(
    '/',
    validateRequest({ body: CreateCvInputSchema }),
    deps.controller.create,
  );
  router.get(
    '/:id',
    validateRequest({ params: CvIdParamSchema }),
    deps.controller.getById,
  );
  router.patch(
    '/:id',
    validateRequest({ params: CvIdParamSchema, body: UpdateCvInputSchema }),
    deps.controller.update,
  );
  router.delete(
    '/:id',
    validateRequest({ params: CvIdParamSchema }),
    deps.controller.remove,
  );
  router.post(
    '/:id/duplicate',
    validateRequest({ params: CvIdParamSchema }),
    deps.controller.duplicate,
  );

  return router;
}
