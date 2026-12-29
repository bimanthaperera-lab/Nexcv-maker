import { CV_PHOTO_MAX_SIZE_BYTES, CV_PHOTO_MIME_TO_EXTENSION } from '@nexcv/shared';

export const PHOTO_EXPORT_SIZE_PX = 512;
export const PHOTO_ZOOM_MIN = 1;
export const PHOTO_ZOOM_MAX = 3;
export const PHOTO_ZOOM_STEP = 0.05;
export const PHOTO_ZOOM_BUTTON_STEP = 0.25;
export const PHOTO_ROTATION_MIN = -180;
export const PHOTO_ROTATION_MAX = 180;

export type SupportedPhotoMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
export interface PhotoAdjustTransform { zoom: number; panX: number; panY: number; rotationDeg: number; }
export const DEFAULT_PHOTO_TRANSFORM: PhotoAdjustTransform = { zoom: 1, panX: 0, panY: 0, rotationDeg: 0 };
export type PhotoAdjustSource = { kind: 'file'; file: File } | { kind: 'url'; url: string };
export interface PhotoLayoutMetrics { drawWidthRatio: number; drawHeightRatio: number; clampedPanX: number; clampedPanY: number; }
export interface LoadedAdjustImageSource { objectUrl: string; revoke: () => void; mimeType: SupportedPhotoMimeType; fileName: string; }
export interface ExportAdjustedPhotoOptions { mimeType?: SupportedPhotoMimeType; fileName?: string; sizePx?: number; }

const LOAD_ERROR_MESSAGE = 'Could not load this photo for editing. Please try uploading a new photo.';
const EXPORT_ERROR_MESSAGE = 'Could not save the adjusted photo. Please try again.';
const JPEG_FALLBACK_QUALITIES = [0.92, 0.85, 0.75] as const;
const SAFE_RASTER_DATA_URL_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/=\s]+$/i;

const hasControlChars = (value: string): boolean =>
  Array.from(value).some((ch) => { const c = ch.charCodeAt(0); return c <= 0x1f || c === 0x7f; });

function isHttpOrHttpsUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try { const { protocol } = new URL(value); return protocol === 'http:' || protocol === 'https:'; } catch { return false; }
}

export function isSafeCvPhotoUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || hasControlChars(rawUrl)) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  return trimmed.startsWith('/uploads/') || isHttpOrHttpsUrl(trimmed) || SAFE_RASTER_DATA_URL_REGEX.test(trimmed);
}

const normalizeZero = (value: number): number => (value === 0 ? 0 : value);
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const createAbortError = (): Error =>
  typeof DOMException !== 'undefined'
    ? new DOMException('Photo load cancelled', 'AbortError')
    : Object.assign(new Error('Photo load cancelled'), { name: 'AbortError' });

export function isPhotoAbortError(error: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export const clampZoom = (zoom: number): number =>
  Number.isFinite(zoom) ? clamp(zoom, PHOTO_ZOOM_MIN, PHOTO_ZOOM_MAX) : PHOTO_ZOOM_MIN;

export const clampRotationDeg = (deg: number): number =>
  Number.isFinite(deg) ? normalizeZero(clamp(deg, PHOTO_ROTATION_MIN, PHOTO_ROTATION_MAX)) : 0;

export function wrapRotationDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  if (wrapped <= -180) wrapped += 360;
  return normalizeZero(wrapped);
}

