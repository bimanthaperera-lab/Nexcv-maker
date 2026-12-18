import type { Request, RequestHandler } from 'express';

import type { Env } from '../config/env.js';
import type { UserRole } from '../models/User.js';
import type { UserRepository } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  ACCESS_COOKIE_NAME,
  verifyAccessToken,
  type AuthenticatedUser,
} from '../utils/jwt.js';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function createRequireAuth(env: Env, userRepo: UserRepository): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const rawToken = cookies?.[ACCESS_COOKIE_NAME];

    if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const payload = verifyAccessToken(rawToken, env);
    const user = await userRepo.findById(payload.id);

    if (!user || user.tokenVersion !== payload.tv) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication expired or revoked');
    }

    if (user.isSuspended) {
      throw new AppError(403, 'FORBIDDEN', 'Account suspended');
    }

    (req as AuthenticatedRequest).authUser = {
      id: user.id,
      role: user.role,
      plan: user.plan,
    };
    next();
  });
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
