import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';

import type { Env } from './config/env.js';
import { createAccountController } from './controllers/accountController.js';
import { createAdminStatsController } from './controllers/adminStatsController.js';
import { createAdminUsersController } from './controllers/adminUsersController.js';
import { createAuthController } from './controllers/authController.js';
import { createCvController } from './controllers/cvController.js';
import { createTemplateController } from './controllers/templateController.js';
import { UploadController } from './controllers/uploadController.js';
import { createRequireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createPhotoUploadMiddleware } from './middleware/photoUpload.js';
import {
  createAuthRateLimiter,
  createUploadRateLimiter,
  type RateLimitConfig,
} from './middleware/rateLimit.js';
import { createRequireDb } from './middleware/requireDb.js';
import { MongooseCvRepository, type CvRepository } from './repositories/cvRepository.js';
import {
  MongooseTemplateRepository,
  type TemplateRepository,
} from './repositories/templateRepository.js';
import {
  MongooseUsageQuotaRepository,
  type UsageQuotaRepository,
} from './repositories/usageQuotaRepository.js';
import {
  MongooseUserRepository,
  type UserRepository,
} from './repositories/userRepository.js';
import { createAccountRouter } from './routes/accountRoutes.js';
import { createAdminStatsRouter } from './routes/adminStatsRoutes.js';
import { createAdminUsersRouter } from './routes/adminUsersRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createCvRouter } from './routes/cvRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import {
  createAdminTemplateRouter,
  createPublicTemplateRouter,
} from './routes/templateRoutes.js';
import {
  createUploadApiRouter,
  createUploadStaticRouter,
} from './routes/uploadRoutes.js';
import { AccountService } from './services/accountService.js';
import { AdminStatsService } from './services/adminStatsService.js';
import { AdminUsersService } from './services/adminUsersService.js';
import { AuthService } from './services/authService.js';
import { CvService } from './services/cvService.js';
import { TemplateService } from './services/templateService.js';
import { UploadService } from './services/uploadService.js';
import { AppError } from './utils/appError.js';

const JSON_BODY_LIMIT = '1mb';

export interface AppDependencies {
  userRepo?: UserRepository;
  templateRepo?: TemplateRepository;
  cvRepo?: CvRepository;
  usageQuotaRepo?: UsageQuotaRepository;
  bypassDbCheck?: boolean;
  authRateLimit?: RateLimitConfig;
  uploadRateLimit?: RateLimitConfig;
}

export function createApp(env: Env, deps: AppDependencies = {}): Express {
  const app = express();

  const userRepo = deps.userRepo ?? new MongooseUserRepository();
  const templateRepo = deps.templateRepo ?? new MongooseTemplateRepository();
  const cvRepo = deps.cvRepo ?? new MongooseCvRepository();
  const usageQuotaRepo = deps.usageQuotaRepo ?? new MongooseUsageQuotaRepository();
  const requireDb = createRequireDb(deps.bypassDbCheck ?? false);
  const requireAuth = createRequireAuth(env, userRepo);
  const authRateLimiter = createAuthRateLimiter(env, deps.authRateLimit);
  const uploadRateLimiter = createUploadRateLimiter(env, deps.uploadRateLimit);
  const photoUploadMiddleware = createPhotoUploadMiddleware();

  const authService = new AuthService(userRepo, env);
  const accountService = new AccountService({ userRepo, cvRepo, usageQuotaRepo, env });
  const templateService = new TemplateService(templateRepo);
  const cvService = new CvService(cvRepo, env.UPLOAD_DIR);
  const uploadService = new UploadService(env.UPLOAD_DIR, cvRepo);
  const adminStatsService = new AdminStatsService({
    userRepo,
    cvRepo,
    templateRepo,
    usageQuotaRepo,
  });
  const adminUsersService = new AdminUsersService({
    userRepo,
    cvRepo,
    usageQuotaRepo,
    uploadDir: env.UPLOAD_DIR,
  });

  const authController = createAuthController(authService, env);
  const accountController = createAccountController(accountService, env);
  const templateController = createTemplateController(templateService);
  const cvController = createCvController(cvService);
  const uploadController = new UploadController(uploadService);
  const adminStatsController = createAdminStatsController(adminStatsService);
  const adminUsersController = createAdminUsersController(adminUsersService);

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
    '/api/v1/users',
    createAccountRouter({
      controller: accountController,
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
    '/api/v1/admin/stats',
    createAdminStatsRouter({
      controller: adminStatsController,
      requireAuth,
      requireDb,
    }),
  );
  app.use(
    '/api/v1/admin/users',
    createAdminUsersRouter({
      controller: adminUsersController,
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
  app.use(
    '/api/v1/uploads',
    createUploadApiRouter({
      requireDb,
      requireAuth,
      uploadRateLimiter,
      photoUploadMiddleware,
      uploadController,
    }),
  );
  app.use(
    '/uploads',
    createUploadStaticRouter({
      uploadController,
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