export function computePhotoLayout(naturalWidth: number, naturalHeight: number, transform: PhotoAdjustTransform): PhotoLayoutMetrics {
  if (!Number.isFinite(naturalWidth) || !Number.isFinite(naturalHeight) || naturalWidth <= 0 || naturalHeight <= 0) {
    return { drawWidthRatio: 1, drawHeightRatio: 1, clampedPanX: 0, clampedPanY: 0 };
  }

  const rad = (clampRotationDeg(transform.rotationDeg) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const c = Math.abs(cos);
  const s = Math.abs(sin);

  const effectiveScale = ((c + s) / Math.min(naturalWidth, naturalHeight)) * clampZoom(transform.zoom);
  const drawWidthRatio = naturalWidth * effectiveScale;
  const drawHeightRatio = naturalHeight * effectiveScale;
  const r = 0.5 * (c + s);

  const panX = Number.isFinite(transform.panX) ? transform.panX : 0;
  const panY = Number.isFinite(transform.panY) ? transform.panY : 0;
  const u = panX * cos + panY * sin;
  const v = -panX * sin + panY * cos;

  const maxU = Math.max(0, drawWidthRatio / 2 - r);
  const maxV = Math.max(0, drawHeightRatio / 2 - r);
  const cu = clamp(u, -maxU, maxU);
  const cv = clamp(v, -maxV, maxV);

  return {
    drawWidthRatio,
    drawHeightRatio,
    clampedPanX: normalizeZero(cu * cos - cv * sin),
    clampedPanY: normalizeZero(cu * sin + cv * cos),
  };
}

function parseAllowedMime(raw: string): SupportedPhotoMimeType | null {
  if (raw === 'image/jpeg' || raw === 'image/jpg') return 'image/jpeg';
  if (raw === 'image/png') return 'image/png';
  if (raw === 'image/webp') return 'image/webp';
  return null;
}

function parseAllowedExtension(pathname: string): SupportedPhotoMimeType | null {
  if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) return 'image/jpeg';
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.webp')) return 'image/webp';
  return null;
}

