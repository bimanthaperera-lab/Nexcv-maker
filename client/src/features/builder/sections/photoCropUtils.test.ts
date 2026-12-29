// @vitest-environment jsdom
import { CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PHOTO_TRANSFORM,
  PHOTO_EXPORT_SIZE_PX,
  clampRotationDeg,
  clampZoom,
  computePhotoLayout,
  exportAdjustedPhotoToFile,
  isSafeCvPhotoUrl,
  loadAdjustImageSource,
  wrapRotationDeg,
} from './photoCropUtils';

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

function stubObjectUrlMocks(urlValue = 'blob:mock-photo') {
  const createSpy = vi.fn().mockReturnValue(urlValue);
  const revokeSpy = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', { value: createSpy, configurable: true, writable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revokeSpy, configurable: true, writable: true });
  return { createSpy, revokeSpy };
}

function createMockImage(naturalWidth: number, naturalHeight: number): HTMLImageElement {
  const img = document.createElement('img');
  Object.defineProperty(img, 'naturalWidth', { value: naturalWidth, configurable: true });
  Object.defineProperty(img, 'naturalHeight', { value: naturalHeight, configurable: true });
  return img;
}

function createSizedBlob(sizeBytes: number, type: string): Blob {
  const blob = new Blob([new Uint8Array(Math.min(sizeBytes, 16))], { type });
  if (sizeBytes !== blob.size) {
    Object.defineProperty(blob, 'size', { value: sizeBytes, configurable: true });
  }
  return blob;
}

