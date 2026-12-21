import { LoginInputSchema, RegisterInputSchema } from '@nexcv/shared';
import { Router, type RequestHandler } from 'express';

import type { AuthController } from '../controllers/authController.js';
import { validateRequest } from '../middleware/validate.js';

export interface AuthRouterDeps {
  controller: AuthController;
  requireAuth: RequestHandler;
  requireDb: RequestHandler;
  authRateLimiter: RequestHandler;
}

export function createAuthRouter(deps: AuthRouterDeps): Router {
  const router = Router();

  router.use(deps.requireDb);

  router.post(
    '/register',
    deps.authRateLimiter,
    validateRequest({ body: RegisterInputSchema }),
    deps.controller.register,
  );
  router.post(
    '/login',
    deps.authRateLimiter,
    validateRequest({ body: LoginInputSchema }),
    deps.controller.login,
  );
  router.post('/refresh', deps.authRateLimiter, deps.controller.refresh);
  router.post('/logout', deps.controller.logout);
  router.post('/logout-all', deps.requireAuth, deps.controller.logoutAll);
  router.get('/me', deps.requireAuth, deps.controller.me);

  return router;
}
