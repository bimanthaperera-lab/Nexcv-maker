import { CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import { useEffect } from 'react';
import { create } from 'zustand';
import { ApiClientError } from '../../../lib/apiClient';
import { validateCvPhotoFile } from '../api/uploadApi';

export type GuestPhotoMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
export interface GuestPhotoRecord {
  draftId: string;
  dataUrl: string;
  fileName: string;
  mimeType: GuestPhotoMimeType;
  size: number;
  updatedAt: string;
}
export interface SaveGuestPhotoOptions { onProgress?: (percent: number) => void; signal?: AbortSignal; }

const DB_NAME = 'nexcv_guest_photos_v1';
const STORE_NAME = 'photos';
const STRICT_PREFIX_RE = /^data:image\/(?:jpeg|png|webp);base64,/i;
const STRICT_DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i;
const GENERIC_PREFIX_RE = /^data:(?:application\/octet-stream)?;base64,/i;
const MIME_EXT: Record<GuestPhotoMimeType, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const useGuestPhotoCache = create<{ records: Record<string, GuestPhotoRecord> }>(() => ({ records: {} }));
const hydratedIds = new Set<string>();
const mutationVersions = new Map<string, number>();
let clearVersion = 0;
let dbPromise: Promise<IDBDatabase | null> | null = null;
let openedDb: IDBDatabase | null = null;

const createAbortError = (): Error =>
  typeof DOMException !== 'undefined' ? new DOMException('Upload cancelled', 'AbortError') : Object.assign(new Error('Upload cancelled'), { name: 'AbortError' });
const createValidationError = (message: string): ApiClientError => new ApiClientError({ status: 400, code: 'VALIDATION_ERROR', message });
const getVersion = (draftId: string): number => mutationVersions.get(draftId) ?? 0;
const bumpVersion = (draftId: string): void => { mutationVersions.set(draftId, getVersion(draftId) + 1); };
const isAllowedMime = (v: unknown): v is GuestPhotoMimeType => v === 'image/jpeg' || v === 'image/png' || v === 'image/webp';

function cacheRecord(draftId: string, record: GuestPhotoRecord | null): void {
  hydratedIds.add(draftId);
  useGuestPhotoCache.setState((s) => {
    if (record) return { records: { ...s.records, [draftId]: record } };
    if (!(draftId in s.records)) return s;
    const next = { ...s.records };
    delete next[draftId];
    return { records: next };
  });
}

function normalizeMimeType(file: File): GuestPhotoMimeType | null {
  const type = file.type.trim().toLowerCase();
  if (isAllowedMime(type)) return type;
  if (type.length > 0) return null;
  const name = file.name.trim().toLowerCase();
  if (/\.jpe?g$/.test(name)) return 'image/jpeg';
  if (/\.png$/.test(name)) return 'image/png';
  return /\.webp$/.test(name) ? 'image/webp' : null;
}

function isValidRecord(value: unknown, expectedDraftId: string): value is GuestPhotoRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<GuestPhotoRecord>;
  return (
    r.draftId === expectedDraftId && typeof r.dataUrl === 'string' && STRICT_PREFIX_RE.test(r.dataUrl) &&
    typeof r.fileName === 'string' && isAllowedMime(r.mimeType) && typeof r.size === 'number' && typeof r.updatedAt === 'string'
  );
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) req.result.createObjectStore(STORE_NAME, { keyPath: 'draftId' });
      };
      req.onsuccess = () => {
        openedDb = req.result;
        openedDb.onversionchange = () => { openedDb?.close(); openedDb = null; dbPromise = null; };
        resolve(openedDb);
      };
      req.onerror = req.onblocked = () => { dbPromise = null; resolve(null); };
    } catch {
      // Degrade cleanly to in-memory cache when IndexedDB cannot open
      dbPromise = null; resolve(null);
    }
  });
  return dbPromise;
}