afterEach(() => {
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
  } else {
    delete (URL as unknown as Record<string, unknown>).createObjectURL;
  }
  if (originalRevokeObjectURL) {
    Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
  } else {
    delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('photoCropUtils math', () => {
  it('guarantees zero whitespace for all 4 viewport corners across aspect ratios, rotations, zooms, and extreme pans', () => {
    const dimensions: Array<[number, number]> = [
      [1600, 900],
      [900, 1600],
      [600, 600],
    ];
    const angles = [0, 45, 90, -135, 180];
    const zooms = [1, 2];
    const extremePans: Array<[number, number]> = [
      [10, -10],
      [-10, 10],
      [0, 0],
    ];
    const corners: Array<[number, number]> = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [-0.5, 0.5],
      [0.5, 0.5],
    ];

    for (const [w, h] of dimensions) {
      for (const rotationDeg of angles) {
        for (const zoom of zooms) {
          for (const [panX, panY] of extremePans) {
            const layout = computePhotoLayout(w, h, { zoom, panX, panY, rotationDeg });
            const rad = (rotationDeg * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            const hw = layout.drawWidthRatio / 2;
            const hh = layout.drawHeightRatio / 2;

            for (const [cx, cy] of corners) {
              const dx = cx - layout.clampedPanX;
              const dy = cy - layout.clampedPanY;
              const localX = dx * cos + dy * sin;
              const localY = -dx * sin + dy * cos;
              expect(Math.abs(localX)).toBeLessThanOrEqual(hw + 1e-9);
              expect(Math.abs(localY)).toBeLessThanOrEqual(hh + 1e-9);
            }
          }
        }
      }
    }
  });

  it('guards invalid dimensions and clamps zoom/rotation cleanly', () => {
    expect(computePhotoLayout(0, 500, DEFAULT_PHOTO_TRANSFORM)).toEqual({
      drawWidthRatio: 1,
      drawHeightRatio: 1,
      clampedPanX: 0,
      clampedPanY: 0,
    });
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(5)).toBe(3);
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(Object.is(clampRotationDeg(-0), 0)).toBe(true);
    expect(clampRotationDeg(250)).toBe(180);
    expect(clampRotationDeg(-250)).toBe(-180);
  });

  it('wraps rotation degrees cleanly into (-180, 180]', () => {
    expect(wrapRotationDeg(0)).toBe(0);
    expect(wrapRotationDeg(-90)).toBe(-90);
    expect(wrapRotationDeg(90)).toBe(90);
    expect(wrapRotationDeg(180 + 90)).toBe(-90);
    expect(wrapRotationDeg(-90 - 90)).toBe(180);
    expect(wrapRotationDeg(-180 - 90)).toBe(90);
    expect(wrapRotationDeg(360)).toBe(0);
  });
});

describe('loadAdjustImageSource', () => {
  it('loads file sources via object URL and revokes on cleanup', async () => {
    const { createSpy, revokeSpy } = stubObjectUrlMocks('blob:local-file-1');
    const file = new File([new Uint8Array(16)], 'portrait.png', { type: 'image/png' });

    const loaded = await loadAdjustImageSource({ kind: 'file', file });
    expect(createSpy).toHaveBeenCalledWith(file);
    expect(loaded.objectUrl).toBe('blob:local-file-1');
    expect(loaded.mimeType).toBe('image/png');
    expect(loaded.fileName).toBe('portrait.png');

    loaded.revoke();
    expect(revokeSpy).toHaveBeenCalledWith('blob:local-file-1');
  });

  it('passes data: and blob: URLs through directly with a no-op revoker', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const dataLoaded = await loadAdjustImageSource({
      kind: 'url',
      url: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
    });
    expect(dataLoaded.objectUrl).toContain('data:image/webp;base64,');
    expect(dataLoaded.mimeType).toBe('image/webp');
    expect(dataLoaded.fileName).toBe('profile-photo.webp');
    dataLoaded.revoke();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('fetches remote /uploads URLs with CORS omit credentials and revokes temporary object URL', async () => {
    const { createSpy, revokeSpy } = stubObjectUrlMocks('blob:fetched-upload');
    const responseBlob = createSizedBlob(1024, 'image/png');
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'image/png' }),
      blob: vi.fn().mockResolvedValue(responseBlob),
    });
    vi.stubGlobal('fetch', fetchSpy);

    const controller = new AbortController();
    const loaded = await loadAdjustImageSource(
      { kind: 'url', url: '/uploads/user-1_avatar.png' },
      controller.signal,
    );

    expect(fetchSpy).toHaveBeenCalledWith('/uploads/user-1_avatar.png', {
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    expect(createSpy).toHaveBeenCalledWith(responseBlob);
    expect(loaded.objectUrl).toBe('blob:fetched-upload');
    expect(loaded.mimeType).toBe('image/png');
    expect(loaded.fileName).toBe('user-1_avatar.png');

    loaded.revoke();
    expect(revokeSpy).toHaveBeenCalledWith('blob:fetched-upload');
  });

  it('throws a consumer-safe error when remote photo fetch returns a non-OK response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));

    await expect(
      loadAdjustImageSource({ kind: 'url', url: '/uploads/missing.jpg' }),
    ).rejects.toThrow('Could not load this photo for editing. Please try uploading a new photo.');
  });

  it('rejects unsafe schemes, non-base64/SVG data URIs, and cross-origin blob URLs without calling fetch or createObjectURL', async () => {
    const { createSpy } = stubObjectUrlMocks('blob:should-not-create');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const unsafeUrls = [
      'data:image/svg+xml;base64,PHN2Zy8+',
      'data:image/svg+xml,<svg/>',
      'data:image/png,raw',
      'data:text/html,<script>alert(1)</script>',
      'javascript:alert(1)',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'blob:https://evil.test/1',
      'java\tscript:alert(1)',
      '/uploads/foo.png\n',
    ];

    for (const url of unsafeUrls) {
      await expect(loadAdjustImageSource({ kind: 'url', url })).rejects.toThrow(
        'Could not load this photo for editing. Please try uploading a new photo.',
      );
      expect(isSafeCvPhotoUrl(url)).toBe(false);
    }

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('allows same-origin blob URLs in loadAdjustImageSource without calling fetch', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const sameOriginBlob = `blob:${window.location.origin}/local-preview-123`;
    const loaded = await loadAdjustImageSource({ kind: 'url', url: sameOriginBlob });
    expect(loaded.objectUrl).toBe(sameOriginBlob);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects remote responses returning image/svg+xml or text/html without calling createObjectURL', async () => {
    const { createSpy } = stubObjectUrlMocks('blob:should-not-create');
    const badResponses = [
      { url: '/uploads/avatar.svg', blobType: 'image/svg+xml', header: 'image/svg+xml' },
      { url: 'https://cdn.example.com/photo.jpg', blobType: 'text/html', header: 'text/html; charset=utf-8' },
      { url: 'https://cdn.example.com/photo.jpg', blobType: '', header: 'image/svg+xml' },
      { url: 'https://cdn.example.com/avatar', blobType: '', header: '' },
    ];

    for (const item of badResponses) {
      const responseBlob = createSizedBlob(128, item.blobType);
      const headers = new Headers();
      if (item.header) headers.set('content-type', item.header);
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          headers,
          blob: vi.fn().mockResolvedValue(responseBlob),
        }),
      );

      await expect(loadAdjustImageSource({ kind: 'url', url: item.url })).rejects.toThrow(
        'Could not load this photo for editing. Please try uploading a new photo.',
      );
    }

    expect(createSpy).not.toHaveBeenCalled();
  });
});

