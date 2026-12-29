// @vitest-environment jsdom
import { CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../../lib/apiClient';
import {
  clearAllGuestPhotos,
  duplicateGuestPhoto,
  getGuestPhoto,
  guestPhotoRecordToFile,
  hydrateGuestPhoto,
  removeGuestPhoto,
  removeGuestPhotosByIds,
  resetGuestPhotoStoreForTests,
  saveGuestPhoto,
  useGuestPhoto,
  type GuestPhotoRecord,
} from './guestPhotoStore';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

interface FakeIdbControl {
  backingMap: Map<string, unknown>;
  failOpen?: boolean;
  blockOpen?: boolean;
  failPut?: boolean;
  getHook?: (key: string, proceed: () => void) => void;
  fakeIndexedDB: IDBFactory;
}

function createFakeIndexedDB(): FakeIdbControl {
  const backingMap = new Map<string, unknown>();
  const control: FakeIdbControl = {
    backingMap,
    fakeIndexedDB: null as unknown as IDBFactory,
  };

  const makeRequest = () => ({
    result: undefined as unknown,
    error: null as DOMException | null,
    onsuccess: null as ((ev: Event) => void) | null,
    onerror: null as ((ev: Event) => void) | null,
    onupgradeneeded: null as ((ev: Event) => void) | null,
    onblocked: null as ((ev: Event) => void) | null,
  });

  const storeNames = new Set<string>();

  const createDb = () =>
    ({
      objectStoreNames: {
        contains: (name: string) => storeNames.has(name),
      },
      createObjectStore: (name: string) => {
        storeNames.add(name);
        return {};
      },
      close: () => undefined,
      onversionchange: null,
      transaction: (_storeName: string, _mode: IDBTransactionMode) => {
        const tx = {
          onerror: null as ((ev: Event) => void) | null,
          onabort: null as ((ev: Event) => void) | null,
          oncomplete: null as ((ev: Event) => void) | null,
          objectStore: () => ({
            get: (key: string) => {
              const req = makeRequest();
              const deliver = () => {
                req.result = backingMap.has(key) ? structuredClone(backingMap.get(key)) : undefined;
                req.onsuccess?.(new Event('success'));
                tx.oncomplete?.(new Event('complete'));
              };
              if (control.getHook) {
                control.getHook(key, deliver);
              } else {
                queueMicrotask(deliver);
              }
              return req;
            },
            put: (value: { draftId: string }) => {
              const req = makeRequest();
              queueMicrotask(() => {
                if (control.failPut) {
                  req.error = new DOMException('Quota exceeded', 'QuotaExceededError');
                  req.onerror?.(new Event('error'));
                  tx.onerror?.(new Event('error'));
                  return;
                }
                backingMap.set(value.draftId, structuredClone(value));
                req.result = value.draftId;
                req.onsuccess?.(new Event('success'));
                tx.oncomplete?.(new Event('complete'));
              });
              return req;
            },
            delete: (key: string) => {
              const req = makeRequest();
              queueMicrotask(() => {
                backingMap.delete(key);
                req.onsuccess?.(new Event('success'));
                tx.oncomplete?.(new Event('complete'));
              });
              return req;
            },
            clear: () => {
              const req = makeRequest();
              queueMicrotask(() => {
                backingMap.clear();
                req.onsuccess?.(new Event('success'));
                tx.oncomplete?.(new Event('complete'));
              });
              return req;
            },
          }),
        };
        return tx;
      },
    }) as unknown as IDBDatabase;

  control.fakeIndexedDB = {
    open: () => {
      const req = makeRequest();
      queueMicrotask(() => {
        if (control.failOpen) {
          req.error = new DOMException('Open failed', 'UnknownError');
          req.onerror?.(new Event('error'));
          return;
        }
        if (control.blockOpen) {
          req.onblocked?.(new Event('blocked'));
          return;
        }
        const db = createDb();
        req.result = db;
        if (!storeNames.has('photos')) {
          req.onupgradeneeded?.(new Event('upgradeneeded'));
        }
        req.onsuccess?.(new Event('success'));
      });
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;

  return control;
}

function readFileBytes(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read bytes'));
    reader.readAsArrayBuffer(file);
  });
}

function setGlobalIndexedDB(value: IDBFactory | undefined): void {
  Object.defineProperty(globalThis, 'indexedDB', {
    value,
    configurable: true,
    writable: true,
  });
}

describe('guestPhotoStore', () => {
  const originalIndexedDB = globalThis.indexedDB;
  let idbControl: FakeIdbControl;

  beforeEach(() => {
    idbControl = createFakeIndexedDB();
    setGlobalIndexedDB(idbControl.fakeIndexedDB);
    resetGuestPhotoStoreForTests();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    resetGuestPhotoStoreForTests();
    setGlobalIndexedDB(originalIndexedDB);
  });

  it('rejects unsupported MIME types, empty files, and >2 MB files with ApiClientError', async () => {
    const svgFile = new File(['<svg/>'], 'avatar.svg', { type: 'image/svg+xml' });
    await expect(saveGuestPhoto('draft-1', svgFile)).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 400,
      code: 'VALIDATION_ERROR',
    });

    const emptyFile = new File([], 'empty.png', { type: 'image/png' });
    await expect(saveGuestPhoto('draft-1', emptyFile)).rejects.toBeInstanceOf(ApiClientError);

    const oversized = new File(
      [new Uint8Array(CV_PHOTO_MAX_SIZE_BYTES + 1)],
      'huge.jpg',
      { type: 'image/jpeg' },
    );
    await expect(saveGuestPhoto('draft-1', oversized)).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });

    expect(await getGuestPhoto('draft-1')).toBeNull();
  });

  it('normalizes empty file.type via extension fallback and rewrites generic data URL prefixes', async () => {
    const file = new File([JPEG_BYTES], 'portrait.JPG', { type: '' });
    const progressEvents: number[] = [];

    const record = await saveGuestPhoto('draft-jpg', file, {
      onProgress: (p) => progressEvents.push(p),
    });

    expect(record.draftId).toBe('draft-jpg');
    expect(record.mimeType).toBe('image/jpeg');
    expect(record.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(record.size).toBe(JPEG_BYTES.byteLength);
    expect(progressEvents[progressEvents.length - 1]).toBe(100);
  });

  it('supports AbortSignal pre-abort and mid-read abort with AbortError and zero cache write', async () => {
    const file = new File([PNG_BYTES], 'avatar.png', { type: 'image/png' });

    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      saveGuestPhoto('draft-abort-1', file, { signal: preAborted.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(await getGuestPhoto('draft-abort-1')).toBeNull();

    const midController = new AbortController();
    const origReadAsDataURL = FileReader.prototype.readAsDataURL;
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (
      this: FileReader,
      blob: Blob,
    ) {
      queueMicrotask(() => midController.abort());
      return origReadAsDataURL.call(this, blob);
    });

    await expect(
      saveGuestPhoto('draft-abort-2', file, { signal: midController.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(idbControl.backingMap.has('draft-abort-2')).toBe(false);
    expect(await getGuestPhoto('draft-abort-2')).toBeNull();
  });

  it('guestPhotoRecordToFile preserves exact PNG and JPEG bytes and rejects corrupt/SVG records', async () => {
    const pngFile = new File([PNG_BYTES], 'My Photo (1).png', { type: 'image/png' });
    const pngRecord = await saveGuestPhoto('draft-png', pngFile);
    const restoredPng = guestPhotoRecordToFile(pngRecord);
    expect(restoredPng).not.toBeNull();
    expect(restoredPng?.type).toBe('image/png');
    expect(restoredPng?.name.endsWith('.png')).toBe(true);
    expect(await readFileBytes(restoredPng!)).toEqual(PNG_BYTES);

    const jpegFile = new File([JPEG_BYTES], '../weird/name.jpeg', { type: 'image/jpeg' });
    const jpegRecord = await saveGuestPhoto('draft-jpeg', jpegFile);
    const restoredJpeg = guestPhotoRecordToFile(jpegRecord);
    expect(restoredJpeg).not.toBeNull();
    expect(restoredJpeg?.type).toBe('image/jpeg');
    expect(restoredJpeg?.name.endsWith('.jpg')).toBe(true);
    expect(restoredJpeg?.name).not.toContain('..');
    expect(await readFileBytes(restoredJpeg!)).toEqual(JPEG_BYTES);

    const svgRecord = {
      draftId: 'bad',
      dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
      fileName: 'x.svg',
      mimeType: 'image/png',
      size: 6,
      updatedAt: new Date().toISOString(),
    } as GuestPhotoRecord;
    expect(guestPhotoRecordToFile(svgRecord)).toBeNull();

    const corruptRecord: GuestPhotoRecord = {
      draftId: 'bad-b64',
      dataUrl: 'data:image/png;base64,%%%NOT_BASE64%%%',
      fileName: 'broken.png',
      mimeType: 'image/png',
      size: 10,
      updatedAt: new Date().toISOString(),
    };
    expect(guestPhotoRecordToFile(corruptRecord)).toBeNull();
  });

  it('persists to IndexedDB and hydrates after cache reset, and degrades transparently without IDB', async () => {
    const file = new File([PNG_BYTES], 'headshot.png', { type: 'image/png' });
    const saved = await saveGuestPhoto('draft-persist', file);
    expect(idbControl.backingMap.has('draft-persist')).toBe(true);

    // Simulate reload: clear in-memory cache while preserving fake IDB backing store
    resetGuestPhotoStoreForTests();
    const hydrated = await hydrateGuestPhoto('draft-persist');
    expect(hydrated).toEqual(saved);

    // Degrades transparently when indexedDB is undefined
    resetGuestPhotoStoreForTests();
    setGlobalIndexedDB(undefined);
    const memSaved = await saveGuestPhoto('draft-mem', file);
    expect(memSaved.draftId).toBe('draft-mem');
    expect(await getGuestPhoto('draft-mem')).toEqual(memSaved);

    // Degrades transparently when indexedDB open or put fails
    resetGuestPhotoStoreForTests();
    idbControl.failOpen = true;
    setGlobalIndexedDB(idbControl.fakeIndexedDB);
    const fallbackSaved = await saveGuestPhoto('draft-fallback', file);
    expect(fallbackSaved.draftId).toBe('draft-fallback');
    expect(await getGuestPhoto('draft-fallback')).toEqual(fallbackSaved);
  });

  it('guards hydration against stale IDB reads racing with save, remove, and clearAll', async () => {
    const oldFile = new File([PNG_BYTES], 'old.png', { type: 'image/png' });
    const newFile = new File([JPEG_BYTES], 'new.jpg', { type: 'image/jpeg' });
    const oldRecord = await saveGuestPhoto('draft-race', oldFile);
    resetGuestPhotoStoreForTests();

    // Case 1: stale hydrate resolves after newer saveGuestPhoto
    let releaseRead1: (() => void) | null = null;
    idbControl.getHook = (_key, proceed) => {
      idbControl.getHook = undefined;
      releaseRead1 = proceed;
    };
    const pendingHydrate1 = hydrateGuestPhoto('draft-race');
    const newerSaved = await saveGuestPhoto('draft-race', newFile);
    releaseRead1!();
    await pendingHydrate1;
    expect(await getGuestPhoto('draft-race')).toEqual(newerSaved);

    // Case 2: stale hydrate resolves after removeGuestPhoto
    resetGuestPhotoStoreForTests();
    idbControl.backingMap.set('draft-race', oldRecord);
    let releaseRead2: (() => void) | null = null;
    idbControl.getHook = (_key, proceed) => {
      idbControl.getHook = undefined;
      releaseRead2 = proceed;
    };
    const pendingHydrate2 = hydrateGuestPhoto('draft-race');
    await removeGuestPhoto('draft-race');
    releaseRead2!();
    await pendingHydrate2;
    expect(await getGuestPhoto('draft-race')).toBeNull();

    // Case 3: stale hydrate resolves after clearAllGuestPhotos
    resetGuestPhotoStoreForTests();
    idbControl.backingMap.set('draft-race', oldRecord);
    let releaseRead3: (() => void) | null = null;
    idbControl.getHook = (_key, proceed) => {
      idbControl.getHook = undefined;
      releaseRead3 = proceed;
    };
    const pendingHydrate3 = hydrateGuestPhoto('draft-race');
    await clearAllGuestPhotos();
    releaseRead3!();
    await pendingHydrate3;
    expect(await getGuestPhoto('draft-race')).toBeNull();
  });

  it('supports duplicateGuestPhoto, removeGuestPhoto, removeGuestPhotosByIds, and clearAllGuestPhotos', async () => {
    const file = new File([PNG_BYTES], 'pic.png', { type: 'image/png' });
    const saved = await saveGuestPhoto('src', file);

    await duplicateGuestPhoto('src', 'copy-1');
    await duplicateGuestPhoto('src', 'copy-2');
    const copy1 = await getGuestPhoto('copy-1');
    expect(copy1?.draftId).toBe('copy-1');
    expect(copy1?.dataUrl).toBe(saved.dataUrl);

    await removeGuestPhoto('copy-1');
    expect(await getGuestPhoto('copy-1')).toBeNull();
    expect(idbControl.backingMap.has('copy-1')).toBe(false);

    await removeGuestPhotosByIds(['src', 'copy-2']);
    expect(await getGuestPhoto('src')).toBeNull();
    expect(await getGuestPhoto('copy-2')).toBeNull();
    expect(idbControl.backingMap.size).toBe(0);

    await saveGuestPhoto('keep-a', file);
    await saveGuestPhoto('keep-b', file);
    await clearAllGuestPhotos();
    expect(await getGuestPhoto('keep-a')).toBeNull();
    expect(await getGuestPhoto('keep-b')).toBeNull();
    expect(idbControl.backingMap.size).toBe(0);
  });

  it('useGuestPhoto reacts to IDB hydration, saves, and removals, and returns null when disabled', async () => {
    const file = new File([PNG_BYTES], 'hook.png', { type: 'image/png' });
    const persisted = await saveGuestPhoto('draft-hook', file);
    resetGuestPhotoStoreForTests();

    const { result: disabledResult } = renderHook(() => useGuestPhoto('draft-hook', false));
    expect(disabledResult.current).toBeNull();

    const { result } = renderHook(
      ({ draftId, enabled }) => useGuestPhoto(draftId, enabled),
      { initialProps: { draftId: 'draft-hook' as string | undefined, enabled: true } },
    );

    await waitFor(() => {
      expect(result.current?.dataUrl).toBe(persisted.dataUrl);
    });

    const replacement = new File([JPEG_BYTES], 'hook2.jpg', { type: 'image/jpeg' });
    await act(async () => {
      await saveGuestPhoto('draft-hook', replacement);
    });
    expect(result.current?.mimeType).toBe('image/jpeg');

    await act(async () => {
      await removeGuestPhoto('draft-hook');
    });
    expect(result.current).toBeNull();
  });
});
