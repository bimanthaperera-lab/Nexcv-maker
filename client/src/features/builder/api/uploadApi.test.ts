// @vitest-environment jsdom
import { CV_PHOTO_FIELD_NAME, CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../../lib/apiClient';
import {
  deleteCvPhotoApi,
  extractFilenameFromPhotoUrl,
  resolveCvPhotoDisplayUrl,
  uploadCvPhotoApi,
  validateCvPhotoFile,
} from './uploadApi';

const SAMPLE_FILENAME = 'user-42_123e4567-e89b-12d3-a456-426614174000.png';
const SAMPLE_PHOTO_URL = `/uploads/${SAMPLE_FILENAME}`;

function createMockFile(name: string, type: string, sizeBytes: number): File {
  const bytes = new Uint8Array(Math.min(sizeBytes, 16));
  const file = new File([bytes], name, { type });
  if (sizeBytes !== bytes.byteLength) {
    Object.defineProperty(file, 'size', { value: sizeBytes, configurable: true });
  }
  return file;
}

class MockXMLHttpRequest {
  static instances: MockXMLHttpRequest[] = [];
  static handler: ((xhr: MockXMLHttpRequest) => void) | null = null;

  method = '';
  url = '';
  async = true;
  timeout = 0;
  withCredentials = false;
  headers: Record<string, string> = {};
  sentBody: unknown = null;
  status = 0;
  responseText = '';
  aborted = false;

  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  ontimeout: (() => void) | null = null;

  constructor() {
    MockXMLHttpRequest.instances.push(this);
  }

  open(method: string, url: string, async = true) {
    this.method = method;
    this.url = url;
    this.async = async;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  abort() {
    this.aborted = true;
    this.onabort?.();
  }

  send(body: unknown) {
    this.sentBody = body;
    MockXMLHttpRequest.handler?.(this);
  }
}

afterEach(() => {
  MockXMLHttpRequest.instances = [];
  MockXMLHttpRequest.handler = null;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('validateCvPhotoFile', () => {
  it('accepts valid JPEG, PNG, and WebP files up to 2 MB', () => {
    expect(validateCvPhotoFile(createMockFile('a.jpg', 'image/jpeg', 1024))).toBeNull();
    expect(validateCvPhotoFile(createMockFile('b.png', 'image/png', CV_PHOTO_MAX_SIZE_BYTES))).toBeNull();
    expect(validateCvPhotoFile(createMockFile('c.webp', 'image/webp', 500))).toBeNull();
  });

  it('uses extension fallback only when file.type is empty', () => {
    expect(validateCvPhotoFile(createMockFile('headshot.jpeg', '', 512))).toBeNull();
    expect(validateCvPhotoFile(createMockFile('headshot.jpg', '', 512))).toBeNull();
    expect(validateCvPhotoFile(createMockFile('headshot.png', '', 512))).toBeNull();
    expect(validateCvPhotoFile(createMockFile('headshot.webp', '', 512))).toBeNull();
    expect(validateCvPhotoFile(createMockFile('vector.svg', '', 512))).toBe(
      'Please choose a JPEG, PNG, or WebP image.',
    );
    expect(validateCvPhotoFile(createMockFile('spoofed.png', 'image/svg+xml', 512))).toBe(
      'Please choose a JPEG, PNG, or WebP image.',
    );
  });

  it('rejects unsupported types, empty files, and files over 2 MB', () => {
    expect(validateCvPhotoFile(createMockFile('anim.gif', 'image/gif', 256))).toBe(
      'Please choose a JPEG, PNG, or WebP image.',
    );
    expect(validateCvPhotoFile(createMockFile('page.html', 'text/html', 256))).toBe(
      'Please choose a JPEG, PNG, or WebP image.',
    );
    expect(validateCvPhotoFile(createMockFile('doc.pdf', 'application/pdf', 256))).toBe(
      'Please choose a JPEG, PNG, or WebP image.',
    );
    expect(validateCvPhotoFile(createMockFile('empty.png', 'image/png', 0))).toBe(
      'The selected image file is empty.',
    );
    expect(
      validateCvPhotoFile(createMockFile('large.jpg', 'image/jpeg', CV_PHOTO_MAX_SIZE_BYTES + 1)),
    ).toBe('Photo must be 2 MB or smaller.');
  });
});

describe('extractFilenameFromPhotoUrl and resolveCvPhotoDisplayUrl', () => {
  it('extracts canonical photo filenames and rejects non-canonical URLs', () => {
    expect(extractFilenameFromPhotoUrl(SAMPLE_PHOTO_URL)).toBe(SAMPLE_FILENAME);
    expect(extractFilenameFromPhotoUrl(`  ${SAMPLE_PHOTO_URL}  `)).toBe(SAMPLE_FILENAME);
    expect(extractFilenameFromPhotoUrl('/uploads/../secret.png')).toBeNull();
    expect(extractFilenameFromPhotoUrl('https://evil.example/uploads/a.png')).toBeNull();
    expect(extractFilenameFromPhotoUrl('/uploads/not-a-uuid.png')).toBeNull();
    expect(extractFilenameFromPhotoUrl('')).toBeNull();
  });

  it('resolves /uploads paths against configured VITE_API_URL or window.location.origin', () => {
    expect(resolveCvPhotoDisplayUrl('   ')).toBe('');
    expect(resolveCvPhotoDisplayUrl('https://cdn.example.com/p.png')).toBe(
      'https://cdn.example.com/p.png',
    );
    expect(resolveCvPhotoDisplayUrl(SAMPLE_PHOTO_URL)).toBe(
      `${window.location.origin}${SAMPLE_PHOTO_URL}`,
    );

    vi.stubEnv('VITE_API_URL', 'https://api.nexcv.example/api/v1');
    expect(resolveCvPhotoDisplayUrl(SAMPLE_PHOTO_URL)).toBe(
      `https://api.nexcv.example${SAMPLE_PHOTO_URL}`,
    );
  });
});

describe('uploadCvPhotoApi', () => {
  it('sends multipart FormData with credentials, reports progress, and validates response', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
    const file = createMockFile('avatar.png', 'image/png', 4096);
    const progressValues: number[] = [];

    MockXMLHttpRequest.handler = (xhr) => {
      xhr.upload.onprogress?.(
        new ProgressEvent('progress', { lengthComputable: true, loaded: 1024, total: 4096 }),
      );
      xhr.upload.onprogress?.(
        new ProgressEvent('progress', { lengthComputable: true, loaded: 3072, total: 4096 }),
      );
      xhr.status = 201;
      xhr.responseText = JSON.stringify({
        success: true,
        data: { photoUrl: SAMPLE_PHOTO_URL, filename: SAMPLE_FILENAME },
      });
      xhr.onload?.();
    };

    const result = await uploadCvPhotoApi(file, {
      onProgress: (pct) => progressValues.push(pct),
    });

    expect(result).toEqual({ photoUrl: SAMPLE_PHOTO_URL, filename: SAMPLE_FILENAME });
    expect(progressValues).toEqual([25, 75, 100]);

    const xhr = MockXMLHttpRequest.instances[0];
    if (!xhr) throw new Error('Expected XHR instance');
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('/api/v1/uploads/photo');
    expect(xhr.timeout).toBe(30_000);
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.headers.Accept).toBe('application/json');
    expect(xhr.sentBody).toBeInstanceOf(FormData);
    expect((xhr.sentBody as FormData).get(CV_PHOTO_FIELD_NAME)).toBe(file);
  });

  it('aborts XHR cleanly when AbortSignal fires', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
    const controller = new AbortController();
    const file = createMockFile('avatar.png', 'image/png', 1024);

    MockXMLHttpRequest.handler = () => {
      // Wait for abort
    };

    const promise = uploadCvPhotoApi(file, { signal: controller.signal });
    controller.abort();

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(MockXMLHttpRequest.instances[0]?.aborted).toBe(true);
  });

  it('refreshes auth session once on 401 and retries upload', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { user: { id: 'u1' } } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    let attempt = 0;
    MockXMLHttpRequest.handler = (xhr) => {
      attempt += 1;
      if (attempt === 1) {
        xhr.status = 401;
        xhr.responseText = JSON.stringify({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Token expired' },
        });
      } else {
        xhr.status = 200;
        xhr.responseText = JSON.stringify({
          success: true,
          data: { photoUrl: SAMPLE_PHOTO_URL, filename: SAMPLE_FILENAME },
        });
      }
      xhr.onload?.();
    };

    const result = await uploadCvPhotoApi(createMockFile('avatar.png', 'image/png', 1024));
    expect(result.photoUrl).toBe(SAMPLE_PHOTO_URL);
    expect(MockXMLHttpRequest.instances).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe('/api/v1/auth/refresh');
  });

  it('maps 413, 429, and network errors to consumer-safe ApiClientError messages', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
    const file = createMockFile('avatar.png', 'image/png', 1024);

    MockXMLHttpRequest.handler = (xhr) => {
      xhr.status = 413;
      xhr.responseText = JSON.stringify({
        success: false,
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'MulterError: LIMIT_FILE_SIZE in UPLOAD_DIR' },
      });
      xhr.onload?.();
    };
    await expect(uploadCvPhotoApi(file)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(413);
      expect(apiErr.code).toBe('PAYLOAD_TOO_LARGE');
      expect(apiErr.message).toBe('Photo must be 2 MB or smaller.');
      expect(apiErr.message).not.toMatch(/Multer|UPLOAD_DIR/i);
      return true;
    });

    MockXMLHttpRequest.handler = (xhr) => {
      xhr.status = 429;
      xhr.responseText = JSON.stringify({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Redis throttle' },
      });
      xhr.onload?.();
    };
    await expect(uploadCvPhotoApi(file)).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many upload attempts. Please wait a moment and try again.',
    });

    MockXMLHttpRequest.handler = (xhr) => {
      xhr.onerror?.();
    };
    await expect(uploadCvPhotoApi(file)).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to upload photo right now. Please check your connection and try again.',
    });
  });

  it('sets xhr.timeout to 30_000 ms and maps ontimeout to consumer-safe ApiClientError', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
    const file = createMockFile('avatar.png', 'image/png', 1024);

    MockXMLHttpRequest.handler = (xhr) => {
      expect(xhr.timeout).toBe(30_000);
      xhr.ontimeout?.();
    };

    await expect(uploadCvPhotoApi(file)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(0);
      expect(apiErr.code).toBe('NETWORK_ERROR');
      expect(apiErr.message).toBe('Photo upload timed out. Please try again.');
      return true;
    });
    expect(MockXMLHttpRequest.instances[0]?.timeout).toBe(30_000);
  });
});

