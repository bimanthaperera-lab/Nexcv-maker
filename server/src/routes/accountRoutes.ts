import {
  ChangePasswordInputSchema,
  DeleteAccountInputSchema,
  UpdateAccountInputSchema,
} from '@nexcv/shared';
import { Router, type RequestHandler } from 'express';

import type { AccountController } from '../controllers/accountController.js';
import { validateRequest } from '../middleware/validate.js';

export interface AccountRouterDeps {
  controller: AccountController;
  requireAuth: RequestHandler;
  requireDb: RequestHandler;
  authRateLimiter: RequestHandler;
}

export function createAccountRouter(deps: AccountRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb);

  router.get('/me', deps.requireAuth, deps.controller.getMe);
  router.patch(
    '/me',
    deps.requireAuth,
    validateRequest({ body: UpdateAccountInputSchema }),
    deps.controller.updateMe,
  );
  router.patch(
    '/me/password',
    deps.authRateLimiter,
    deps.requireAuth,
    validateRequest({ body: ChangePasswordInputSchema }),
    deps.controller.changePassword,
  );
  router.delete(
    '/me',
    deps.authRateLimiter,
    deps.requireAuth,
    validateRequest({ body: DeleteAccountInputSchema }),
    deps.controller.deleteMe,
  );

  return router;
}
