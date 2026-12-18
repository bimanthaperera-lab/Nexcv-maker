import type { CookieOptions, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';

import type { Env } from '../config/env.js';
import type { UserPlan, UserRole } from '../models/User.js';
import { AppError } from './appError.js';

export const ACCESS_COOKIE_NAME = 'nexcv_access';
export const REFRESH_COOKIE_NAME = 'nexcv_refresh';

const AccessPayloadSchema = z.object({
  sub: z.string().min(1),
  role: z.enum(['user', 'admin']),
  plan: z.enum(['free', 'pro']),
  tv: z.number().int().min(0),
  typ: z.literal('access'),
});

const RefreshPayloadSchema = z.object({
  sub: z.string().min(1),
  tv: z.number().int().min(0),
  typ: z.literal('refresh'),
});

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  plan: UserPlan;
}

export interface AccessTokenPayload extends AuthenticatedUser {
  tv: number;
}

export interface RefreshTokenPayload {
  userId: string;
  tokenVersion: number;
}

const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationToMs(duration: string, fallbackMs: number): number {
  const match = /^(\d+)([smhd])$/i.exec(duration.trim());
  if (!match) {
    return fallbackMs;
  }
  const amount = Number.parseInt(match[1] ?? '0', 10);
  const unit = (match[2] ?? '').toLowerCase();
  const multiplier = UNIT_MS[unit];
  if (!Number.isFinite(amount) || amount <= 0 || !multiplier) {
    return fallbackMs;
  }
  return amount * multiplier;
}

export function signAccessToken(user: AccessTokenPayload, env: Env): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      plan: user.plan,
      tv: user.tv,
      typ: 'access',
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
      algorithm: 'HS256',
    },
  );
}

export function signRefreshToken(
  userId: string,
  tokenVersion: number,
  env: Env,
): string {
  return jwt.sign(
    {
      sub: userId,
      tv: tokenVersion,
      typ: 'refresh',
    },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
      algorithm: 'HS256',
    },
  );
}

export function verifyAccessToken(token: string, env: Env): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });
    const parsed = AccessPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token');
    }
    if (
      typeof parsed.data.tv !== 'number' ||
      !Number.isInteger(parsed.data.tv) ||
      parsed.data.tv < 0
    ) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token');
    }
    return {
      id: parsed.data.sub,
      role: parsed.data.role,
      plan: parsed.data.plan,
      tv: parsed.data.tv,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string, env: Env): RefreshTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    });
    const parsed = RefreshPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh token');
    }
    return {
      userId: parsed.data.sub,
      tokenVersion: parsed.data.tv,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired refresh token');
  }
}

function buildCookieBase(env: Env): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
  };
}

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
  env: Env,
): void {
  const base = buildCookieBase(env);
  res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    ...base,
    path: '/',
    maxAge: parseDurationToMs(env.JWT_ACCESS_EXPIRES_IN, 15 * 60 * 1000),
  });
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    ...base,
    path: '/api/v1/auth',
    maxAge: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
  });
}

export function clearAuthCookies(res: Response, env: Env): void {
  const base = buildCookieBase(env);
  res.clearCookie(ACCESS_COOKIE_NAME, { ...base, path: '/' });
  res.clearCookie(REFRESH_COOKIE_NAME, { ...base, path: '/api/v1/auth' });
}
