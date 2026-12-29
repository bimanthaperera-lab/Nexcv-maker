// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CvPhotoAdjustModal, type CvPhotoAdjustModalProps } from './CvPhotoAdjustModal';
import type { PhotoAdjustSource } from './photoCropUtils';

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

function stubObjectUrlMocks(previewUrl = 'blob:adjust-preview-1') {
  const createSpy = vi.fn().mockReturnValue(previewUrl);
  const revokeSpy = vi.fn();
  Object.defineProperty(URL, 'createObjectURL', { value: createSpy, configurable: true, writable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revokeSpy, configurable: true, writable: true });
  return { createSpy, revokeSpy };
}

function mockCanvasExport(options: { fail?: boolean } = {}) {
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
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, type) => {
    if (options.fail) {
      throw new DOMException('Tainted canvas', 'SecurityError');
    }
    cb(new Blob([new Uint8Array(64)], { type: type ?? 'image/jpeg' }));
  });
  return { ctx };
}

function createSampleFileSource(name = 'headshot.jpg', type = 'image/jpeg'): PhotoAdjustSource {
  return { kind: 'file', file: new File([new Uint8Array(64)], name, { type }) };
}

async function renderLoadedModal(
  overrides: Partial<CvPhotoAdjustModalProps> = {},
  dimensions: { width: number; height: number } = { width: 1600, height: 800 },
) {
  const onCancel = vi.fn();
  const onApply = vi.fn();
  const props: CvPhotoAdjustModalProps = {
    open: true,
    source: createSampleFileSource(),
    onCancel,
    onApply,
    ...overrides,
  };
  const view = render(<CvPhotoAdjustModal {...props} />);
  const img = (await screen.findByAltText('Profile photo preview')) as HTMLImageElement;
  Object.defineProperty(img, 'naturalWidth', { value: dimensions.width, configurable: true });
  Object.defineProperty(img, 'naturalHeight', { value: dimensions.height, configurable: true });
  fireEvent.load(img);
  await waitFor(() => {
    expect((screen.getByRole('button', { name: 'Save photo' }) as HTMLButtonElement).disabled).toBe(false);
  });
  return { ...view, props, img };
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CvPhotoAdjustModal', () => {
  it('opens with loaded image and updates zoom via buttons and range slider', async () => {
    stubObjectUrlMocks();
    const user = userEvent.setup();
    await renderLoadedModal();

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('0°')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Reset' }) as HTMLButtonElement).disabled).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('125%')).toBeTruthy();

    const zoomSlider = screen.getByLabelText('Zoom') as HTMLInputElement;
    fireEvent.change(zoomSlider, { target: { value: '2' } });
    expect(screen.getByText('200%')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(screen.getByText('175%')).toBeTruthy();
  });

  it('updates rotation via -90/+90 buttons with wrapping and via rotation slider', async () => {
    stubObjectUrlMocks();
    const user = userEvent.setup();
    await renderLoadedModal();

    await user.click(screen.getByRole('button', { name: 'Rotate 90 degrees left' }));
    expect(screen.getByText('-90°')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Rotate 90 degrees left' }));
    expect(screen.getByText('180°')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Rotate 90 degrees right' }));
    expect(screen.getByText('-90°')).toBeTruthy();

    const rotationSlider = screen.getByLabelText('Rotation angle') as HTMLInputElement;
    fireEvent.change(rotationSlider, { target: { value: '35' } });
    expect(screen.getByText('35°')).toBeTruthy();
  });

  it('nudges pan via keyboard arrow keys (clamped to bounds) and restores defaults on Reset', async () => {
    stubObjectUrlMocks();
    const user = userEvent.setup();
    await renderLoadedModal({}, { width: 1600, height: 800 });

    const stage = screen.getByRole('group', { name: /Photo framing area/i });
    const transformEl = screen.getByTestId('photo-stage-transform') as HTMLDivElement;

    // Landscape 2:1 at zoom 1 has horizontal pan room (maxX = 0.5) and zero vertical pan room (maxY = 0).
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    expect(transformEl.style.transform).toContain('translate(2.5%, 0%)');

    // Vertical nudge should stay clamped at 0%
    fireEvent.keyDown(stage, { key: 'ArrowDown' });
    expect(transformEl.style.transform).toContain('translate(2.5%, 0%)');

    // Extreme nudging should clamp at 50% (never exceed maxU = 0.5)
    for (let i = 0; i < 30; i += 1) {
      fireEvent.keyDown(stage, { key: 'ArrowRight' });
    }
    expect(transformEl.style.transform).toContain('translate(50%, 0%)');

    // Also adjust zoom and rotation, then click Reset
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Rotate 90 degrees right' }));
    expect(screen.getByText('125%')).toBeTruthy();
    expect(screen.getByText('90°')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText('0°')).toBeTruthy();
    expect(transformEl.style.transform).toBe('translate(0%, 0%) rotate(0deg)');
    expect((screen.getByRole('button', { name: 'Reset' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('invokes onCancel without calling onApply when Cancel is clicked and revokes object URL on unmount', async () => {
    const { revokeSpy } = stubObjectUrlMocks('blob:cancel-check');
    const user = userEvent.setup();
    const { props, unmount } = await renderLoadedModal();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onApply).not.toHaveBeenCalled();

    unmount();
    expect(revokeSpy).toHaveBeenCalledWith('blob:cancel-check');
  });

  it('exports a baked File and invokes onApply when Save photo is clicked', async () => {
    stubObjectUrlMocks();
    mockCanvasExport();
    const user = userEvent.setup();
    const { props } = await renderLoadedModal({
      source: createSampleFileSource('portrait.png', 'image/png'),
    });

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Save photo' }));

    await waitFor(() => {
      expect(props.onApply).toHaveBeenCalledTimes(1);
    });
    const bakedFile = (props.onApply as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as File;
    expect(bakedFile).toBeInstanceOf(File);
    expect(bakedFile.name).toBe('portrait.png');
    expect(bakedFile.type).toBe('image/png');
  });

  it('renders a consumer-safe alert when loading a remote photo fails and disables Save photo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    render(
      <CvPhotoAdjustModal
        open
        source={{ kind: 'url', url: '/uploads/broken.jpg' }}
        onCancel={vi.fn()}
        onApply={vi.fn()}
      />,
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'Could not load this photo for editing. Please try uploading a new photo.',
    );
    expect((screen.getByRole('button', { name: 'Save photo' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders a consumer-safe alert when canvas export fails without calling onApply', async () => {
    stubObjectUrlMocks();
    mockCanvasExport({ fail: true });
    const user = userEvent.setup();
    const { props } = await renderLoadedModal();

    await user.click(screen.getByRole('button', { name: 'Save photo' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Could not save the adjusted photo. Please try again.');
    expect(props.onApply).not.toHaveBeenCalled();
  });

  it('disables directional position buttons and shows "Zoom in to move" for a square photo at 100% zoom', async () => {
    stubObjectUrlMocks();
    await renderLoadedModal({}, { width: 800, height: 800 });

    expect(screen.getByText('Zoom in to move')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Move photo left' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Move photo right' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Move photo up' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Move photo down' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Center photo' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('moves photo via directional buttons when zoomed in and centers pan while preserving zoom and rotation', async () => {
    stubObjectUrlMocks();
    const user = userEvent.setup();
    await renderLoadedModal({}, { width: 800, height: 800 });

    const transformEl = screen.getByTestId('photo-stage-transform') as HTMLDivElement;

    // Zoom in so all four directions have pan room, and rotate 90° to verify preservation on Center
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    await user.click(screen.getByRole('button', { name: 'Rotate 90 degrees right' }));
    expect(screen.queryByText('Zoom in to move')).toBeNull();
    expect(screen.getByText('Centered')).toBeTruthy();

    const leftBtn = screen.getByRole('button', { name: 'Move photo left' }) as HTMLButtonElement;
    const rightBtn = screen.getByRole('button', { name: 'Move photo right' }) as HTMLButtonElement;
    const upBtn = screen.getByRole('button', { name: 'Move photo up' }) as HTMLButtonElement;
    const downBtn = screen.getByRole('button', { name: 'Move photo down' }) as HTMLButtonElement;
    const centerBtn = screen.getByRole('button', { name: 'Center photo' }) as HTMLButtonElement;

    expect(leftBtn.disabled).toBe(false);
    expect(rightBtn.disabled).toBe(false);
    expect(upBtn.disabled).toBe(false);
    expect(downBtn.disabled).toBe(false);
    expect(centerBtn.disabled).toBe(true);

    await user.click(rightBtn);
    expect(transformEl.style.transform).toContain('translate(5%, 0%)');
    expect(centerBtn.disabled).toBe(false);

    await user.click(leftBtn);
    expect(transformEl.style.transform).toContain('translate(0%, 0%)');

    await user.click(leftBtn);
    expect(transformEl.style.transform).toContain('translate(-5%, 0%)');

    await user.click(downBtn);
    expect(transformEl.style.transform).toContain('translate(-5%, 5%)');

    await user.click(upBtn);
    expect(transformEl.style.transform).toContain('translate(-5%, 0%)');

    await user.click(upBtn);
    expect(transformEl.style.transform).toContain('translate(-5%, -5%)');
    expect(screen.getByText('X -5% · Y -5%')).toBeTruthy();

    // Center photo resets pan to 0%, 0% while preserving zoom (125%) and rotation (90°)
    await user.click(centerBtn);
    expect(transformEl.style.transform).toBe('translate(0%, 0%) rotate(90deg)');
    expect(screen.getByText('Centered')).toBeTruthy();
    expect(screen.getByText('125%')).toBeTruthy();
    expect(screen.getByText('90°')).toBeTruthy();
    expect(centerBtn.disabled).toBe(true);
  });

  it('bounds modal body height with vertical scrolling so header and footer remain reachable', async () => {
    stubObjectUrlMocks();
    await renderLoadedModal();

    const body = screen.getByTestId('photo-adjust-body');
    expect(body.className).toContain('max-h-[calc(100dvh-11rem)]');
    expect(body.className).toContain('overflow-y-auto');
  });

  it('does not invoke onApply if unmounted while canvas.toBlob export is still in flight', async () => {
    stubObjectUrlMocks();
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

    let resolveBlob: ((blob: Blob | null) => void) | null = null;
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      resolveBlob = cb;
    });

    const { props, unmount } = await renderLoadedModal();
    fireEvent.click(screen.getByRole('button', { name: 'Save photo' }));

    await waitFor(() => {
      expect(resolveBlob).not.toBeNull();
    });

    unmount();
    resolveBlob!(new Blob([new Uint8Array(64)], { type: 'image/jpeg' }));
    await Promise.resolve();
    await Promise.resolve();

    expect(props.onApply).not.toHaveBeenCalled();
  });
});