async function runIdb<T>(
  mode: IDBTransactionMode,
  fallback: T,
  exec: (store: IDBObjectStore, tx: IDBTransaction, done: (value: T) => void) => void,
): Promise<T> {
  const db = await openDb();
  if (!db) return fallback;
  return new Promise<T>((resolve) => {
    let settled = false;
    const done = (val: T) => { if (!settled) { settled = true; resolve(val); } };
    try {
      const tx = db.transaction(STORE_NAME, mode);
      tx.onerror = tx.onabort = () => done(fallback);
      exec(tx.objectStore(STORE_NAME), tx, done);
    } catch {
      // Degrade cleanly to in-memory cache on storage quota or IndexedDB errors
      done(fallback);
    }
  });
}

const idbGet = (draftId: string): Promise<unknown> =>
  runIdb<unknown>('readonly', null, (store, _tx, done) => {
    const req = store.get(draftId);
    req.onsuccess = () => done(req.result ?? null);
    req.onerror = () => done(null);
  });

const idbWrite = (run: (store: IDBObjectStore) => void): Promise<void> =>
  runIdb<void>('readwrite', undefined, (store, tx, done) => { tx.oncomplete = () => done(undefined); run(store); });

function readPhotoDataUrl(file: File, mimeType: GuestPhotoMimeType, options?: SaveGuestPhotoOptions): Promise<string> {
  const { onProgress, signal } = options ?? {};
  return new Promise<string>((resolve, reject) => {
    if (signal?.aborted) return reject(createAbortError());
    const reader = new FileReader();
    let settled = false;
    const finish = (cb: () => void) => { if (settled) return; settled = true; signal?.removeEventListener('abort', onAbort); cb(); };
    const onAbort = () => { reader.abort(); finish(() => reject(createAbortError())); };
    const fail = () => finish(() => reject(createValidationError('Could not read the selected photo. Please try another image.')));

    signal?.addEventListener('abort', onAbort, { once: true });
    reader.onprogress = (ev: ProgressEvent<FileReader>) => {
      if (onProgress && ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(99, Math.max(0, Math.round((ev.loaded / ev.total) * 100))));
      }
    };
    reader.onabort = () => finish(() => reject(createAbortError()));
    reader.onerror = fail;
    reader.onload = () => {
      if (signal?.aborted) return finish(() => reject(createAbortError()));
      if (typeof reader.result !== 'string') return fail();
      const normalized = GENERIC_PREFIX_RE.test(reader.result)
        ? reader.result.replace(GENERIC_PREFIX_RE, `data:${mimeType};base64,`)
        : reader.result;
      if (!normalized.toLowerCase().startsWith(`data:${mimeType};base64,`) || !STRICT_DATA_URL_RE.test(normalized)) return fail();
      finish(() => resolve(normalized));
    };
    reader.readAsDataURL(file);
  });
}

export function useGuestPhoto(draftId: string | undefined, enabled: boolean): GuestPhotoRecord | null {
  const record = useGuestPhotoCache((s) => (enabled && draftId ? (s.records[draftId] ?? null) : null));
  useEffect(() => {
    if (enabled && draftId && !hydratedIds.has(draftId)) void hydrateGuestPhoto(draftId);
  }, [draftId, enabled]);
  return enabled && draftId ? record : null;
}

export async function saveGuestPhoto(draftId: string, file: File, options?: SaveGuestPhotoOptions): Promise<GuestPhotoRecord> {
  if (options?.signal?.aborted) throw createAbortError();
  const validationError = validateCvPhotoFile(file);
  if (validationError) throw createValidationError(validationError);
  const mimeType = normalizeMimeType(file);
  if (!mimeType) throw createValidationError('Please choose a JPEG, PNG, or WebP image.');
  const dataUrl = await readPhotoDataUrl(file, mimeType, options);
  if (options?.signal?.aborted) throw createAbortError();

  const record: GuestPhotoRecord = {
    draftId, dataUrl, mimeType, size: file.size,
    fileName: file.name.trim() || `photo.${MIME_EXT[mimeType]}`,
    updatedAt: new Date().toISOString(),
  };
  bumpVersion(draftId);
  cacheRecord(draftId, record);
  options?.onProgress?.(100);
  await idbWrite((store) => store.put(record));
  return record;
}

