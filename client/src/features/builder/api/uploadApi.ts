import {
  CV_PHOTO_ALLOWED_MIME_TYPES,
  CV_PHOTO_FIELD_NAME,
  CV_PHOTO_FILENAME_REGEX,
  CV_PHOTO_MAX_SIZE_BYTES,
  CV_PHOTO_URL_REGEX,
  DeleteCvPhotoResponseSchema,
  ERROR_CODES,
  UploadCvPhotoResponseSchema,
  type DeleteCvPhotoResponse,
  type ErrorCode,
  type UploadCvPhotoResponse,
} from '@nexcv/shared';
import {
  ApiClientError,
  apiRequest,
  buildApiUrl,
  refreshAuthSession,
  type ClientErrorCode,
} from '../../../lib/apiClient';

const ALLOWED_EXTENSION_FALLBACK_REGEX = /\.(?:jpe?g|png|webp)$/i;
const ALLOWED_MIME_SET = new Set<string>(CV_PHOTO_ALLOWED_MIME_TYPES);
const ERROR_CODE_SET = new Set<string>(ERROR_CODES);
const UPLOAD_TIMEOUT_MS = 30_000;

export interface UploadCvPhotoOptions {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') return new DOMException('Upload cancelled', 'AbortError');
  return Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseJsonSafely(text: string): unknown {
  if (text.trim().length === 0) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}

function extractEnvelopeErrorCode(payload: unknown): ErrorCode | null {
  if (!isRecord(payload) || !isRecord(payload.error)) return null;
  const candidate = payload.error.code;
  return typeof candidate === 'string' && ERROR_CODE_SET.has(candidate)
    ? (candidate as ErrorCode)
    : null;
}

function mapUploadHttpError(status: number, payload: unknown): ApiClientError {
  const envelopeCode = extractEnvelopeErrorCode(payload);
  const rules: Array<[boolean, ClientErrorCode, string]> = [
    [status === 413 || envelopeCode === 'PAYLOAD_TOO_LARGE', 'PAYLOAD_TOO_LARGE', 'Photo must be 2 MB or smaller.'],
    [status === 401 || envelopeCode === 'UNAUTHORIZED', 'UNAUTHORIZED', 'Your session has expired. Please sign in and try uploading again.'],
    [status === 403 || envelopeCode === 'FORBIDDEN', 'FORBIDDEN', 'You do not have permission to upload a photo.'],
    [status === 429 || envelopeCode === 'RATE_LIMITED', 'RATE_LIMITED', 'Too many upload attempts. Please wait a moment and try again.'],
    [status === 400 || envelopeCode === 'VALIDATION_ERROR' || envelopeCode === 'BAD_REQUEST', 'VALIDATION_ERROR', 'Please choose a valid JPEG, PNG, or WebP image (2 MB max).'],
    [status >= 500 || envelopeCode === 'SERVICE_UNAVAILABLE' || envelopeCode === 'INTERNAL_ERROR', status === 503 ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_ERROR', 'Photo upload is temporarily unavailable. Please try again.'],
  ];
  const matched = rules.find(([condition]) => condition);
  return new ApiClientError({
    status,
    code: envelopeCode ?? matched?.[1] ?? 'INVALID_RESPONSE',
    message: matched?.[2] ?? 'Could not upload your photo. Please try again.',
  });
}

function getConfiguredApiOrigin(): string | null {
  const env = import.meta.env as Record<string, unknown> | undefined;
  for (const candidate of [env?.VITE_API_URL, env?.VITE_API_BASE_URL]) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    if (!/^https?:\/\//i.test(trimmed)) continue;
    try {
      return new URL(trimmed).origin;
    } catch {
      continue;
    }
  }
  return null;
}

export function validateCvPhotoFile(file: File): string | null {
  const normalizedType = file.type.trim().toLowerCase();
  const hasAllowedType =
    normalizedType.length > 0
      ? ALLOWED_MIME_SET.has(normalizedType)
      : ALLOWED_EXTENSION_FALLBACK_REGEX.test(file.name.trim());

  if (!hasAllowedType) return 'Please choose a JPEG, PNG, or WebP image.';
  if (file.size <= 0) return 'The selected image file is empty.';
  if (file.size > CV_PHOTO_MAX_SIZE_BYTES) return 'Photo must be 2 MB or smaller.';
  return null;
}

export function extractFilenameFromPhotoUrl(photoUrl: string): string | null {
  const trimmed = photoUrl.trim();
  if (!CV_PHOTO_URL_REGEX.test(trimmed)) return null;
  const filename = trimmed.slice('/uploads/'.length);
  return CV_PHOTO_FILENAME_REGEX.test(filename) ? filename : null;
}

export function resolveCvPhotoDisplayUrl(photoUrl: string): string {
  const trimmed = photoUrl.trim();
  if (trimmed.length === 0 || !trimmed.startsWith('/uploads/')) return trimmed;

  const configuredOrigin = getConfiguredApiOrigin();
  if (configuredOrigin) return `${configuredOrigin}${trimmed}`;

  if (typeof window !== 'undefined' && window.location) {
    const { protocol, origin } = window.location;
    if ((protocol === 'http:' || protocol === 'https:') && origin && origin !== 'null') {
      return `${origin}${trimmed}`;
    }
  }
  return trimmed;
}

function sendUploadXhr(file: File, options?: UploadCvPhotoOptions): Promise<{ status: number; responseText: string }> {
  const { onProgress, signal } = options ?? {};

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (cb: () => void) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', handleAbort);
      cb();
    };
    const handleAbort = () => {
      xhr.abort();
      finish(() => reject(createAbortError()));
    };

    signal?.addEventListener('abort', handleAbort, { once: true });
    xhr.open('POST', buildApiUrl('/uploads/photo'), true);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');

    if (xhr.upload) {
      xhr.upload.onprogress = (event: ProgressEvent) => {
        if (!onProgress) return;
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100))));
        } else if (file.size > 0 && event.loaded > 0) {
          onProgress(Math.min(99, Math.max(0, Math.round((event.loaded / file.size) * 100))));
        }
      };
    }

    const rejectNetwork = (message: string) =>
      finish(() => reject(new ApiClientError({ status: 0, code: 'NETWORK_ERROR', message })));

    xhr.onload = () => finish(() => resolve({ status: xhr.status, responseText: xhr.responseText ?? '' }));
    xhr.onabort = () => finish(() => reject(createAbortError()));
    xhr.onerror = () =>
      rejectNetwork('Unable to upload photo right now. Please check your connection and try again.');
    xhr.ontimeout = () => rejectNetwork('Photo upload timed out. Please try again.');

    const formData = new FormData();
    formData.append(CV_PHOTO_FIELD_NAME, file);
    xhr.send(formData);
  });
}