describe('deleteCvPhotoApi', () => {
  it('calls DELETE endpoint with optional cvId query param and validates response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, data: { deleted: true, filename: SAMPLE_FILENAME } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await deleteCvPhotoApi(SAMPLE_FILENAME, { cvId: 'cv-123' });
    expect(res).toEqual({ deleted: true, filename: SAMPLE_FILENAME });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/v1/uploads/photo/${encodeURIComponent(SAMPLE_FILENAME)}?cvId=cv-123`);
    expect(init.method).toBe('DELETE');
  });

  it('maps network errors, 502 responses, auth/rate/not-found errors, and invalid envelopes to consumer-safe ApiClientError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(0);
      expect(apiErr.code).toBe('NETWORK_ERROR');
      expect(apiErr.message).toBe(
        'Could not connect to remove your photo. Please check your connection and try again.',
      );
      expect(apiErr.message).not.toMatch(/Failed to fetch|Load failed|NexCV API/i);
      return true;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })),
    );
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(502);
      expect(apiErr.code).toBe('INTERNAL_ERROR');
      expect(apiErr.message).toBe('Unable to remove photo right now. Please try again.');
      expect(apiErr.message).not.toMatch(/502|Request failed|Bad Gateway/i);
      return true;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'NOT_FOUND', message: 'ENOENT /var/uploads/photo.png' },
          }),
          { status: 404, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Photo not found.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: string) => {
        if (input.includes('/auth/refresh')) {
          return Promise.resolve(new Response('', { status: 401 }));
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: false,
              error: { code: 'UNAUTHORIZED', message: 'JWT expired' },
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }),
    );
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Your session expired. Please sign in and try again.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'FORBIDDEN', message: 'Owner mismatch' },
          }),
          { status: 403, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission to remove this photo.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: { code: 'RATE_LIMITED', message: 'Redis throttle' },
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many photo requests. Please wait a moment and try again.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: true, data: { unexpected: true } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    await expect(deleteCvPhotoApi(SAMPLE_FILENAME)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.message).toBe('Unable to remove photo right now. Please try again.');
      expect(apiErr.message).not.toMatch(/envelope|Zod|Required/i);
      return true;
    });
  });
});
