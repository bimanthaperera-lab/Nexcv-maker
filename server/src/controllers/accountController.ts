import type {
  AccountQuotaSummaryResponse,
  ApiSuccess,
  ChangePasswordInput,
  ChangePasswordResponse,
  DeleteAccountInput,
  DeleteAccountResponse,
  UpdateAccountInput,
  UpdateAccountResponse,
} from '@nexcv/shared';
import type { RequestHandler, Response } from 'express';

import type { Env } from '../config/env.js';
import { getAuthUserOrThrow } from '../middleware/auth.js';
import type { AccountService } from '../services/accountService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { clearAuthCookies, setAuthCookies } from '../utils/jwt.js';

export interface AccountController {
  getMe: RequestHandler;
  updateMe: RequestHandler;
  changePassword: RequestHandler;
  deleteMe: RequestHandler;
}

function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  const body: ApiSuccess<T> = {
    success: true,
    data,
  };
  res.status(statusCode).json(body);
}

export function createAccountController(
  accountService: AccountService,
  env: Env,
): AccountController {
  return {
    getMe: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const summary = await accountService.getAccountSummary(authUser.id);
      sendSuccess<AccountQuotaSummaryResponse>(res, summary);
    }),

    updateMe: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const input = req.body as UpdateAccountInput;
      const result = await accountService.updateDisplayName(authUser.id, input);
      sendSuccess<UpdateAccountResponse>(res, result);
    }),

    changePassword: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const input = req.body as ChangePasswordInput;
      const result = await accountService.changePassword(authUser.id, input);
      setAuthCookies(
        res,
        { accessToken: result.accessToken, refreshToken: result.refreshToken },
        env,
      );
      sendSuccess<ChangePasswordResponse>(res, {
        user: result.user,
        passwordUpdated: true,
      });
    }),

    deleteMe: asyncHandler(async (req, res) => {
      const authUser = getAuthUserOrThrow(req);
      const input = req.body as DeleteAccountInput;
      const result = await accountService.deleteAccount(authUser.id, input);
      clearAuthCookies(res, env);
      sendSuccess<DeleteAccountResponse>(res, result);
    }),
  };
}
