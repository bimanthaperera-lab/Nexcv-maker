import { AlertCircle, CloudUpload, FileText } from 'lucide-react';
import { type JSX, useId } from 'react';
import { Badge, Button } from '../../components/ui';
import { cn } from '../../lib/cn';
import type { StudioCvDraft } from '../builder/store/types';
import type {
  GuestDraftImportError,
  GuestDraftImportProgress,
} from './useGuestDraftImport';

const MAX_VISIBLE_DRAFT_CHIPS = 3;

export interface GuestDraftImportBannerProps {
  drafts: StudioCvDraft[];
  isImporting: boolean;
  progress: GuestDraftImportProgress | null;
  error: GuestDraftImportError | null;
  onImport: () => void;
  onDiscard: () => void;
}

function getPrimaryActionLabel(
  isImporting: boolean,
  progress: GuestDraftImportProgress | null,
  hasError: boolean,
): string {
  if (isImporting) {
    return progress && progress.total > 1
      ? `Saving ${progress.current} of ${progress.total}...`
      : 'Saving...';
  }
  return hasError ? 'Retry save' : 'Save to my account';
}

function getErrorCopy(error: GuestDraftImportError): string {
  if (error.importedCount > 0) {
    const importedNoun = error.importedCount === 1 ? 'draft' : 'drafts';
    return `Saved ${error.importedCount} ${importedNoun}. ${error.failedCount} could not be saved: ${error.message}`;
  }
  return `Could not save browser drafts: ${error.message} Your local drafts were kept.`;
}

export function GuestDraftImportBanner({
  drafts,
  isImporting,
  progress,
  error,
  onImport,
  onDiscard,
}: GuestDraftImportBannerProps): JSX.Element | null {
  const headingId = useId();

  if (drafts.length === 0) {
    return null;
  }

  const hasError = error !== null;
  const isSingle = drafts.length === 1;
  const visibleDrafts = drafts.slice(0, MAX_VISIBLE_DRAFT_CHIPS);
  const overflowCount = Math.max(0, drafts.length - visibleDrafts.length);
  const primaryLabel = getPrimaryActionLabel(isImporting, progress, hasError);

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'mt-4 rounded-lg border border-border border-l-2 bg-surface p-4 shadow-studio-xs',
        hasError ? 'border-l-danger' : 'border-l-accent',
      )}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div
            className={cn(
              'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
              hasError
                ? 'border-danger/20 bg-danger-soft text-danger'
                : 'border-accent/20 bg-accent-soft text-accent',
            )}
          >
            {hasError ? (
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CloudUpload className="h-4 w-4" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={headingId}
                className="text-sm font-semibold tracking-[-0.01em] text-ink"
              >
                {isSingle ? 'Unsaved browser draft' : 'Unsaved browser drafts'}
              </h2>
              <Badge
                variant={hasError ? 'danger' : 'accent'}
                mono
                className="tabular-nums"
              >
                {drafts.length}
              </Badge>
            </div>

            <p className="max-w-2xl text-xs leading-relaxed text-ink-secondary">
              {isSingle
                ? '1 draft is stored in this browser. Save it to your account to sync across devices, or discard it.'
                : `${drafts.length} drafts are stored in this browser. Save them to your account to sync across devices, or discard them.`}
            </p>

            <ul
              aria-label="Local browser drafts"
              className="flex flex-wrap items-center gap-1.5 pt-0.5"
            >
              {visibleDrafts.map((draft) => {
                const title = draft.title.trim() || 'Untitled Resume';
                return (
                  <li key={draft.id} className="min-w-0 max-w-full">
                    <span
                      title={title}
                      className="inline-flex max-w-[220px] items-center gap-1.5 rounded-md border border-border bg-canvas px-2 py-1 text-xs font-medium text-ink"
                    >
                      <FileText
                        className="h-3 w-3 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span className="truncate">{title}</span>
                    </span>
                  </li>
                );
              })}
              {overflowCount > 0 && (
                <li>
                  <Badge variant="neutral" mono className="tabular-nums">
                    +{overflowCount} more
                  </Badge>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 md:pt-0.5">
          <Button
            size="sm"
            variant="ghost"
            disabled={isImporting}
            onClick={onDiscard}
          >
            Discard
          </Button>
          <Button
            size="sm"
            variant="primary"
            loading={isImporting}
            disabled={isImporting}
            leftIcon={<CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onImport}
            className={cn(isImporting && 'font-mono tabular-nums')}
          >
            {primaryLabel}
          </Button>
        </div>
      </div>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {isImporting
          ? progress && progress.total > 1
            ? `Saving draft ${progress.current} of ${progress.total}.`
            : 'Saving browser draft.'
          : ''}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{getErrorCopy(error)}</span>
        </div>
      )}
    </section>
  );
}
