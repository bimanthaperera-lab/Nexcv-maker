import { AlertCircle, ArrowLeft, Check, Cloud, Download, Eye, Loader2, PenLine } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { NexCvLogo } from '../../../components/brand/NexCvLogo';
import { Badge, Button, buttonClasses, Modal } from '../../../components/ui';
import { buildAuthPath, BUILDER_RETURN_TO } from '../../auth/authRedirect';
import { useAuth } from '../../auth/useAuth';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { BuilderAccountMenu } from './BuilderAccountMenu';

export interface BuilderToolbarProps {
  mobilePane: 'editor' | 'preview';
  onMobilePaneChange: (pane: 'editor' | 'preview') => void;
  onRetrySync?: () => void;
}

export function BuilderToolbar({
  mobilePane,
  onMobilePaneChange,
  onRetrySync,
}: BuilderToolbarProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const updateTitle = useCvBuilderStore((state) => state.updateTitle);
  const lastSavedAt = useCvBuilderStore((state) => state.lastSavedAt);
  const syncStatus = useCvBuilderStore((state) => state.syncStatus);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setExportModalOpen(false);
    }
  }, [isAuthenticated]);

  const syncBadge =
    syncStatus === 'saving'
      ? {
          variant: 'neutral' as const,
          icon: <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />,
          label: 'Saving...',
        }
      : syncStatus === 'saved' && draft.isServerBacked
        ? {
            variant: 'success' as const,
            icon: <Cloud className="h-3 w-3" aria-hidden="true" />,
            label: 'Synced to MongoDB',
          }
        : syncStatus === 'error'
          ? {
              variant: 'warning' as const,
              icon: <AlertCircle className="h-3 w-3" aria-hidden="true" />,
              label: 'Sync retry needed',
            }
          : {
              variant: 'success' as const,
              icon: <Check className="h-3 w-3" aria-hidden="true" />,
              label: lastSavedAt ? 'Saved locally' : 'Draft ready',
            };

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-border bg-surface px-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <Link
            to={isAuthenticated ? '/dashboard' : '/'}
            aria-label={isAuthenticated ? 'Back to dashboard' : 'Back to home'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>

          <NexCvLogo size="sm" markOnly className="hidden sm:inline-flex shrink-0" />

          <input
            aria-label="Resume title"
            value={draft.title}
            onChange={(e) => updateTitle(e.target.value)}
            onBlur={() => {
              if (draft.title.trim().length === 0) {
                updateTitle('Untitled Resume');
              }
            }}
            placeholder="Untitled Resume"
            maxLength={160}
            className="min-w-0 flex-1 max-w-xs truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-ink hover:border-border focus:border-accent focus:bg-surface focus:outline-none"
          />

          {syncStatus === 'error' && onRetrySync ? (
            <button
              type="button"
              onClick={onRetrySync}
              aria-label="Retry syncing resume changes"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-warning/30 bg-warning-soft px-2.5 py-0.5 text-xs font-medium leading-4 text-warning transition-colors hover:border-warning/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Retry sync</span>
            </button>
          ) : (
            <Badge variant={syncBadge.variant} className="hidden sm:inline-flex gap-1">
              {syncBadge.icon}
              <span>{syncBadge.label}</span>
            </Badge>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="flex items-center rounded-md border border-border bg-surface-subtle p-0.5 lg:hidden">
            <button
              type="button"
              aria-pressed={mobilePane === 'editor'}
              onClick={() => onMobilePaneChange('editor')}
              className={`inline-flex cursor-pointer items-center gap-0 sm:gap-1.5 rounded px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                mobilePane === 'editor'
                  ? 'bg-surface text-accent shadow-studio-xs'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Edit</span>
            </button>
            <button
              type="button"
              aria-pressed={mobilePane === 'preview'}
              onClick={() => onMobilePaneChange('preview')}
              className={`inline-flex cursor-pointer items-center gap-0 sm:gap-1.5 rounded px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                mobilePane === 'preview'
                  ? 'bg-surface text-accent shadow-studio-xs'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Preview</span>
            </button>
          </div>

          {isLoading ? (
            <Button
              size="sm"
              variant="primary"
              disabled
              className="whitespace-nowrap max-sm:gap-0 max-sm:px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span className="sr-only sm:not-sr-only">Download PDF</span>
            </Button>
          ) : isAuthenticated ? (
            <Button
              size="sm"
              variant="primary"
              className="whitespace-nowrap max-sm:gap-0 max-sm:px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setExportModalOpen(true)}
            >
              <span className="sr-only sm:not-sr-only">Download PDF</span>
            </Button>
          ) : (
            <Link
              to={buildAuthPath('/login', BUILDER_RETURN_TO)}
              className={buttonClasses({
                variant: 'primary',
                size: 'sm',
                className:
                  'whitespace-nowrap max-sm:gap-0 max-sm:px-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              })}
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Sign in to download</span>
            </Link>
          )}

          {(isLoading || isAuthenticated) && (
            <span aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />
          )}

          <BuilderAccountMenu />
        </div>
      </header>

      {isAuthenticated && (
        <Modal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          title="Puppeteer PDF export"
          description="Server-side A4 PDF generation via Puppeteer connects in Phase 3 alongside dynamic MongoDB templates."
          footer={
            <Button size="sm" variant="primary" onClick={() => setExportModalOpen(false)}>
              Got it
            </Button>
          }
        >
          <div className="rounded-lg border border-border bg-canvas p-3.5 text-xs leading-relaxed text-ink-secondary space-y-2">
            <p>
              Your resume content and design settings are saved automatically in your browser while
              working in Phase 1.
            </p>
            <p>
              In Phase 2–3, this button streams an ATS-friendly A4 PDF rendered by Puppeteer from the
              exact same <code className="font-mono text-ink">@nexcv/shared</code> template engine.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
