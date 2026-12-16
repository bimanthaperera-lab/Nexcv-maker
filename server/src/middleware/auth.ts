import type { Request, RequestHandler } from 'express';

import type { Env } from '../config/env.js';
import type { UserRole } from '../models/User.js';
import { AppError } from '../utils/appError.js';
import {
  ACCESS_COOKIE_NAME,
  verifyAccessToken,
  type AuthenticatedUser,
} from '../utils/jwt.js';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function createRequireAuth(env: Env): RequestHandler {
  return (req, _res, next) => {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const rawToken = cookies?.[ACCESS_COOKIE_NAME];

    if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    try {
      const user = verifyAccessToken(rawToken, env);
      (req as AuthenticatedRequest).authUser = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    const authUser = (req as AuthenticatedRequest).authUser;
    if (!authUser) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(authUser.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions for this action'));
      return;
    }
    next();
  };
}

export function getAuthUserOrThrow(req: Request): AuthenticatedUser {
  const authUser = (req as AuthenticatedRequest).authUser;
  if (!authUser) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return authUser;
}
