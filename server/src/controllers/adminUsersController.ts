import type {
  AdminDeleteUserResponse,
  AdminResetQuotaResponse,
  AdminRevokeSessionsResponse,
  AdminSuspendUserInput,
  AdminUpdateUserInput,
  AdminUserIdParam,
  AdminUserListQuery,
  AdminUserSummary,
  ApiListSuccess,
  ApiSuccess,
  PaginationMeta,
} from '@nexcv/shared';
import type { RequestHandler, Response } from 'express';

import { getAuthUserOrThrow } from '../middleware/auth.js';
import type { AdminUsersService } from '../services/adminUsersService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface AdminUsersController {
  list: RequestHandler;
  update: RequestHandler;
  setSuspended: RequestHandler;
  revokeSessions: RequestHandler;
  resetQuota: RequestHandler;
  remove: RequestHandler;
}

function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  const body: ApiSuccess<T> = {
    success: true,
    data,
  };
  res.status(statusCode).json(body);
}

function sendListSuccess<T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta,
  statusCode = 200,
): void {
  const body: ApiListSuccess<T> = {
    success: true,
    data,
    pagination,
  };
  res.status(statusCode).json(body);
}

export function createAdminUsersController(
  adminUsersService: AdminUsersService,
): AdminUsersController {
  return {
    list: asyncHandler(async (req, res) => {
      const query = req.query as unknown as AdminUserListQuery;
      const result = await adminUsersService.listUsers(query);
      sendListSuccess<AdminUserSummary>(res, result.items, result.pagination);
    }),

    update: asyncHandler(async (req, res) => {
      const actor = getAuthUserOrThrow(req);
      const { id } = req.params as AdminUserIdParam;
      const input = req.body as AdminUpdateUserInput;
      const updated = await adminUsersService.updateUser(actor.id, id, input);
      sendSuccess<AdminUserSummary>(res, updated);
    }),

    setSuspended: asyncHandler(async (req, res) => {
      const actor = getAuthUserOrThrow(req);
      const { id } = req.params as AdminUserIdParam;
      const { suspended } = req.body as AdminSuspendUserInput;
      const updated = await adminUsersService.setUserSuspended(actor.id, id, suspended);
      sendSuccess<AdminUserSummary>(res, updated);
    }),

    revokeSessions: asyncHandler(async (req, res) => {
      const { id } = req.params as AdminUserIdParam;
      const result = await adminUsersService.revokeUserSessions(id);
      sendSuccess<AdminRevokeSessionsResponse>(res, result);
    }),

    resetQuota: asyncHandler(async (req, res) => {
      const { id } = req.params as AdminUserIdParam;
      const result = await adminUsersService.resetUserMonthlyQuota(id);
      sendSuccess<AdminResetQuotaResponse>(res, result);
    }),

    remove: asyncHandler(async (req, res) => {
      const actor = getAuthUserOrThrow(req);
      const { id } = req.params as AdminUserIdParam;
      const result = await adminUsersService.deleteUser(actor.id, id);
      sendSuccess<AdminDeleteUserResponse>(res, result);
    }),
  };
}