export async function hydrateGuestPhoto(draftId: string): Promise<GuestPhotoRecord | null> {
  if (hydratedIds.has(draftId)) return useGuestPhotoCache.getState().records[draftId] ?? null;
  const startVersion = getVersion(draftId);
  const startClear = clearVersion;
  const raw = await idbGet(draftId);
  if (getVersion(draftId) !== startVersion || clearVersion !== startClear) {
    return useGuestPhotoCache.getState().records[draftId] ?? null;
  }
  const validated = isValidRecord(raw, draftId) ? raw : null;
  cacheRecord(draftId, validated);
  return validated;
}

export async function getGuestPhoto(draftId: string): Promise<GuestPhotoRecord | null> {
  const cached = useGuestPhotoCache.getState().records[draftId];
  return cached ?? (hydratedIds.has(draftId) ? null : hydrateGuestPhoto(draftId));
}

export const removeGuestPhoto = (draftId: string): Promise<void> => removeGuestPhotosByIds([draftId]);

export async function removeGuestPhotosByIds(draftIds: Iterable<string>): Promise<void> {
  const ids = Array.from(new Set(draftIds)).filter(Boolean);
  if (ids.length === 0) return;
  ids.forEach((id) => { bumpVersion(id); hydratedIds.add(id); });
  useGuestPhotoCache.setState((s) => {
    const next = { ...s.records };
    let changed = false;
    for (const id of ids) if (id in next) { delete next[id]; changed = true; }
    return changed ? { records: next } : s;
  });
  await idbWrite((store) => ids.forEach((id) => store.delete(id)));
}

export async function duplicateGuestPhoto(sourceDraftId: string, targetDraftId: string): Promise<void> {
  if (!sourceDraftId || !targetDraftId || sourceDraftId === targetDraftId) return;
  const targetVersion = getVersion(targetDraftId);
  const startClear = clearVersion;
  const source = await getGuestPhoto(sourceDraftId);
  if (!source || getVersion(targetDraftId) !== targetVersion || clearVersion !== startClear) return;
  const cloned: GuestPhotoRecord = { ...source, draftId: targetDraftId, updatedAt: new Date().toISOString() };
  bumpVersion(targetDraftId);
  cacheRecord(targetDraftId, cloned);
  await idbWrite((store) => store.put(cloned));
}

export async function clearAllGuestPhotos(): Promise<void> {
  clearVersion += 1;
  hydratedIds.clear();
  useGuestPhotoCache.setState({ records: {} });
  await idbWrite((store) => store.clear());
}

export function guestPhotoRecordToFile(record: GuestPhotoRecord): File | null {
  const match = STRICT_DATA_URL_RE.exec(record.dataUrl);
  if (!match) return null;
  const mimeType = match[1]!.toLowerCase() as GuestPhotoMimeType;
  let binary: string;
  try { binary = atob(match[2]!.replace(/\s+/g, '')); } catch { return null; }
  if (binary.length === 0 || binary.length > CV_PHOTO_MAX_SIZE_BYTES) return null;
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const baseName = record.fileName
    .split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  return new File([bytes], `${baseName || 'photo'}.${MIME_EXT[mimeType]}`, { type: mimeType });
}

export function resetGuestPhotoStoreForTests(): void {
  try { openedDb?.close(); } catch { /* Ignore close errors during test teardown */ }
  openedDb = null; dbPromise = null; hydratedIds.clear(); mutationVersions.clear(); clearVersion = 0;
  useGuestPhotoCache.setState({ records: {} });
}
