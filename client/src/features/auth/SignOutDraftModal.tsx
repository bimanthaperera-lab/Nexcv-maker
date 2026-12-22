import {
  AlertCircle,
  CloudUpload,
  FileText,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { JSX } from 'react';
import { Button, Modal } from '../../components/ui';
import { cn } from '../../lib/cn';
import type { StudioCvDraft } from '../builder/store/types';
import type {
  GuestDraftImportError,
  GuestDraftImportProgress,
} from '../dashboard/importLocalGuestDrafts';
import type {
  SignOutGuardAction,
  SignOutGuardPhase,
} from './useSignOutWithDraftGuard';

const MAX_VISIBLE_DRAFT_CHIPS = 3;

export interface SignOutDraftModalProps {
  open: boolean;
  drafts: StudioCvDraft[];
  phase: SignOutGuardPhase;
  activeAction: SignOutGuardAction;
  progress: GuestDraftImportProgress | null;
  error: GuestDraftImportError | null;
  onSaveAndSignOut: () => void;
  onDiscardAndSignOut: () => void;
  onCancel: () => void;
}

function getSaveActionLabel(
  phase: SignOutGuardPhase,
  activeAction: SignOutGuardAction,
  progress: GuestDraftImportProgress | null,
  hasError: boolean,
): string {
  if (phase === 'saving') {
    return progress
      ? `Saving ${progress.current} of ${progress.total}...`
      : 'Saving...';
  }
  if (phase === 'signing-out' && activeAction === 'save') {
    return 'Signing out...';
  }
  return hasError ? 'Retry save & sign out' : 'Save to account & sign out';
}

function formatErrorMessage(error: GuestDraftImportError): string {
  const base = error.message.trim() || 'Unable to save browser draft.';
  const withPunctuation = /[.!?]$/.test(base) ? base : `${base}.`;
  return /still signed in/i.test(withPunctuation)
    ? withPunctuation
    : `${withPunctuation} You are still signed in.`;
}

function getLiveStatusMessage(
  phase: SignOutGuardPhase,
  progress: GuestDraftImportProgress | null,
): string {
  if (phase === 'saving') {
    return progress
      ? `Saving draft ${progress.current} of ${progress.total}`
      : 'Saving browser drafts';
  }
  if (phase === 'signing-out') {
    return 'Signing out';
  }
  return '';
}

export function SignOutDraftModal({
  open,
  drafts,
  phase,
  activeAction,
  progress,
  error,
  onSaveAndSignOut,
  onDiscardAndSignOut,
  onCancel,
}: SignOutDraftModalProps): JSX.Element {
  const isBusy = phase !== 'idle';
  const hasError = error !== null;
  const isSingle = drafts.length === 1;
  const visibleDrafts = drafts.slice(0, MAX_VISIBLE_DRAFT_CHIPS);
  const extraCount = Math.max(0, drafts.length - visibleDrafts.length);

  const title = isSingle
    ? 'Save browser draft before signing out?'
    : 'Save browser drafts before signing out?';
  const description = isSingle
    ? '1 draft is stored only in this browser. Choose what should happen to it before you sign out.'
    : `${drafts.length} drafts are stored only in this browser. Choose what should happen to them before you sign out.`;

  const isSaveLoading = activeAction === 'save' && isBusy;
  const isDiscardLoading = activeAction === 'discard' && isBusy;

  const saveLabel = getSaveActionLabel(phase, activeAction, progress, hasError);
  const discardLabel =
    activeAction === 'discard' && phase === 'signing-out'
      ? 'Discarding & signing out...'
      : 'Discard & sign out';
  const liveStatus = getLiveStatusMessage(phase, progress);

  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      dismissible={!isBusy}
      title={title}
      description={description}
      footer={
        <Button variant="ghost" size="sm" disabled={isBusy} onClick={onCancel}>
          Cancel
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-canvas px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">
              {isSingle
                ? 'Unsaved draft in this browser'
                : 'Unsaved drafts in this browser'}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium leading-4 tracking-[-0.01em] tabular-nums',
                hasError
                  ? 'border-danger/25 bg-danger-soft text-red-700'
                  : 'border-border bg-surface text-ink',
              )}
            >
              {drafts.length}
            </span>
          </div>

          {visibleDrafts.length > 0 && (
            <ul
              aria-label="Unsaved browser drafts"
              className="mt-2.5 flex flex-wrap items-center gap-1.5"
            >
              {visibleDrafts.map((draft) => {
                const draftTitle = draft.title.trim() || 'Untitled Resume';
                return (
                  <li key={draft.id} className="min-w-0 max-w-full">
                    <span
                      title={draftTitle}
                      className="inline-flex max-w-full sm:max-w-[210px] items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-ink"
                    >
                      <FileText
                        className="h-3 w-3 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span className="truncate">{draftTitle}</span>
                    </span>
                  </li>
                );
              })}
              {extraCount > 0 && (
                <li>
                  <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium leading-4 tracking-[-0.01em] tabular-nums text-ink">
                    +{extraCount} more
                  </span>
                </li>
              )}
            </ul>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-red-700"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{formatErrorMessage(error)}</span>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            className={cn(
              'w-full justify-center',
              phase === 'saving' && progress && 'tabular-nums',
            )}
            leftIcon={<CloudUpload className="h-4 w-4" aria-hidden="true" />}
            loading={isSaveLoading}
            disabled={isBusy}
            onClick={onSaveAndSignOut}
          >
            {saveLabel}
          </Button>

          <div className="my-1 border-t border-border" aria-hidden="true" />

          <button
            type="button"
            disabled={isBusy}
            aria-busy={isDiscardLoading || undefined}
            onClick={onDiscardAndSignOut}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-danger/25 bg-danger-soft/70 px-3.5 text-sm font-medium tracking-[-0.01em] text-red-700 transition-colors duration-150 select-none cursor-pointer hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDiscardLoading ? (
              <Loader2
                className="h-3.5 w-3.5 shrink-0 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{discardLabel}</span>
          </button>
        </div>

        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {liveStatus}
        </div>
      </div>
    </Modal>
  );
}
