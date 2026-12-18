import type { AdminStatsResponse } from '@nexcv/shared';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/apiClient';

export const ADMIN_STATS_QUERY_KEY = ['admin', 'stats'] as const;

export function getAdminStatsApi(): Promise<AdminStatsResponse> {
  return apiRequest<AdminStatsResponse>('/admin/stats', { method: 'GET' });
}

export function useAdminStats() {
  return useQuery<AdminStatsResponse>({
    queryKey: ADMIN_STATS_QUERY_KEY,
    queryFn: getAdminStatsApi,
    retry: false,
    staleTime: 30_000,
  });
}
