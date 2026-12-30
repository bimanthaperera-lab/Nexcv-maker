import type {
  ApiErrorResponse,
  ApiListSuccess,
  ApiSuccess,
  ErrorCode,
  PaginationMeta,
} from '@nexcv/shared';

export type ClientErrorCode = ErrorCode | 'NETWORK_ERROR' | 'INVALID_RESPONSE';

const DEFAULT_API_BASE_URL = '/api/v1';
const DEFAULT_TIMEOUT_MS = 15_000;

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ClientErrorCode;
  public readonly details?: unknown;

  constructor(params: {
    message: string;
    status: number;
    code: ClientErrorCode;
    details?: unknown;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
  }
}

export function getSafeApiErrorMessage(error: unknown, fallback: string): string {
  if (
    error instanceof ApiClientError &&
    error.code !== 'NETWORK_ERROR' &&
    error.code !== 'INVALID_RESPONSE' &&
    error.message.trim().length > 0
  ) {
    return error.message;
  }
  return fallback;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
  skipAuthRefresh?: boolean;
}

export interface ApiListResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

let inFlightRefresh: Promise<boolean> | null = null;

export async function refreshAuthSession(): Promise<boolean> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }
  inFlightRefresh = (async () => {
    try {
      const response = await fetch(buildApiUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

function shouldAttemptRefresh(path: string, status: number, skipAuthRefresh?: boolean): boolean {
  if (skipAuthRefresh || status !== 401) {
    return false;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return !normalized.startsWith('/auth/');
}

function getApiBaseUrl(): string {
  const configured = import.meta.env?.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE_URL;
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!isRecord(value) || !isRecord(value.error)) {
    return false;
  }
  return typeof value.error.code === 'string' && typeof value.error.message === 'string';
}

function isApiSuccess<T>(value: unknown): value is ApiSuccess<T> {
  return isRecord(value) && 'data' in value;
}

function isPaginationMeta(value: unknown): value is PaginationMeta {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.page === 'number' &&
    typeof value.pageSize === 'number' &&
    typeof value.totalItems === 'number' &&
    typeof value.totalPages === 'number'
  );
}

function isApiListSuccess<T>(value: unknown): value is ApiListSuccess<T> {
  return (
    isRecord(value) &&
    value.success === true &&
    Array.isArray(value.data) &&
    isPaginationMeta(value.pagination)
  );
}

function prepareBody(
  body: unknown,
  headers: Headers,
): BodyInit | undefined {
  if (body === undefined || body === null) {
    return undefined;
  }
  if (
    typeof body === 'string' ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  ) {
    return body;
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return JSON.stringify(body);
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim().length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function executeApiRequest(
  path: string,
  options: ApiRequestOptions = {},
): Promise<{ status: number; payload: unknown }> {
  const {
    body,
    headers: initHeaders,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    skipAuthRefresh,
    ...rest
  } = options;

  const headers = new Headers(initHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason);
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timeoutId = globalThis.setTimeout(() => {
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), {
      ...rest,
      headers,
      body: prepareBody(body, headers),
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message.length > 0
        ? error.message
        : 'Unable to reach the NexCV API server.';
    throw new ApiClientError({
      message,
      status: 0,
      code: 'NETWORK_ERROR',
    });
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  if (shouldAttemptRefresh(path, response.status, skipAuthRefresh)) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      return executeApiRequest(path, { ...options, skipAuthRefresh: true });
    }
  }

  if (response.status === 204) {
    return { status: 204, payload: null };
  }

  const payload = await parseJsonSafely(response);

  if (!response.ok) {
    if (isApiErrorResponse(payload)) {
      throw new ApiClientError({
        message: payload.error.message,
        status: response.status,
        code: payload.error.code,
        details: payload.error.details,
      });
    }
    throw new ApiClientError({
      message: `Request failed with status ${response.status}.`,
      status: response.status,
      code: 'INVALID_RESPONSE',
    });
  }

  return { status: response.status, payload };
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { status, payload } = await executeApiRequest(path, options);

  if (status === 204) {
    return undefined as T;
  }

  if (isApiSuccess<T>(payload)) {
    return payload.data;
  }

  throw new ApiClientError({
    message: 'Server returned an unexpected response envelope.',
    status,
    code: 'INVALID_RESPONSE',
  });
}

export async function apiListRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiListResult<T>> {
  const { status, payload } = await executeApiRequest(path, options);

  if (isApiListSuccess<T>(payload)) {
    return {
      items: payload.data,
      pagination: payload.pagination,
    };
  }

  throw new ApiClientError({
    message: 'Server returned an unexpected list response envelope.',
    status,
    code: 'INVALID_RESPONSE',
  });
}
