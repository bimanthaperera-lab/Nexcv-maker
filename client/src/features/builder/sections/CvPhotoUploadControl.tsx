import { AlertCircle, Lock, Trash2, Upload, User, X } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Button, buttonClasses } from '../../../components/ui';
import { ApiClientError } from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';
import { BUILDER_RETURN_TO, buildAuthPath } from '../../auth/authRedirect';
import { resolveCvPhotoDisplayUrl, validateCvPhotoFile } from '../api/uploadApi';

export interface CvPhotoUploadControlProps {
  photoUrl: string;
  fullName?: string;
  isAuthenticated: boolean;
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
  photoUrl, fullName, isAuthenticated, isAuthLoading = false,
  isRemoving = false, onUploadFile, onRemove, signInPath,
}: CvPhotoUploadControlProps) {
  const inRouter = useInRouterContext();
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const localPreviewUrlRef = useRef<string | null>(null);
  const dragDepthRef = useRef(0);

  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);

  const resolvedPhotoUrl = resolveCvPhotoDisplayUrl(photoUrl);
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

  useEffect(() => { setImgLoadFailed(false); }, [resolvedPhotoUrl]);
  useEffect(() => {
    if (isAuthenticated) return;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsUploading(false);
    setProgress(0);
    setErrorMessage(null);
    revokeLocalPreview();
  }, [isAuthenticated, revokeLocalPreview]);
  useEffect(() => () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    revokeLocalPreview();
  }, [revokeLocalPreview]);

  const startUpload = useCallback(async (file: File) => {
    setErrorMessage(null);
    const validationError = validateCvPhotoFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) void startUpload(file);
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsUploading(false);
    setProgress(0);
    setErrorMessage(null);
    revokeLocalPreview();
  };

  const handleRemove = async () => {
    if (isBusy) return;
    setErrorMessage(null);
    try {
      await onRemove();
      setImgLoadFailed(false);
    } catch (error: unknown) {
      setErrorMessage(toSafeErrorMessage(error, 'Could not remove your photo. Please try again.'));
    }
  };

  const dragHandlers = {
    onDragEnter: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (isBusy) return;
      dragDepthRef.current += 1;
      setIsDragActive(true);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (!isBusy) event.dataTransfer.dropEffect = 'copy';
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
      const droppedFile = !isBusy ? event.dataTransfer.files?.[0] : undefined;
      if (droppedFile) void startUpload(droppedFile);
    },
  };

  if (isAuthLoading) {
    return (
      <div aria-busy="true" aria-label="Loading photo settings" className="flex items-center gap-3.5 rounded-xl border border-border bg-surface p-3.5">
        <div className="h-16 w-16 shrink-0 animate-pulse rounded-lg bg-surface-subtle" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-24 animate-pulse rounded bg-surface-subtle" />
          <div className="h-3 w-48 animate-pulse rounded bg-surface-subtle" />
          <div className="h-7 w-28 animate-pulse rounded-md bg-surface-subtle" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const signInClassName = buttonClasses({ variant: 'secondary', size: 'sm' });
    return (
      <div className="flex items-center gap-3.5 rounded-xl border border-border bg-canvas/70 p-3.5">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface text-ink-muted">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-ink">Profile photo</p>
            <p className="text-xs text-ink-secondary">Sign in to add a headshot photo to your resume.</p>
          </div>
          {inRouter ? (
            <Link to={resolvedSignInPath} className={signInClassName}>Sign in</Link>
          ) : (
            <a href={resolvedSignInPath} className={signInClassName}>Sign in</a>
          )}
        </div>
      </div>
    );
  }

  const previewSrc = isUploading ? localPreviewUrl : !imgLoadFailed ? resolvedPhotoUrl : '';
  const imageAlt = fullName?.trim() ? `${fullName.trim()} profile photo` : 'Profile photo';
  const helperCopy = isDragActive
    ? 'Drop your image here to upload.'
    : imgLoadFailed && hasPhoto
      ? 'Preview unavailable. Replace or remove this photo.'
      : 'JPEG, PNG, or WebP up to 2 MB. Drop here or browse.';

  return (
    <div className="space-y-2">
      <div
        {...dragHandlers}
        data-drag-active={isDragActive ? 'true' : undefined}
        className={cn(
          'flex items-center gap-3.5 rounded-xl border p-3.5 transition-colors duration-150',
          isDragActive ? 'border-accent bg-accent-soft/50 ring-2 ring-accent/20' : 'border-border bg-surface',
        )}
      >
        <input id={inputId} ref={fileInputRef} type="file" tabIndex={-1} accept="image/jpeg,image/png,image/webp" aria-label="Choose profile photo" disabled={isBusy} onChange={handleFileChange} className="sr-only" />
        <div className={cn('relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-canvas', previewSrc ? 'border border-border' : 'border border-dashed border-border-strong')}>
          {previewSrc ? (
            <img src={previewSrc} alt={imageAlt} onError={() => { if (!isUploading) setImgLoadFailed(true); }} className={cn('h-full w-full object-cover', isUploading && 'opacity-65')} />
          ) : initials ? (
            <span aria-hidden="true" className="text-sm font-semibold tracking-tight text-ink-secondary">{initials}</span>
          ) : (
            <User className="h-5 w-5 text-ink-muted" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-ink">Profile photo</p>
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
              <Button size="sm" variant="ghost" onClick={handleCancelUpload} leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}>Cancel</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" disabled={isRemoving} onClick={() => fileInputRef.current?.click()} leftIcon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}>
                {hasPhoto ? 'Replace' : 'Upload photo'}
              </Button>
              {hasPhoto && (
                <Button size="sm" variant="ghost" loading={isRemoving} onClick={() => void handleRemove()} leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} className="text-ink-secondary hover:bg-danger-soft hover:text-danger">
                  Remove
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      {errorMessage && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2 text-xs text-danger">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
