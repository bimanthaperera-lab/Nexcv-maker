// @vitest-environment jsdom
import { CV_PHOTO_MAX_SIZE_BYTES } from '@nexcv/shared';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CvPhotoUploadControl,
  type CvPhotoUploadControlProps,
} from './CvPhotoUploadControl';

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

function stubObjectUrlMocks(previewUrl: string) {
  const createUrlSpy = vi.fn().mockReturnValue(previewUrl);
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

afterEach(() => {
  cleanup();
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

describe('CvPhotoUploadControl (TC-UPL-010)', () => {
  it('blocks invalid file type and >2MB file client-side with role="alert" without calling onUploadFile', () => {
    const { props } = renderControl();
    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;

    const svgFile = createMockFile('avatar.svg', 'image/svg+xml', 512);
    fireEvent.change(input, { target: { files: [svgFile] } });

    expect(screen.getByRole('alert').textContent).toContain('JPEG, PNG, or WebP');
    expect(props.onUploadFile).not.toHaveBeenCalled();

    const oversizedFile = createMockFile('big.png', 'image/png', CV_PHOTO_MAX_SIZE_BYTES + 1);
    fireEvent.change(input, { target: { files: [oversizedFile] } });

    expect(screen.getByRole('alert').textContent).toContain('2 MB or smaller');
    expect(props.onUploadFile).not.toHaveBeenCalled();
  });

  it('uploads via file picker, renders determinate progressbar, and transitions to preview with Replace and Remove', async () => {
    const { createUrlSpy, revokeUrlSpy } = stubObjectUrlMocks('blob:local-preview-1');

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

    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
    const validPng = createMockFile('headshot.png', 'image/png', 2048);
    fireEvent.change(input, { target: { files: [validPng] } });

    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(createUrlSpy).toHaveBeenCalledWith(validPng);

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

    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:local-preview-1');
    const img = screen.getByAltText('Kasun Perera profile photo') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain(SAMPLE_URL);
    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();
  });

  it('supports drag-and-drop upload with active visual state', async () => {
    const uploadSpy = vi.fn().mockResolvedValue(SAMPLE_URL);
    const { container } = renderControl({ onUploadFile: uploadSpy });

    const dropzone = container.querySelector<HTMLElement>('.rounded-xl');
    expect(dropzone).toBeTruthy();

    const validPng = createMockFile('dropped.png', 'image/png', 1024);
    fireEvent.dragEnter(dropzone!, { dataTransfer: { files: [validPng] } });
    expect(dropzone!.getAttribute('data-drag-active')).toBe('true');

    fireEvent.drop(dropzone!, { dataTransfer: { files: [validPng] } });

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledTimes(1);
    });
    expect(uploadSpy.mock.calls[0]?.[0]).toBe(validPng);
    expect(dropzone!.getAttribute('data-drag-active')).toBeNull();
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

    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [createMockFile('headshot.png', 'image/png', 2048)] },
    });

    expect(screen.getByRole('progressbar')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(captured.signal?.aborted).toBe(true);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:cancel-preview');
  });

  it('invokes onRemove when Remove button is clicked', async () => {
    const user = userEvent.setup();
    const { props } = renderControl({ photoUrl: SAMPLE_URL });

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(props.onRemove).toHaveBeenCalledTimes(1);
  });

  it('renders sign-in prompt and hides file upload trigger in guest mode', () => {
    renderControl({ isAuthenticated: false });

    expect(
      screen.getByText('Sign in to add a headshot photo to your resume.'),
    ).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Sign in' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/login?returnTo=%2Fbuilder');
    expect(screen.queryByLabelText('Choose profile photo')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upload photo' })).toBeNull();
  });

  it('sets tabIndex={-1} on the hidden file input so keyboard focus lands on the visible upload button', () => {
    renderControl();
    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
    expect(input.tabIndex).toBe(-1);
  });

  it('aborts in-flight upload and revokes preview URL when isAuthenticated flips to false mid-upload', () => {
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

    const input = screen.getByLabelText('Choose profile photo') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [createMockFile('headshot.png', 'image/png', 2048)] },
    });

    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(captured.signal?.aborted).toBe(false);

    rerender(
      <MemoryRouter>
        <CvPhotoUploadControl {...props} isAuthenticated={false} />
      </MemoryRouter>,
    );

    expect(captured.signal?.aborted).toBe(true);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:logout-preview');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Sign in to add a headshot photo to your resume.')).toBeTruthy();
  });

  it('renders loading skeleton without file input while auth is loading', () => {
    renderControl({ isAuthenticated: false, isAuthLoading: true });

    expect(screen.getByLabelText('Loading photo settings').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByLabelText('Choose profile photo')).toBeNull();
  });
});
