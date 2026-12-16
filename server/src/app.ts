import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';

import type { Env } from './config/env.js';
import { createAuthController } from './controllers/authController.js';
import { createCvController } from './controllers/cvController.js';
import { createTemplateController } from './controllers/templateController.js';
import { createRequireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRateLimiter, type RateLimitConfig } from './middleware/rateLimit.js';
import { createRequireDb } from './middleware/requireDb.js';
import { MongooseCvRepository, type CvRepository } from './repositories/cvRepository.js';
import {
  MongooseTemplateRepository,
  type TemplateRepository,
} from './repositories/templateRepository.js';
import {
  MongooseUserRepository,
  type UserRepository,
} from './repositories/userRepository.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createCvRouter } from './routes/cvRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import {
  createAdminTemplateRouter,
  createPublicTemplateRouter,
} from './routes/templateRoutes.js';
import { AuthService } from './services/authService.js';
import { CvService } from './services/cvService.js';
import { TemplateService } from './services/templateService.js';
import { AppError } from './utils/appError.js';

const JSON_BODY_LIMIT = '1mb';

export interface AppDependencies {
  userRepo?: UserRepository;
  templateRepo?: TemplateRepository;
  cvRepo?: CvRepository;
  bypassDbCheck?: boolean;
  authRateLimit?: RateLimitConfig;
}

export function createApp(env: Env, deps: AppDependencies = {}): Express {
  const app = express();

  const userRepo = deps.userRepo ?? new MongooseUserRepository();
  const templateRepo = deps.templateRepo ?? new MongooseTemplateRepository();
  const cvRepo = deps.cvRepo ?? new MongooseCvRepository();
  const requireDb = createRequireDb(deps.bypassDbCheck ?? false);
  const requireAuth = createRequireAuth(env);
  const authRateLimiter = createAuthRateLimiter(env, deps.authRateLimit);

  const authService = new AuthService(userRepo, env);
  const templateService = new TemplateService(templateRepo);
  const cvService = new CvService(cvRepo);

  const authController = createAuthController(authService, env);
  const templateController = createTemplateController(templateService);
  const cvController = createCvController(cvService);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  app.use('/api/v1/health', createHealthRouter(env));
  app.use(
    '/api/v1/auth',
    createAuthRouter({
      controller: authController,
      requireAuth,
      requireDb,
      authRateLimiter,
    }),
  );
  app.use(
    '/api/v1/templates',
    createPublicTemplateRouter({
      controller: templateController,
      requireAuth,
      requireDb,
    }),
  );
  app.use(
    '/api/v1/admin/templates',
    createAdminTemplateRouter({
      controller: templateController,
      requireAuth,
      requireDb,
    }),
  );
  app.use(
    '/api/v1/cvs',
    createCvRouter({
      controller: cvController,
      requireAuth,
      requireDb,
    }),
  );

  app.use((req, _res, next) => {
    next(
      new AppError(
        404,
        'NOT_FOUND',
        `Route ${req.method} ${req.originalUrl} not found`,
      ),
    );
  });

  app.use(errorHandler);

  return app;
}