describe('isSafeCvPhotoUrl', () => {
  it('accepts canonical /uploads, http(s), and strict raster base64 data URIs while rejecting unsafe values', () => {
    expect(isSafeCvPhotoUrl('/uploads/user-1_avatar.png')).toBe(true);
    expect(isSafeCvPhotoUrl('https://cdn.example.com/headshot.webp')).toBe(true);
    expect(isSafeCvPhotoUrl('http://localhost:3000/uploads/avatar.jpg')).toBe(true);
    expect(isSafeCvPhotoUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeCvPhotoUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeCvPhotoUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4')).toBe(true);

    expect(isSafeCvPhotoUrl('')).toBe(false);
    expect(isSafeCvPhotoUrl('   ')).toBe(false);
    expect(isSafeCvPhotoUrl('data:image/png,raw')).toBe(false);
    expect(isSafeCvPhotoUrl('data:image/svg+xml;base64,PHN2Zy8+')).toBe(false);
    expect(isSafeCvPhotoUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeCvPhotoUrl(`blob:${window.location.origin}/abc`)).toBe(false);
  });
});

describe('exportAdjustedPhotoToFile', () => {
  function mockCanvas2d(toBlobImpl: (cb: BlobCallback, type?: string, quality?: unknown) => void) {
    const ctx = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      save: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      restore: vi.fn(),
      fillStyle: '',
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
    const toBlobSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation(toBlobImpl as unknown as typeof HTMLCanvasElement.prototype.toBlob);
    return { ctx, toBlobSpy };
  }

  it('draws on a 512x512 canvas with matching translate/rotate/drawImage and returns a File', async () => {
    const { ctx, toBlobSpy } = mockCanvas2d((cb, type) => {
      cb(createSizedBlob(4096, type ?? 'image/jpeg'));
    });

    const image = createMockImage(1600, 800);
    const transform = { zoom: 1.5, panX: 0.2, panY: -0.1, rotationDeg: 90 };
    const layout = computePhotoLayout(1600, 800, transform);

    const file = await exportAdjustedPhotoToFile(image, transform, {
      mimeType: 'image/jpeg',
      fileName: 'headshot.jpeg',
    });

    expect(ctx.fillStyle).toBe('#FFFFFF');
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, PHOTO_EXPORT_SIZE_PX, PHOTO_EXPORT_SIZE_PX);
    expect(ctx.translate).toHaveBeenCalledWith(
      PHOTO_EXPORT_SIZE_PX / 2 + layout.clampedPanX * PHOTO_EXPORT_SIZE_PX,
      PHOTO_EXPORT_SIZE_PX / 2 + layout.clampedPanY * PHOTO_EXPORT_SIZE_PX,
    );
    expect(ctx.rotate).toHaveBeenCalledWith(Math.PI / 2);
    const expectedW = layout.drawWidthRatio * PHOTO_EXPORT_SIZE_PX;
    const expectedH = layout.drawHeightRatio * PHOTO_EXPORT_SIZE_PX;
    expect(ctx.drawImage).toHaveBeenCalledWith(image, -expectedW / 2, -expectedH / 2, expectedW, expectedH);
    expect(toBlobSpy).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92);
    expect(file.name).toBe('headshot.jpg');
    expect(file.type).toBe('image/jpeg');
  });

  it('steps down JPEG quality when initial exported blob exceeds 2 MB', async () => {
    let callCount = 0;
    const { ctx, toBlobSpy } = mockCanvas2d((cb, type) => {
      callCount += 1;
      if (callCount === 1) {
        cb(createSizedBlob(CV_PHOTO_MAX_SIZE_BYTES + 10_000, type ?? 'image/png'));
      } else if (callCount === 2) {
        cb(createSizedBlob(CV_PHOTO_MAX_SIZE_BYTES + 5_000, 'image/jpeg'));
      } else {
        cb(createSizedBlob(900_000, 'image/jpeg'));
      }
    });

    const image = createMockImage(1000, 1000);
    const file = await exportAdjustedPhotoToFile(image, DEFAULT_PHOTO_TRANSFORM, {
      mimeType: 'image/png',
      fileName: 'avatar.png',
    });

    expect(toBlobSpy.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      ['image/png', undefined],
      ['image/jpeg', 0.92],
      ['image/jpeg', 0.85],
    ]);
    // White background filled when switching from PNG to JPEG fallback
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, PHOTO_EXPORT_SIZE_PX, PHOTO_EXPORT_SIZE_PX);
    expect(file.type).toBe('image/jpeg');
    expect(file.name).toBe('avatar.jpg');
    expect(file.size).toBeLessThanOrEqual(CV_PHOTO_MAX_SIZE_BYTES);
  });

  it('throws a consumer-safe error on canvas taint (SecurityError) or export failure', async () => {
    mockCanvas2d(() => {
      throw new DOMException('Tainted canvases may not be exported.', 'SecurityError');
    });

    const image = createMockImage(800, 800);
    await expect(
      exportAdjustedPhotoToFile(image, DEFAULT_PHOTO_TRANSFORM),
    ).rejects.toThrow('Could not save the adjusted photo. Please try again.');
  });
});
