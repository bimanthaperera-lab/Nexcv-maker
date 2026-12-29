import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crosshair, Loader2, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Modal } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import {
  DEFAULT_PHOTO_TRANSFORM, PHOTO_ROTATION_MAX, PHOTO_ROTATION_MIN, PHOTO_ZOOM_BUTTON_STEP,
  PHOTO_ZOOM_MAX, PHOTO_ZOOM_MIN, PHOTO_ZOOM_STEP, type LoadedAdjustImageSource,
  type PhotoAdjustSource, type PhotoAdjustTransform, clampRotationDeg, clampZoom,
  computePhotoLayout, exportAdjustedPhotoToFile, isPhotoAbortError, loadAdjustImageSource,
  wrapRotationDeg,
} from './photoCropUtils';

export interface CvPhotoAdjustModalProps { open: boolean; source: PhotoAdjustSource | null; onCancel: () => void; onApply: (file: File) => void | Promise<void>; }

interface DragState { pointerId: number; startX: number; startY: number; startPanX: number; startPanY: number; }
interface RowAction { label: string; disabled: boolean; onClick: () => void; icon: ReactNode; }
interface ControlRowProps {
  id: string; label: string; ariaLabel: string; readout: string; valueText: string;
  min: number; max: number; step: number; value: number; disabled: boolean; centeredTrack?: boolean;
  leftAction: RowAction; rightAction: RowAction; onChange: (value: number) => void;
}

const LOAD_ERROR_COPY = 'Could not load this photo for editing. Please try uploading a new photo.';
const SAVE_ERROR_COPY = 'Could not save the adjusted photo. Please try again.';
const KEYBOARD_PAN_STEP = 0.025;
const KEYBOARD_PAN_FINE_STEP = 0.005;
const POSITION_BUTTON_STEP = 0.05;
const PAN_EPSILON = 1e-4;

const normalizePercent = (value: number): number => {
  const rounded = Math.round(value * 100);
  return rounded === 0 ? 0 : rounded;
};

const RANGE_INPUT_CLASSES = cn(
  'absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:rounded-full disabled:cursor-not-allowed disabled:opacity-50',
  '[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:bg-transparent [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:bg-transparent',
  '[&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-surface [&::-webkit-slider-thumb]:shadow-studio-sm [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 [&::-webkit-slider-thumb]:hover:scale-105',
  '[&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-surface [&::-moz-range-thumb]:shadow-studio-sm [&::-moz-range-thumb]:transition-transform [&::-moz-range-thumb]:duration-150 [&::-moz-range-thumb]:hover:scale-105',
);

const ICON_BTN_CLASSES = cn(
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary shadow-studio-xs transition-colors cursor-pointer',
  'hover:border-border-strong hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35',
  'disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-border disabled:hover:bg-surface disabled:hover:text-ink-secondary',
);

function AdjustControlRow({
  id, label, ariaLabel, readout, valueText, min, max, step, value, disabled,
  centeredTrack = false, leftAction, rightAction, onChange,
}: ControlRowProps) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-xs font-medium text-ink">{label}</label>
        <span className="font-mono text-xs tabular-nums text-ink-secondary">{readout}</span>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={leftAction.label} title={leftAction.label} disabled={leftAction.disabled} onClick={leftAction.onClick} className={ICON_BTN_CLASSES}>{leftAction.icon}</button>
        <div className="relative flex h-5 flex-1 items-center">
          <div aria-hidden="true" className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full border border-border bg-surface-subtle">
            {centeredTrack ? (
              <>
                <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border-strong" />
                <div className="absolute inset-y-0 bg-primary transition-[left,width] duration-75" style={{ left: `${Math.min(50, pct)}%`, width: `${Math.abs(pct - 50)}%` }} />
              </>
            ) : (
              <div className="h-full rounded-full bg-primary transition-[width] duration-75" style={{ width: `${pct}%` }} />
            )}
          </div>
          <input id={id} type="range" min={min} max={max} step={step} value={value} aria-label={ariaLabel} aria-valuetext={valueText} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className={RANGE_INPUT_CLASSES} />
        </div>
        <button type="button" aria-label={rightAction.label} title={rightAction.label} disabled={rightAction.disabled} onClick={rightAction.onClick} className={ICON_BTN_CLASSES}>{rightAction.icon}</button>
      </div>
    </div>
  );
}

