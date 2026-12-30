// @vitest-environment jsdom
import { CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CvPhotoUploadControl,
  type CvPhotoUploadControlProps,
} from './CvPhotoUploadControl';
import * as photoCropUtils from './photoCropUtils';

const SAMPLE_URL = '/uploads/user-42_123e4567-e89b-12d3-a456-426614174000.png';

function createMockFile(name: string, type: string, sizeBytes: number): File {
  const bytes = new Uint8Array(Math.min(sizeBytes, 16));
  const file = new File([bytes], name, { type });
  if (sizeBytes !== bytes.byteLength) {
    Object.defineProperty(file, 'size', { value: sizeBytes, configurable: true });
  }
  return file;
}

function renderControl(overrides: Partial<CvPhotoUploadControlProps> = {}) {
  const props: CvPhotoUploadControlProps = {
    photoUrl: '',
    fullName: 'Kasun Perera',
    isAuthenticated: true,
    isAuthLoading: false,
    isRemoving: false,
    onUploadFile: vi.fn().mockResolvedValue(SAMPLE_URL),
    onRemove: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  const view = render(
    <MemoryRouter>
      <CvPhotoUploadControl {...props} />
    </MemoryRouter>,
  );
  return { ...view, props };
}

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

function stubObjectUrlMocks(prefix = 'blob:preview') {
  let count = 0;
  const createUrlSpy = vi.fn(() => `${prefix}-${++count}`);
  const revokeUrlSpy = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', {
    value: createUrlSpy,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: revokeUrlSpy,
    configurable: true,
    writable: true,
  });
  return { createUrlSpy, revokeUrlSpy };
}

async function loadAdjusterPreviewImage(): Promise<HTMLImageElement> {
  const previewImg = (await screen.findByAltText('Profile photo preview')) as HTMLImageElement;
  Object.defineProperty(previewImg, 'naturalWidth', { value: 800, configurable: true });
  Object.defineProperty(previewImg, 'naturalHeight', { value: 600, configurable: true });
  fireEvent.load(previewImg);
  return previewImg;
}

async function confirmAdjusterModal(bakedFile: File): Promise<void> {
  vi.spyOn(photoCropUtils, 'exportAdjustedPhotoToFile').mockResolvedValueOnce(bakedFile);
  await loadAdjusterPreviewImage();
  const saveButton = screen.getByRole('button', { name: 'Save photo' }) as HTMLButtonElement;
  await waitFor(() => {
    expect(saveButton.disabled).toBe(false);
  });
  fireEvent.click(saveButton);
}

beforeEach(() => {
  stubObjectUrlMocks();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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
  vi.restoreAllMocks();
});

