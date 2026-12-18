import type { AdminStatsResponse, ApiSuccess } from '@nexcv/shared';
import type { RequestHandler } from 'express';

import type { AdminStatsService } from '../services/adminStatsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface AdminStatsController {
  getStats: RequestHandler;
}

export function createAdminStatsController(
  adminStatsService: AdminStatsService,
): AdminStatsController {
  return {
    getStats: asyncHandler(async (_req, res) => {
      const stats = await adminStatsService.getDashboardStats();
      const body: ApiSuccess<AdminStatsResponse> = {
        success: true,
        data: stats,
      };
      res.status(200).json(body);
    }),
  };
}
