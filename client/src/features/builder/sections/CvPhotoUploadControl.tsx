import { AlertCircle, SlidersHorizontal, Trash2, Upload, User, X } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Button } from '../../../components/ui';
import { ApiClientError } from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';
import { BUILDER_RETURN_TO, buildAuthPath } from '../../auth/authRedirect';
import { resolveCvPhotoDisplayUrl, validateCvPhotoFile } from '../api/uploadApi';
import { CvPhotoAdjustModal } from './CvPhotoAdjustModal';
import { isSafeCvPhotoUrl, type PhotoAdjustSource } from './photoCropUtils';

export type CvPhotoStorageMode = 'server' | 'local';

export interface CvPhotoUploadControlProps {
  photoUrl: string;
  fullName?: string;
  isAuthenticated: boolean;
  storageMode?: CvPhotoStorageMode;
  uploadScopeKey?: string;
  isAuthLoading?: boolean;
  isRemoving?: boolean;
  onUploadFile: (
    file: File,
    options: { onProgress: (percent: number) => void; signal: AbortSignal },
  ) => Promise<string>;
  onRemove: () => Promise<void>;
  signInPath?: string;
}

function getInitials(fullName?: string): string {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  const firstPart = parts[0] ?? '';
  if (parts.length === 0) return '';
  if (parts.length === 1) return Array.from(firstPart)[0]?.toUpperCase() ?? '';
  const lastPart = parts[parts.length - 1] ?? '';
  return `${Array.from(firstPart)[0] ?? ''}${Array.from(lastPart)[0] ?? ''}`.toUpperCase();
}

function isAbortError(error: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function toSafeErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError && error.message.trim().length > 0 ? error.message : fallback;
}

