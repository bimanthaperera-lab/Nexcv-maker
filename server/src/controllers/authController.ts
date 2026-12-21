import type {
  ApiSuccess,
  LoginInput,
  LogoutAllResponse,
  RegisterInput,
  UserProfile,
} from '@nexcv/shared';
import type { RequestHandler } from 'express';

import type { Env } from '../config/env.js';
import { getAuthUserOrThrow } from '../middleware/auth.js';
import type { AuthService } from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
  verifyAccessToken,
} from '../utils/jwt.js';

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
  refresh: RequestHandler;
  logout: RequestHandler;
  logoutAll: RequestHandler;
  me: RequestHandler;
}

export function createAuthController(authService: AuthService, env: Env): AuthController {
  return {
    register: asyncHandler(async (req, res) => {
      const input = req.body as RegisterInput;
      const session = await authService.register(input);
      setAuthCookies(res, session, env);
      const body: ApiSuccess<{ user: UserProfile }> = {
        success: true,
        data: { user: session.user },
      };
      res.status(201).json(body);
    }),

    login: asyncHandler(async (req, res) => {
      const input = req.body as LoginInput;
      const session = await authService.login(input);
      setAuthCookies(res, session, env);
      const body: ApiSuccess<{ user: UserProfile }> = {
        success: true,
        data: { user: session.user },
      };
      res.status(200).json(body);
    }),

    refresh: asyncHandler(async (req, res) => {
      const cookies = req.cookies as Record<string, unknown> | undefined;
      const rawRefresh =
        typeof cookies?.[REFRESH_COOKIE_NAME] === 'string'
          ? cookies[REFRESH_COOKIE_NAME]
          : undefined;
      try {
        const session = await authService.refresh(rawRefresh);
        setAuthCookies(res, session, env);
        const body: ApiSuccess<{ user: UserProfile }> = {
          success: true,
          data: { user: session.user },
        };
        res.status(200).json(body);
      } catch (error) {
        clearAuthCookies(res, env);
        throw error;
      }
    }),

    logout: asyncHandler(async (req, res) => {
      const cookies = req.cookies as Record<string, unknown> | undefined;
      const rawAccess =
        typeof cookies?.[ACCESS_COOKIE_NAME] === 'string'
          ? cookies[ACCESS_COOKIE_NAME]
          : undefined;
      const rawRefresh =
        typeof cookies?.[REFRESH_COOKIE_NAME] === 'string'
          ? cookies[REFRESH_COOKIE_NAME]
          : undefined;

      let userId: string | undefined;
      if (rawAccess) {
        try {
          userId = verifyAccessToken(rawAccess, env).id;
        } catch {
          // Fall back to refresh token lookup in AuthService.logout
        }
      }

      await authService.logout({ userId, refreshToken: rawRefresh });
      clearAuthCookies(res, env);
      const body: ApiSuccess<{ loggedOut: true }> = {
        success: true,
        data: { loggedOut: true },
      };
      res.status(200).json(body);
    }),

    logoutAll: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const result = await authService.logoutAll(authUser.id);
      clearAuthCookies(res, env);
      const body: ApiSuccess<LogoutAllResponse> = {
        success: true,
        data: result,
      };
      res.status(200).json(body);
    }),

    me: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const user = await authService.getCurrentUser(authUser.id);
      const body: ApiSuccess<{ user: UserProfile }> = {
        success: true,
        data: { user },
      };
      res.status(200).json(body);
    }),
  };
}
