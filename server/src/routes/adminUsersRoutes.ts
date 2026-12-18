import {
  AdminSuspendUserInputSchema,
  AdminUpdateUserInputSchema,
  AdminUserIdParamSchema,
  AdminUserListQuerySchema,
} from '@nexcv/shared';
import { Router, type RequestHandler } from 'express';

import type { AdminUsersController } from '../controllers/adminUsersController.js';
import { requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export interface AdminUsersRouterDeps {
  controller: AdminUsersController;
  requireAuth: RequestHandler;
  requireDb: RequestHandler;
}

export function createAdminUsersRouter(deps: AdminUsersRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb, deps.requireAuth, requireRole('admin'));

  router.get(
    '/',
    validateRequest({ query: AdminUserListQuerySchema }),
    deps.controller.list,
  );
  router.patch(
    '/:id',
    validateRequest({
      params: AdminUserIdParamSchema,
      body: AdminUpdateUserInputSchema,
    }),
    deps.controller.update,
  );
  router.post(
    '/:id/suspend',
    validateRequest({
      params: AdminUserIdParamSchema,
      body: AdminSuspendUserInputSchema,
    }),
    deps.controller.setSuspended,
  );
  router.post(
    '/:id/revoke-sessions',
    validateRequest({ params: AdminUserIdParamSchema }),
    deps.controller.revokeSessions,
  );
  router.post(
    '/:id/reset-quota',
    validateRequest({ params: AdminUserIdParamSchema }),
    deps.controller.resetQuota,
  );
  router.delete(
    '/:id',
    validateRequest({ params: AdminUserIdParamSchema }),
    deps.controller.remove,
  );

  return router;
}
