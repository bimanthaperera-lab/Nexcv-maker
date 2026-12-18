import { Router, type RequestHandler } from 'express';

import type { AdminStatsController } from '../controllers/adminStatsController.js';
import { requireRole } from '../middleware/auth.js';

export interface AdminStatsRouterDeps {
  controller: AdminStatsController;
  requireAuth: RequestHandler;
  requireDb: RequestHandler;
}

export function createAdminStatsRouter(deps: AdminStatsRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb, deps.requireAuth, requireRole('admin'));

  router.get('/', deps.controller.getStats);

  return router;
}