function inferSupportedMimeType(mimeCandidate?: string | null, nameOrUrl?: string): SupportedPhotoMimeType {
  const mime = (mimeCandidate ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const cleanPath = (nameOrUrl ?? '').split(/[?#]/)[0]?.trim().toLowerCase() ?? '';
  return parseAllowedMime(mime) ?? parseAllowedExtension(cleanPath) ?? 'image/jpeg';
}

function normalizeFileNameForMime(rawName: string | undefined, mimeType: SupportedPhotoMimeType): string {
  const ext = CV_PHOTO_MIME_TO_EXTENSION[mimeType];
  const baseName = (rawName ?? '').trim().split(/[\\/]/).pop() ?? '';
  const stem = baseName.replace(/\.[a-z0-9]+$/i, '').trim();
  return `${stem || 'profile-photo'}.${ext}`;
}

const createRevoker = (objectUrl: string) => () => {
  if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(objectUrl);
};

function resolveFetchedMimeType(blobType: string, contentType: string | null, url: string): SupportedPhotoMimeType | null {
  const rawMime = (blobType || contentType || '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (rawMime) return parseAllowedMime(rawMime);
  let pathname = url.split(/[?#]/)[0]?.toLowerCase() ?? '';
  if (!url.startsWith('/uploads/')) {
    try { pathname = new URL(url).pathname.toLowerCase(); } catch { return null; }
  }
  return parseAllowedExtension(pathname);
}

export async function loadAdjustImageSource(source: PhotoAdjustSource, signal?: AbortSignal): Promise<LoadedAdjustImageSource> {
  if (signal?.aborted) throw createAbortError();

  if (source.kind === 'file') {
    const objectUrl = URL.createObjectURL(source.file);
    const mimeType = inferSupportedMimeType(source.file.type, source.file.name);
    const fileName = source.file.name.trim() || normalizeFileNameForMime(undefined, mimeType);
    return { objectUrl, revoke: createRevoker(objectUrl), mimeType, fileName };
  }

  if (typeof source.url !== 'string' || hasControlChars(source.url)) throw new Error(LOAD_ERROR_MESSAGE);
  const trimmedUrl = source.url.trim();
  if (!trimmedUrl) throw new Error(LOAD_ERROR_MESSAGE);

  if (/^data:/i.test(trimmedUrl)) {
    const match = trimmedUrl.match(SAFE_RASTER_DATA_URL_REGEX);
    if (!match?.[1]) throw new Error(LOAD_ERROR_MESSAGE);
    const mimeType = match[1].toLowerCase() as SupportedPhotoMimeType;
    return { objectUrl: trimmedUrl, revoke: () => {}, mimeType, fileName: normalizeFileNameForMime(undefined, mimeType) };
  }

  if (/^blob:/i.test(trimmedUrl)) {
    const sameOriginPrefix =
      typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
        ? `blob:${window.location.origin}/`
        : null;
    if (!sameOriginPrefix || !trimmedUrl.startsWith(sameOriginPrefix)) throw new Error(LOAD_ERROR_MESSAGE);
    return { objectUrl: trimmedUrl, revoke: () => {}, mimeType: 'image/jpeg', fileName: normalizeFileNameForMime(undefined, 'image/jpeg') };
  }

  if (!trimmedUrl.startsWith('/uploads/') && !isHttpOrHttpsUrl(trimmedUrl)) throw new Error(LOAD_ERROR_MESSAGE);

  let blob: Blob;
  let contentType: string | null = null;
  try {
    const response = await fetch(trimmedUrl, { mode: 'cors', credentials: 'omit', signal });
    if (!response.ok) throw new Error(LOAD_ERROR_MESSAGE);
    contentType = response.headers.get('content-type');
    blob = await response.blob();
  } catch (error: unknown) {
    if (signal?.aborted || isPhotoAbortError(error)) throw createAbortError();
    throw new Error(LOAD_ERROR_MESSAGE);
  }

  if (signal?.aborted) throw createAbortError();
  if (blob.size <= 0) throw new Error(LOAD_ERROR_MESSAGE);

  const mimeType = resolveFetchedMimeType(blob.type, contentType, trimmedUrl);
  if (!mimeType) throw new Error(LOAD_ERROR_MESSAGE);
  const objectUrl = URL.createObjectURL(blob);
  const urlFileName = trimmedUrl.split(/[?#]/)[0]?.split('/').pop()?.trim();
  return { objectUrl, revoke: createRevoker(objectUrl), mimeType, fileName: normalizeFileNameForMime(urlFileName, mimeType) };
}

function drawTransformedPhoto(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  transform: PhotoAdjustTransform,
  size: number,
  fillWhiteBackground: boolean,
): void {
  const layout = computePhotoLayout(image.naturalWidth, image.naturalHeight, transform);
  const drawW = layout.drawWidthRatio * size;
  const drawH = layout.drawHeightRatio * size;
  const rad = (clampRotationDeg(transform.rotationDeg) * Math.PI) / 180;

  ctx.clearRect(0, 0, size, size);
  if (fillWhiteBackground) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
  }
  ctx.save();
  ctx.translate(size / 2 + layout.clampedPanX * size, size / 2 + layout.clampedPanY * size);
  ctx.rotate(rad);
  ctx.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

const canvasToBlob = (canvas: HTMLCanvasElement, mimeType: SupportedPhotoMimeType, quality?: number): Promise<Blob | null> =>
  new Promise((resolve, reject) => {
    try { canvas.toBlob((blob) => resolve(blob), mimeType, quality); } catch (error: unknown) { reject(error); }
  });

export async function exportAdjustedPhotoToFile(image: HTMLImageElement, transform: PhotoAdjustTransform, options: ExportAdjustedPhotoOptions = {}): Promise<File> {
  const size = options.sizePx ?? PHOTO_EXPORT_SIZE_PX;
  const requestedMime: SupportedPhotoMimeType = options.mimeType ?? 'image/jpeg';
  if (!Number.isFinite(image.naturalWidth) || !Number.isFinite(image.naturalHeight) || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
    throw new Error(EXPORT_ERROR_MESSAGE);
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(EXPORT_ERROR_MESSAGE);

    const hasInitialWhiteBg = requestedMime === 'image/jpeg';
    drawTransformedPhoto(ctx, image, transform, size, hasInitialWhiteBg);

    const initialBlob = await canvasToBlob(canvas, requestedMime, requestedMime === 'image/png' ? undefined : 0.92);
    const initialValid = initialBlob !== null && initialBlob.size > 0 && (initialBlob.type === '' || initialBlob.type.toLowerCase() === requestedMime);
    if (initialValid && initialBlob.size <= CV_PHOTO_MAX_SIZE_BYTES) {
      return new File([initialBlob], normalizeFileNameForMime(options.fileName, requestedMime), { type: requestedMime });
    }

    if (!hasInitialWhiteBg) drawTransformedPhoto(ctx, image, transform, size, true);
    const skipJpeg92 = requestedMime === 'image/jpeg' && initialValid;
    for (const quality of JPEG_FALLBACK_QUALITIES) {
      if (skipJpeg92 && quality === 0.92) continue;
      const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
      if (jpegBlob && jpegBlob.size > 0 && jpegBlob.size <= CV_PHOTO_MAX_SIZE_BYTES) {
        return new File([jpegBlob], normalizeFileNameForMime(options.fileName, 'image/jpeg'), { type: 'image/jpeg' });
      }
    }
    throw new Error(EXPORT_ERROR_MESSAGE);
  } catch {
    throw new Error(EXPORT_ERROR_MESSAGE);
  }
}
