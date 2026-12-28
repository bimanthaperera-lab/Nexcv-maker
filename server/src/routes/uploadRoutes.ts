import { Router, type RequestHandler } from 'express';

import type { UploadController } from '../controllers/uploadController.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface UploadApiRouterDeps {
  requireDb: RequestHandler;
  requireAuth: RequestHandler;
  uploadRateLimiter?: RequestHandler;
  photoUploadMiddleware: RequestHandler;
  uploadController: UploadController;
}

export interface UploadStaticRouterDeps {
  uploadController: UploadController;
}

export function createUploadApiRouter({
  requireDb,
  requireAuth,
  uploadRateLimiter,
  photoUploadMiddleware,
  uploadController,
}: UploadApiRouterDeps): Router {
  const router = Router();
  const handlers: RequestHandler[] = [
    requireDb,
    requireAuth,
    ...(uploadRateLimiter ? [uploadRateLimiter] : []),
    photoUploadMiddleware,
    asyncHandler(uploadController.uploadPhoto),
  ];

  router.post('/photo', ...handlers);

  return router;
}

export function createUploadStaticRouter({
  uploadController,
}: UploadStaticRouterDeps): Router {
  const router = Router();

  router.get('/:filename', asyncHandler(uploadController.servePhoto));
  router.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Photo not found'));
  });

  return router;
}
