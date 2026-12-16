import { useQuery } from '@tanstack/react-query';
import { ApiClientError, apiRequest } from '../lib/apiClient';

export interface SystemHealthPayload {
  status: string;
  pdfEngine?: string;
  timestamp?: string;
}

export interface SystemHealthResult {
  payload: SystemHealthPayload;
  latencyMs: number;
  checkedAt: string;
}

async function fetchSystemHealth(signal?: AbortSignal): Promise<SystemHealthResult> {
  const startedAt = performance.now();
  const payload = await apiRequest<SystemHealthPayload>('/health', {
    method: 'GET',
    signal,
    timeoutMs: 4_000,
  });
  const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  return {
    payload,
    latencyMs,
    checkedAt: new Date().toISOString(),
  };
}

export function useSystemHealth() {
  const query = useQuery<SystemHealthResult, ApiClientError>({
    queryKey: ['system', 'health'],
    queryFn: ({ signal }) => fetchSystemHealth(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const state: 'checking' | 'online' | 'offline' = query.isPending
    ? 'checking'
    : query.isSuccess
      ? 'online'
      : 'offline';

  return {
    state,
    data: query.data,
    error: query.error,
    isRefetching: query.isRefetching,
    recheck: () => void query.refetch(),
  };
}
