import type { ApiErrorResponse } from '@nexcv/shared';
import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { Env } from '../config/env.js';

export interface RateLimitConfig {
  windowMs?: number;
  limit?: number;
}

const DEFAULT_AUTH_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_AUTH_LIMIT = 30;
const TEST_AUTH_LIMIT = 1000;

const DEFAULT_UPLOAD_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_UPLOAD_LIMIT = 20;
const TEST_UPLOAD_LIMIT = 1000;

export function createAuthRateLimiter(
  env: Env,
  overrides: RateLimitConfig = {},
): RequestHandler {
  const windowMs = overrides.windowMs ?? DEFAULT_AUTH_WINDOW_MS;
  const limit =
    overrides.limit ?? (env.NODE_ENV === 'test' ? TEST_AUTH_LIMIT : DEFAULT_AUTH_LIMIT);

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      const payload: ApiErrorResponse = {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please wait and try again.',
        },
      };
      res.status(429).json(payload);
    },
  });
}

export function createUploadRateLimiter(
  env: Env,
  overrides: RateLimitConfig = {},
): RequestHandler {
  const windowMs = overrides.windowMs ?? DEFAULT_UPLOAD_WINDOW_MS;
  const limit =
    overrides.limit ??
    (env.NODE_ENV === 'test' ? TEST_UPLOAD_LIMIT : DEFAULT_UPLOAD_LIMIT);

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      const payload: ApiErrorResponse = {
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many upload attempts. Please wait and try again.',
        },
      };
      res.status(429).json(payload);
    },
  });
}