describe('CvPhotoUploadControl (TC-UPL-010 & TC-UPL-013)', () => {
  it('blocks invalid file type and >2MB file client-side with role="alert" without opening adjuster or calling onUploadFile', () => {
    const { props } = renderControl();
    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;

    const svgFile = createMockFile('avatar.svg', 'image/svg+xml', 512);
    fireEvent.change(input, { target: { files: [svgFile] } });

    expect(screen.getByRole('alert').textContent).toContain('JPEG, PNG, or WebP');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(props.onUploadFile).not.toHaveBeenCalled();

    const oversizedFile = createMockFile('big.png', 'image/png', CV_PHOTO_MAX_SIZE_BYTES + 1);
    fireEvent.change(input, { target: { files: [oversizedFile] } });

    expect(screen.getByRole('alert').textContent).toContain('2 MB or smaller');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(props.onUploadFile).not.toHaveBeenCalled();
  });

  it('opens adjuster on file select and aborts cleanly when Cancel is clicked without calling onUploadFile', async () => {
    const user = userEvent.setup();
    const { props } = renderControl({ photoUrl: SAMPLE_URL });

    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [createMockFile('headshot.png', 'image/png', 2048)] },
    });

    expect(await screen.findByRole('dialog')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(props.onUploadFile).not.toHaveBeenCalled();
    expect((screen.getByAltText('Kasun Perera profile photo') as HTMLImageElement).src).toContain(
      SAMPLE_URL,
    );
  });

  it('adjusts via modal, uploads baked file with determinate progressbar, and renders Adjust, Replace, and Remove', async () => {
    const { createUrlSpy, revokeUrlSpy } = stubObjectUrlMocks('blob:local-preview');
    let emitProgress: ((pct: number) => void) | null = null;
    let resolveUpload: ((url: string) => void) | null = null;

    const uploadSpy = vi.fn(
      (
        _file: File,
        options: { onProgress: (percent: number) => void; signal: AbortSignal },
      ) =>
        new Promise<string>((resolve) => {
          emitProgress = options.onProgress;
          resolveUpload = resolve;
        }),
    );

    function StatefulHarness() {
      const [photoUrl, setPhotoUrl] = useState('');
      return (
        <MemoryRouter>
          <CvPhotoUploadControl
            photoUrl={photoUrl}
            fullName="Kasun Perera"
            isAuthenticated
            onUploadFile={async (file, opts) => {
              const url = await uploadSpy(file, opts);
              setPhotoUrl(url);
              return url;
            }}
            onRemove={async () => {
              setPhotoUrl('');
            }}
          />
        </MemoryRouter>
      );
    }

    render(<StatefulHarness />);

    const originalPng = createMockFile('headshot.png', 'image/png', 2048);
    const bakedPng = createMockFile('headshot-baked.png', 'image/png', 1024);
    fireEvent.change(screen.getByLabelText('Choose profile photo'), {
      target: { files: [originalPng] },
    });

    await confirmAdjusterModal(bakedPng);

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(1);
    });
    expect(uploadSpy.mock.calls[0]?.[0]).toBe(bakedPng);
    expect(createUrlSpy).toHaveBeenCalledWith(bakedPng);

    const progressbar = screen.getByRole('progressbar');
    expect(progressbar.getAttribute('aria-valuemin')).toBe('0');
    expect(progressbar.getAttribute('aria-valuemax')).toBe('100');
    expect(progressbar.getAttribute('aria-valuenow')).toBe('0');

    act(() => {
      emitProgress?.(64);
    });
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('64');
    expect(screen.getByText('64%')).toBeTruthy();

    await act(async () => {
      resolveUpload?.(SAMPLE_URL);
    });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).toBeNull();
    });

    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:local-preview-2');
    const img = screen.getByAltText('Kasun Perera profile photo') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain(SAMPLE_URL);
    expect(screen.getByRole('button', { name: 'Adjust' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();

    createUrlSpy.mockClear();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    fireEvent.click(screen.getByRole('button', { name: 'Adjust' }));
    await loadAdjusterPreviewImage();

    expect(createUrlSpy).toHaveBeenCalledWith(originalPng);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('re-adjusts from resolved photoUrl via fetch when no in-session original file exists', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' }), {
        status: 200,
        headers: { 'content-type': 'image/png' },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const bakedFile = createMockFile('re-adjusted.png', 'image/png', 1024);
    const { props } = renderControl({ photoUrl: SAMPLE_URL });

    fireEvent.click(screen.getByRole('button', { name: 'Adjust' }));
    await confirmAdjusterModal(bakedFile);

    await waitFor(() => {
      expect(props.onUploadFile).toHaveBeenCalledTimes(1);
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      `${window.location.origin}${SAMPLE_URL}`,
      expect.objectContaining({ mode: 'cors', credentials: 'omit' }),
    );
    expect(vi.mocked(props.onUploadFile).mock.calls[0]?.[0]).toBe(bakedFile);
  });

  it('supports drag-and-drop with active visual state and routes through adjuster modal', async () => {
    const uploadSpy = vi.fn().mockResolvedValue(SAMPLE_URL);
    const { container } = renderControl({ onUploadFile: uploadSpy });

    const dropzone = container.querySelector<HTMLElement>('.rounded-2xl');
    expect(dropzone).toBeTruthy();

    const validPng = createMockFile('dropped.png', 'image/png', 1024);
    const bakedPng = createMockFile('dropped-baked.png', 'image/png', 900);
    fireEvent.dragEnter(dropzone!, { dataTransfer: { files: [validPng] } });
    expect(dropzone!.getAttribute('data-drag-active')).toBe('true');

    fireEvent.drop(dropzone!, { dataTransfer: { files: [validPng] } });
    expect(dropzone!.getAttribute('data-drag-active')).toBeNull();
    expect(uploadSpy).not.toHaveBeenCalled();

    await confirmAdjusterModal(bakedPng);

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(1);
    });
    expect(uploadSpy.mock.calls[0]?.[0]).toBe(bakedPng);
  });

  it('aborts signal and clears uploading state without an error alert when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const { revokeUrlSpy } = stubObjectUrlMocks('blob:cancel-preview');

    const captured: { signal: AbortSignal | null } = { signal: null };
    const uploadSpy = vi.fn(
      (
        _file: File,
        options: { onProgress: (percent: number) => void; signal: AbortSignal },
      ) =>
        new Promise<string>((_resolve, reject) => {
          captured.signal = options.signal;
          options.signal.addEventListener('abort', () => {
            reject(new DOMException('Upload cancelled', 'AbortError'));
          });
        }),
    );

    renderControl({ onUploadFile: uploadSpy });

    fireEvent.change(screen.getByLabelText('Choose profile photo'), {
      target: { files: [createMockFile('headshot.png', 'image/png', 2048)] },
    });
    await confirmAdjusterModal(createMockFile('baked.png', 'image/png', 1024));

    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(captured.signal?.aborted).toBe(true);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:cancel-preview-2');
  });

  it('invokes onRemove when Remove button is clicked', async () => {
    const user = userEvent.setup();
    const { props } = renderControl({ photoUrl: SAMPLE_URL });

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(props.onRemove).toHaveBeenCalledTimes(1);
  });

  it('renders full upload control with subtle browser-storage note and Sign in link in guest mode', () => {
    renderControl({ isAuthenticated: false });

    expect(screen.getByRole('button', { name: 'Upload photo' })).toBeTruthy();
    expect(screen.getByLabelText('Choose profile photo')).toBeTruthy();
    expect(screen.getByText(/Saved in this browser\./)).toBeTruthy();
    expect(screen.getByText(/to save to your account\./)).toBeTruthy();
    expect(screen.queryByText('Sign in to add a headshot photo to your resume.')).toBeNull();

    const link = screen.getByRole('link', { name: 'Sign in' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/login?returnTo=%2Fbuilder');
  });

  it('renders local-draft note without Sign in link when authenticated in local storageMode', () => {
    renderControl({ isAuthenticated: true, storageMode: 'local' });

    expect(screen.getByRole('button', { name: 'Upload photo' })).toBeTruthy();
    expect(
      screen.getByText('Saved in this browser until you import this draft.'),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it('sets tabIndex={-1} on the hidden file input so keyboard focus lands on the visible upload button', () => {
    renderControl();
    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
    expect(input.tabIndex).toBe(-1);
  });

  it('aborts in-flight upload, revokes preview URL, and shows no error alert when scope changes on logout', async () => {
    const { revokeUrlSpy } = stubObjectUrlMocks('blob:logout-preview');
    const captured: { signal: AbortSignal | null } = { signal: null };
    const uploadSpy = vi.fn(
      (
        _file: File,
        options: { onProgress: (percent: number) => void; signal: AbortSignal },
      ) =>
        new Promise<string>((_resolve, reject) => {
          captured.signal = options.signal;
          options.signal.addEventListener('abort', () => {
            reject(new DOMException('Upload cancelled', 'AbortError'));
          });
        }),
    );

    const { rerender, props } = renderControl({ onUploadFile: uploadSpy });

    fireEvent.change(screen.getByLabelText('Choose profile photo'), {
      target: { files: [createMockFile('headshot.png', 'image/png', 2048)] },
    });
    await confirmAdjusterModal(createMockFile('baked.png', 'image/png', 1024));

    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toBeTruthy();
    });
    expect(captured.signal?.aborted).toBe(false);

    rerender(
      <MemoryRouter>
        <CvPhotoUploadControl {...props} isAuthenticated={false} />
      </MemoryRouter>,
    );

    expect(captured.signal?.aborted).toBe(true);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:logout-preview-2');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/Saved in this browser\./)).toBeTruthy();
  });

  it('closes open adjuster modal when uploadScopeKey changes', async () => {
    const { rerender, props } = renderControl({ uploadScopeKey: 'user-1:server:draft-1' });

    fireEvent.change(screen.getByLabelText('Choose profile photo'), {
      target: { files: [createMockFile('headshot.png', 'image/png', 2048)] },
    });
    expect(await screen.findByRole('dialog')).toBeTruthy();

    rerender(
      <MemoryRouter>
        <CvPhotoUploadControl {...props} uploadScopeKey="user-1:server:draft-2" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('renders loading skeleton without file input while auth is loading', () => {
    renderControl({ isAuthenticated: false, isAuthLoading: true });

    expect(screen.getByLabelText('Loading photo settings').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByLabelText('Choose profile photo')).toBeNull();
  });

  it('never renders dangerous or non-base64 photo URLs in img src and hides the Adjust button', () => {
    const unsafeUrls = [
      'data:image/svg+xml;base64,PHN2Zy8+',
      'data:image/png,raw',
      'data:text/html,<script>alert(1)</script>',
      'javascript:alert(1)',
    ];

    for (const unsafeUrl of unsafeUrls) {
      const { unmount } = renderControl({ photoUrl: unsafeUrl });
      expect(screen.queryByRole('img')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Adjust' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Upload photo' })).toBeTruthy();
      unmount();
    }
  });
});