export function CvPhotoAdjustModal({ open, source, onCancel, onApply }: CvPhotoAdjustModalProps) {
  const zoomId = useId();
  const rotationId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const sessionRef = useRef(0);

  const [loadedSource, setLoadedSource] = useState<LoadedAdjustImageSource | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [isLoadingSource, setIsLoadingSource] = useState(false);
  const [isImageReady, setIsImageReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transform, setTransform] = useState<PhotoAdjustTransform>(DEFAULT_PHOTO_TRANSFORM);

  useEffect(() => {
    sessionRef.current += 1;
    dragRef.current = null;
    setIsDragging(false); setIsApplying(false); setTransform(DEFAULT_PHOTO_TRANSFORM);
    setNaturalSize(null); setIsImageReady(false); setErrorMessage(null); setLoadedSource(null);
    if (!open || !source) { setIsLoadingSource(false); return undefined; }

    const controller = new AbortController();
    let activeLoaded: LoadedAdjustImageSource | null = null;
    setIsLoadingSource(true);

    void loadAdjustImageSource(source, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) { result.revoke(); return; }
        activeLoaded = result; setLoadedSource(result); setIsLoadingSource(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isPhotoAbortError(error)) return;
        setIsLoadingSource(false); setErrorMessage(LOAD_ERROR_COPY);
      });

    return () => { sessionRef.current += 1; controller.abort(); activeLoaded?.revoke(); activeLoaded = null; };
  }, [open, source]);

  const layout = naturalSize
    ? computePhotoLayout(naturalSize.width, naturalSize.height, transform)
    : { drawWidthRatio: 1, drawHeightRatio: 1, clampedPanX: 0, clampedPanY: 0 };

  const applyTransform = useCallback((updater: (prev: PhotoAdjustTransform) => PhotoAdjustTransform) => {
    setTransform((prev) => {
      const next = updater(prev);
      const normalized: PhotoAdjustTransform = {
        zoom: clampZoom(next.zoom), rotationDeg: clampRotationDeg(next.rotationDeg), panX: next.panX, panY: next.panY,
      };
      if (!naturalSize) return normalized;
      const clamped = computePhotoLayout(naturalSize.width, naturalSize.height, normalized);
      return { ...normalized, panX: clamped.clampedPanX, panY: clamped.clampedPanY };
    });
  }, [naturalSize]);

  const controlsEnabled = isImageReady && !isLoadingSource && !isApplying;
  const isStageLoading = isLoadingSource || (Boolean(loadedSource) && !isImageReady && !errorMessage);
  const isCentered = Math.abs(layout.clampedPanX) < PAN_EPSILON && Math.abs(layout.clampedPanY) < PAN_EPSILON;
  const isDefaultTransform =
    Math.abs(transform.zoom - DEFAULT_PHOTO_TRANSFORM.zoom) < PAN_EPSILON &&
    isCentered &&
    Math.abs(transform.rotationDeg) < PAN_EPSILON;

  const probePan = (dx: number, dy: number): boolean => {
    if (!naturalSize) return false;
    const probed = computePhotoLayout(naturalSize.width, naturalSize.height, {
      ...transform, panX: layout.clampedPanX + dx, panY: layout.clampedPanY + dy,
    });
    return dx !== 0
      ? Math.abs(probed.clampedPanX - layout.clampedPanX) > PAN_EPSILON
      : Math.abs(probed.clampedPanY - layout.clampedPanY) > PAN_EPSILON;
  };
  const canMoveLeft = probePan(-POSITION_BUTTON_STEP, 0);
  const canMoveRight = probePan(POSITION_BUTTON_STEP, 0);
  const canMoveUp = probePan(0, -POSITION_BUTTON_STEP);
  const canMoveDown = probePan(0, POSITION_BUTTON_STEP);
  const canPanAny = canMoveLeft || canMoveRight || canMoveUp || canMoveDown;

  const handleImageLoad = () => {
    const img = imageRef.current;
    if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      setIsImageReady(false); setNaturalSize(null); setErrorMessage(LOAD_ERROR_COPY); return;
    }
    setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight }); setIsImageReady(true); setErrorMessage(null);
  };

  const handleImageError = () => { setIsImageReady(false); setNaturalSize(null); setErrorMessage(LOAD_ERROR_COPY); };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!controlsEnabled || event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, startPanX: layout.clampedPanX, startPanY: layout.clampedPanY };
    setIsDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !controlsEnabled) return;
    const rect = stageRef.current?.getBoundingClientRect();
    const width = rect && rect.width > 0 ? rect.width : 280;
    const height = rect && rect.height > 0 ? rect.height : 280;
    applyTransform((prev) => ({
      ...prev, panX: drag.startPanX + (event.clientX - drag.startX) / width, panY: drag.startPanY + (event.clientY - drag.startY) / height,
    }));
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleStageKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!controlsEnabled) return;
    const step = event.shiftKey ? KEYBOARD_PAN_FINE_STEP : KEYBOARD_PAN_STEP;
    const actions: Record<string, () => void> = {
      ArrowUp: () => applyTransform((p) => ({ ...p, panY: p.panY - step })),
      ArrowDown: () => applyTransform((p) => ({ ...p, panY: p.panY + step })),
      ArrowLeft: () => applyTransform((p) => ({ ...p, panX: p.panX - step })),
      ArrowRight: () => applyTransform((p) => ({ ...p, panX: p.panX + step })),
      '+': () => applyTransform((p) => ({ ...p, zoom: p.zoom + PHOTO_ZOOM_BUTTON_STEP })),
      '=': () => applyTransform((p) => ({ ...p, zoom: p.zoom + PHOTO_ZOOM_BUTTON_STEP })),
      '-': () => applyTransform((p) => ({ ...p, zoom: p.zoom - PHOTO_ZOOM_BUTTON_STEP })),
      _: () => applyTransform((p) => ({ ...p, zoom: p.zoom - PHOTO_ZOOM_BUTTON_STEP })),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const handleSave = async () => {
    if (!controlsEnabled || !imageRef.current || !loadedSource) return;
    const session = sessionRef.current;
    setIsApplying(true);
    setErrorMessage(null);
    try {
      const bakedFile = await exportAdjustedPhotoToFile(
        imageRef.current,
        { ...transform, panX: layout.clampedPanX, panY: layout.clampedPanY },
        { mimeType: loadedSource.mimeType, fileName: loadedSource.fileName },
      );
      if (sessionRef.current !== session) return;
      await onApply(bakedFile);
    } catch {
      if (sessionRef.current === session) setErrorMessage(SAVE_ERROR_COPY);
    } finally {
      if (sessionRef.current === session) setIsApplying(false);
    }
  };

  const zoomPercent = Math.round(transform.zoom * 100);
  const rotationDisplay = Math.round(transform.rotationDeg);
  const panXPercent = normalizePercent(layout.clampedPanX);
  const panYPercent = normalizePercent(layout.clampedPanY);

  return (
    <Modal
      open={open} onClose={onCancel} size="md" title="Adjust profile photo"
      description="Drag or use the controls below to position, zoom, or rotate your photo."
      dismissible={!isApplying}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button size="sm" variant="ghost" disabled={isDefaultTransform || !controlsEnabled} onClick={() => setTransform(DEFAULT_PHOTO_TRANSFORM)}>Reset</Button>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={isApplying} onClick={onCancel}>Cancel</Button>
            <Button size="sm" variant="primary" loading={isApplying} disabled={!isImageReady || isLoadingSource} onClick={() => void handleSave()}>Save photo</Button>
          </div>
        </div>
      }
    >
      <div data-testid="photo-adjust-body" className="max-h-[calc(100dvh-11rem)] overflow-y-auto pr-0.5 space-y-4">
        <div className="rounded-xl border border-border studio-drafting-mat p-3.5 sm:p-4">
          <div
            ref={stageRef} tabIndex={0} role="group"
            aria-label="Photo framing area. Drag or use arrow keys to reposition."
            onPointerDown={handlePointerDown} onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd} onPointerCancel={handlePointerEnd} onKeyDown={handleStageKeyDown}
            className={cn(
              'relative mx-auto h-[264px] w-[264px] sm:h-[280px] sm:w-[280px] overflow-hidden rounded-xl border border-border bg-canvas select-none touch-none outline-none transition-shadow focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/35',
              controlsEnabled ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
            )}
          >
            {loadedSource && (
              <div
                data-testid="photo-stage-transform"
                className={cn('pointer-events-none absolute inset-0 flex items-center justify-center', !isImageReady && 'opacity-0')}
                style={{ transform: `translate(${layout.clampedPanX * 100}%, ${layout.clampedPanY * 100}%) rotate(${transform.rotationDeg}deg)` }}
              >
                <img
                  ref={imageRef} src={loadedSource.objectUrl} alt="Profile photo preview" draggable={false}
                  onLoad={handleImageLoad} onError={handleImageError}
                  className="pointer-events-none max-w-none shrink-0 select-none"
                  style={{ width: `${layout.drawWidthRatio * 100}%`, height: `${layout.drawHeightRatio * 100}%` }}
                />
              </div>
            )}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full border border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.28)]" />
            <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 transition-opacity duration-150', isDragging ? 'opacity-100' : 'opacity-0')}>
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" /><div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" /><div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
            </div>
            {isStageLoading && (
              <div role="status" aria-label="Loading photo" className="absolute inset-0 flex items-center justify-center bg-canvas/85">
                <Loader2 className="h-5 w-5 animate-spin text-ink-secondary" aria-hidden="true" />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <AdjustControlRow
            id={zoomId} label="Zoom" ariaLabel="Zoom" readout={`${zoomPercent}%`} valueText={`${zoomPercent}%`}
            min={PHOTO_ZOOM_MIN} max={PHOTO_ZOOM_MAX} step={PHOTO_ZOOM_STEP} value={transform.zoom} disabled={!controlsEnabled}
            leftAction={{ label: 'Zoom out', disabled: !controlsEnabled || transform.zoom <= PHOTO_ZOOM_MIN, onClick: () => applyTransform((p) => ({ ...p, zoom: p.zoom - PHOTO_ZOOM_BUTTON_STEP })), icon: <Minus className="h-3.5 w-3.5" aria-hidden="true" /> }}
            rightAction={{ label: 'Zoom in', disabled: !controlsEnabled || transform.zoom >= PHOTO_ZOOM_MAX, onClick: () => applyTransform((p) => ({ ...p, zoom: p.zoom + PHOTO_ZOOM_BUTTON_STEP })), icon: <Plus className="h-3.5 w-3.5" aria-hidden="true" /> }}
            onChange={(zoom) => applyTransform((p) => ({ ...p, zoom }))}
          />
          <AdjustControlRow
            id={rotationId} label="Rotation" ariaLabel="Rotation angle" readout={`${rotationDisplay}°`} valueText={`${rotationDisplay} degrees`}
            min={PHOTO_ROTATION_MIN} max={PHOTO_ROTATION_MAX} step={1} value={transform.rotationDeg} disabled={!controlsEnabled} centeredTrack
            leftAction={{ label: 'Rotate 90 degrees left', disabled: !controlsEnabled, onClick: () => applyTransform((p) => ({ ...p, rotationDeg: wrapRotationDeg(p.rotationDeg - 90) })), icon: <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> }}
            rightAction={{ label: 'Rotate 90 degrees right', disabled: !controlsEnabled, onClick: () => applyTransform((p) => ({ ...p, rotationDeg: wrapRotationDeg(p.rotationDeg + 90) })), icon: <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> }}
            onChange={(rotationDeg) => applyTransform((p) => ({ ...p, rotationDeg }))}
          />
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink">Position</span>
              {isImageReady && !canPanAny ? (
                <span className="text-[11px] text-ink-muted">Zoom in to move</span>
              ) : (
                <span className="font-mono text-xs tabular-nums text-ink-secondary">
                  {isCentered ? 'Centered' : `X ${panXPercent}% · Y ${panYPercent}%`}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" role="group" aria-label="Move photo position">
                <button type="button" aria-label="Move photo left" title="Move photo left" disabled={!controlsEnabled || !canMoveLeft} onClick={() => applyTransform((p) => ({ ...p, panX: p.panX - POSITION_BUTTON_STEP }))} className={ICON_BTN_CLASSES}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /></button>
                <button type="button" aria-label="Move photo right" title="Move photo right" disabled={!controlsEnabled || !canMoveRight} onClick={() => applyTransform((p) => ({ ...p, panX: p.panX + POSITION_BUTTON_STEP }))} className={ICON_BTN_CLASSES}><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
                <button type="button" aria-label="Move photo up" title="Move photo up" disabled={!controlsEnabled || !canMoveUp} onClick={() => applyTransform((p) => ({ ...p, panY: p.panY - POSITION_BUTTON_STEP }))} className={ICON_BTN_CLASSES}><ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /></button>
                <button type="button" aria-label="Move photo down" title="Move photo down" disabled={!controlsEnabled || !canMoveDown} onClick={() => applyTransform((p) => ({ ...p, panY: p.panY + POSITION_BUTTON_STEP }))} className={ICON_BTN_CLASSES}><ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /></button>
              </div>
              <button
                type="button" aria-label="Center photo" title="Center photo"
                disabled={!controlsEnabled || isCentered}
                onClick={() => applyTransform((p) => ({ ...p, panX: 0, panY: 0 }))}
                className={cn(ICON_BTN_CLASSES, 'w-auto gap-1.5 px-2.5 text-xs font-medium')}
              >
                <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Center</span>
              </button>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-xs text-danger">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