export async function uploadCvPhotoApi(
  file: File,
  options?: UploadCvPhotoOptions,
): Promise<UploadCvPhotoResponse> {
  let result = await sendUploadXhr(file, options);
  if (result.status === 401 && !options?.signal?.aborted) {
    const refreshed = await refreshAuthSession();
    if (options?.signal?.aborted) throw createAbortError();
    if (refreshed) result = await sendUploadXhr(file, options);
  }

  const payload = parseJsonSafely(result.responseText);
  if (result.status < 200 || result.status >= 300) {
    throw mapUploadHttpError(result.status, payload);
  }

  const envelopeData = isRecord(payload) && 'data' in payload ? payload.data : null;
  const parsed = UploadCvPhotoResponseSchema.safeParse(envelopeData);
  if (!parsed.success) {
    throw new ApiClientError({
      status: result.status,
      code: 'INVALID_RESPONSE',
      message: 'We could not complete your photo upload. Please try again.',
    });
  }

  options?.onProgress?.(100);
  return parsed.data;
}

function mapDeleteError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    if (error.status === 404 || error.code === 'NOT_FOUND') {
      return new ApiClientError({
        status: 404,
        code: 'NOT_FOUND',
        message: 'Photo not found.',
      });
    }
    if (error.status === 401 || error.code === 'UNAUTHORIZED') {
      return new ApiClientError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Your session expired. Please sign in and try again.',
      });
    }
    if (error.status === 403 || error.code === 'FORBIDDEN') {
      return new ApiClientError({
        status: 403,
        code: 'FORBIDDEN',
        message: 'You do not have permission to remove this photo.',
      });
    }
    if (error.status === 429 || error.code === 'RATE_LIMITED') {
      return new ApiClientError({
        status: 429,
        code: 'RATE_LIMITED',
        message: 'Too many photo requests. Please wait a moment and try again.',
      });
    }
    if (
      error.status >= 500 ||
      error.code === 'SERVICE_UNAVAILABLE' ||
      error.code === 'INTERNAL_ERROR'
    ) {
      return new ApiClientError({
        status: error.status >= 500 ? error.status : 500,
        code:
          error.status === 503 || error.code === 'SERVICE_UNAVAILABLE'
            ? 'SERVICE_UNAVAILABLE'
            : 'INTERNAL_ERROR',
        message: 'Unable to remove photo right now. Please try again.',
      });
    }
    if (error.status === 0 || error.code === 'NETWORK_ERROR') {
      return new ApiClientError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Could not connect to remove your photo. Please check your connection and try again.',
      });
    }
    return new ApiClientError({
      status: error.status,
      code: error.code,
      message: 'Unable to remove photo right now. Please try again.',
    });
  }

  return new ApiClientError({
    status: 0,
    code: 'INVALID_RESPONSE',
    message: 'Unable to remove photo right now. Please try again.',
  });
}

export async function deleteCvPhotoApi(
  filename: string,
  options?: { cvId?: string },
): Promise<DeleteCvPhotoResponse> {
  const basePath = `/uploads/photo/${encodeURIComponent(filename)}`;
  const cvId = options?.cvId?.trim();
  const path = cvId ? `${basePath}?cvId=${encodeURIComponent(cvId)}` : basePath;
  try {
    const data = await apiRequest<unknown>(path, { method: 'DELETE' });
    return DeleteCvPhotoResponseSchema.parse(data);
  } catch (error: unknown) {
    throw mapDeleteError(error);
  }
}