export function CvPhotoUploadControl({
  photoUrl, fullName, isAuthenticated, storageMode, uploadScopeKey,
  isAuthLoading = false, isRemoving = false, onUploadFile, onRemove, signInPath,
}: CvPhotoUploadControlProps) {
  const inRouter = useInRouterContext();
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const localPreviewUrlRef = useRef<string | null>(null);
  const pendingOriginalFileRef = useRef<File | null>(null);
  const lastOriginalFileRef = useRef<File | null>(null);
  const dragDepthRef = useRef(0);

  const resolvedStorageMode: CvPhotoStorageMode = storageMode ?? (isAuthenticated ? 'server' : 'local');
  const resolvedScopeKey = uploadScopeKey ?? `${isAuthenticated ? 'auth' : 'guest'}:${resolvedStorageMode}`;
  const prevScopeKeyRef = useRef(resolvedScopeKey);

  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);
  const [adjustSource, setAdjustSource] = useState<PhotoAdjustSource | null>(null);

  const resolvedPhotoUrl = isSafeCvPhotoUrl(photoUrl) ? resolveCvPhotoDisplayUrl(photoUrl) : '';
  const prevResolvedPhotoUrlRef = useRef(resolvedPhotoUrl);
  const hasPhoto = resolvedPhotoUrl.length > 0;
  const resolvedSignInPath = signInPath ?? buildAuthPath('/login', BUILDER_RETURN_TO);
  const initials = getInitials(fullName);
  const isBusy = isUploading || isRemoving;

  const revokeLocalPreview = useCallback(() => {
    if (localPreviewUrlRef.current) {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(localPreviewUrlRef.current);
      localPreviewUrlRef.current = null;
    }
    setLocalPreviewUrl(null);
  }, []);

  const abortActiveUpload = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsUploading(false);
    setProgress(0);
    setErrorMessage(null);
    revokeLocalPreview();
  }, [revokeLocalPreview]);

  useEffect(() => {
    setImgLoadFailed(false);
    if (prevResolvedPhotoUrlRef.current.length > 0 && resolvedPhotoUrl.length === 0) {
      lastOriginalFileRef.current = null;
    }
    prevResolvedPhotoUrlRef.current = resolvedPhotoUrl;
  }, [resolvedPhotoUrl]);

  useEffect(() => {
    if (prevScopeKeyRef.current === resolvedScopeKey) return;
    prevScopeKeyRef.current = resolvedScopeKey;
    pendingOriginalFileRef.current = null;
    lastOriginalFileRef.current = null;
    setAdjustSource(null);
    abortActiveUpload();
  }, [resolvedScopeKey, abortActiveUpload]);

  useEffect(() => () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    pendingOriginalFileRef.current = null;
    lastOriginalFileRef.current = null;
    revokeLocalPreview();
  }, [revokeLocalPreview]);

  const startUpload = useCallback(async (file: File) => {
    setErrorMessage(null);
    const validationError = validateCvPhotoFile(file);
    if (validationError) { setErrorMessage(validationError); return; }

    abortControllerRef.current?.abort();
    revokeLocalPreview();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (typeof URL.createObjectURL === 'function') {
      const objectUrl = URL.createObjectURL(file);
      localPreviewUrlRef.current = objectUrl;
      setLocalPreviewUrl(objectUrl);
    }

    setIsUploading(true);
    setProgress(0);
    setImgLoadFailed(false);

    try {
      await onUploadFile(file, {
        onProgress: (percent) => {
          if (abortControllerRef.current !== controller || controller.signal.aborted) return;
          setProgress(Math.min(100, Math.max(0, Math.round(percent))));
        },
        signal: controller.signal,
      });
    } catch (error: unknown) {
      if (!controller.signal.aborted && !isAbortError(error)) {
        setErrorMessage(toSafeErrorMessage(error, 'Could not upload your photo. Please try again.'));
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsUploading(false);
        setProgress(0);
        revokeLocalPreview();
      }
    }
  }, [onUploadFile, revokeLocalPreview]);

  const openAdjustForFile = useCallback((file: File) => {
    setErrorMessage(null);
    const validationError = validateCvPhotoFile(file);
    if (validationError) { setErrorMessage(validationError); return; }
    pendingOriginalFileRef.current = file;
    setAdjustSource({ kind: 'file', file });
  }, []);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) openAdjustForFile(file);
  };

  const handleAdjustCancel = () => { pendingOriginalFileRef.current = null; setAdjustSource(null); };

  const handleAdjustApply = (bakedFile: File) => {
    setAdjustSource(null);
    if (pendingOriginalFileRef.current) {
      lastOriginalFileRef.current = pendingOriginalFileRef.current;
      pendingOriginalFileRef.current = null;
    }
    void startUpload(bakedFile);
  };

  const handleOpenAdjust = () => {
    if (isBusy || !hasPhoto) return;
    setErrorMessage(null);
    pendingOriginalFileRef.current = null;
    setAdjustSource(
      lastOriginalFileRef.current
        ? { kind: 'file', file: lastOriginalFileRef.current }
        : { kind: 'url', url: resolvedPhotoUrl },
    );
  };

  const handleRemove = async () => {
    if (isBusy) return;
    setErrorMessage(null);
    try {
      await onRemove();
      setImgLoadFailed(false);
      lastOriginalFileRef.current = null;
      pendingOriginalFileRef.current = null;
    } catch (error: unknown) {
      setErrorMessage(toSafeErrorMessage(error, 'Could not remove your photo. Please try again.'));
    }
  };

  const isDropBlocked = isBusy || adjustSource !== null;
  const dragHandlers = {
    onDragEnter: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (isDropBlocked) return;
      dragDepthRef.current += 1;
      setIsDragActive(true);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!isDropBlocked) event.dataTransfer.dropEffect = 'copy';
    },
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDragActive(false);
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragDepthRef.current = 0;
      setIsDragActive(false);
      const droppedFile = !isDropBlocked ? event.dataTransfer.files?.[0] : undefined;
      if (droppedFile) openAdjustForFile(droppedFile);
    },
  };

  if (isAuthLoading) {
    return (
      <div aria-busy="true" aria-label="Loading photo settings" className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-studio-xs sm:p-5">
        <div className="h-16 w-16 shrink-0 animate-pulse rounded-2xl bg-surface-subtle sm:h-20 sm:w-20" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-24 animate-pulse rounded bg-surface-subtle" />
          <div className="h-3 w-48 animate-pulse rounded bg-surface-subtle" />
          <div className="h-8 w-28 animate-pulse rounded-xl bg-surface-subtle" />
        </div>
      </div>
    );
  }

  const previewSrc = isUploading ? localPreviewUrl : !imgLoadFailed ? resolvedPhotoUrl : '';
  const imageAlt = fullName?.trim() ? `${fullName.trim()} profile photo` : 'Profile photo';
  const helperCopy = isDragActive
    ? 'Drop your image here to adjust and upload.'
    : imgLoadFailed && hasPhoto
      ? 'Preview unavailable. Replace or remove this photo.'
      : 'JPEG, PNG, or WebP up to 2 MB. Drop here or browse.';
  const signInLinkClasses =
    'font-medium text-ink-secondary underline underline-offset-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent focus-visible:rounded-sm';

  return (
    <div className="space-y-2">
      <div
        {...dragHandlers}
        data-drag-active={isDragActive ? 'true' : undefined}
        className={cn(
          'flex flex-col gap-4 rounded-2xl border p-4 shadow-studio-xs transition-colors duration-150 sm:flex-row sm:items-center sm:p-5',
          isDragActive ? 'border-accent bg-accent-soft/50 ring-2 ring-accent/20' : 'border-border bg-surface',
        )}
      >
        <input id={inputId} ref={fileInputRef} type="file" tabIndex={-1} accept="image/jpeg,image/png,image/webp" aria-label="Choose profile photo" disabled={isBusy} onChange={handleFileChange} className="sr-only" />
        <div className={cn('relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl sm:h-20 sm:w-20', previewSrc ? 'border border-border bg-canvas' : 'border border-dashed border-border-strong bg-accent-soft/50')}>
          {previewSrc ? (
            <img src={previewSrc} alt={imageAlt} onError={() => { if (!isUploading) setImgLoadFailed(true); }} className={cn('h-full w-full object-cover', isUploading && 'opacity-65')} />
          ) : initials ? (
            <span aria-hidden="true" className="font-display text-base font-bold tracking-tight text-accent">{initials}</span>
          ) : (
            <User className="h-5 w-5 text-accent/80" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-ink">Profile photo</p>
            <p className="text-xs text-ink-secondary">{helperCopy}</p>
          </div>
          {isUploading ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-secondary">Uploading photo</span>
                <span className="font-medium tabular-nums text-ink">{progress}%</span>
              </div>
              <div role="progressbar" aria-label="Photo upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out" style={{ width: `${progress}%` }} />
              </div>
              <Button size="sm" variant="ghost" onClick={abortActiveUpload} leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />} className="rounded-xl">Cancel</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <Button size="sm" variant="secondary" disabled={isRemoving} onClick={() => fileInputRef.current?.click()} leftIcon={<Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />} className="rounded-xl">
                {hasPhoto ? 'Replace' : 'Upload photo'}
              </Button>
              {hasPhoto && (
                <>
                  <Button size="sm" variant="secondary" disabled={isRemoving} onClick={handleOpenAdjust} leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />} className="rounded-xl">
                    Adjust
                  </Button>
                  <Button size="sm" variant="ghost" loading={isRemoving} onClick={() => void handleRemove()} leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} className="rounded-xl text-ink-secondary hover:!bg-danger-soft hover:!text-danger">
                    Remove
                  </Button>
                </>
              )}
            </div>
          )}
          {resolvedStorageMode === 'local' && (
            <p className="text-[11px] leading-relaxed text-ink-muted">
              {!isAuthenticated ? (
                <>
                  Saved in this browser.{' '}
                  {inRouter ? <Link to={resolvedSignInPath} className={signInLinkClasses}>Sign in</Link> : <a href={resolvedSignInPath} className={signInLinkClasses}>Sign in</a>}{' '}
                  to save to your account.
                </>
              ) : (
                'Saved in this browser until you import this draft.'
              )}
            </p>
          )}
        </div>
      </div>
      {errorMessage && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
      <CvPhotoAdjustModal open={adjustSource !== null} source={adjustSource} onCancel={handleAdjustCancel} onApply={handleAdjustApply} />
    </div>
  );
}
