import {
  AlertCircle,
  ArrowLeft,
  Check,
  Cloud,
  Download,
  Eye,
  LayoutTemplate,
  Loader2,
  Palette,
  PenLine,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { NexCvLogo } from '../../../components/brand/NexCvLogo';
import { Badge, Button, Modal } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { buildAuthPath, BUILDER_RETURN_TO } from '../../auth/authRedirect';
import { useAuth } from '../../auth/useAuth';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import type { BuilderEditorTab } from '../store/types';
import { BuilderAccountMenu } from './BuilderAccountMenu';

const WORKSPACE_TABS: ReadonlyArray<{
  value: BuilderEditorTab;
  label: string;
  icon: ReactNode;
}> = [
  { value: 'content', label: 'Content', icon: <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> },
  {
    value: 'templates',
    label: 'Templates',
    icon: <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  { value: 'design', label: 'Design', icon: <Palette className="h-3.5 w-3.5" aria-hidden="true" /> },
];

const PRIMARY_CTA_CLASSES =
  'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary bg-primary px-3.5 text-xs font-semibold tracking-[-0.01em] text-white shadow-[0_6px_16px_-4px_rgba(15,20,41,0.28)] transition-colors duration-150 select-none hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap max-sm:gap-0 max-sm:px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export interface BuilderToolbarProps {
  mobilePane: 'editor' | 'preview';
  onMobilePaneChange: (pane: 'editor' | 'preview') => void;
  onRetrySync?: () => void;
  workspaceTabBaseId?: string;
}

export function BuilderToolbar({
  mobilePane,
  onMobilePaneChange,
  onRetrySync,
  workspaceTabBaseId,
}: BuilderToolbarProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const updateTitle = useCvBuilderStore((state) => state.updateTitle);
  const lastSavedAt = useCvBuilderStore((state) => state.lastSavedAt);
  const syncStatus = useCvBuilderStore((state) => state.syncStatus);
  const activeTab = useCvBuilderStore((state) => state.activeTab);
  const setActiveTab = useCvBuilderStore((state) => state.setActiveTab);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const fallbackTabBaseId = useId();
  const tabBaseId = workspaceTabBaseId ?? fallbackTabBaseId;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!isAuthenticated) {
      setExportModalOpen(false);
    }
  }, [isAuthenticated]);

  const handleWorkspaceTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    const lastIndex = WORKSPACE_TABS.length - 1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % WORKSPACE_TABS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + WORKSPACE_TABS.length) % WORKSPACE_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = lastIndex;

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = WORKSPACE_TABS[nextIndex];
    if (!nextTab) return;
    setActiveTab(nextTab.value);
    tabRefs.current[nextIndex]?.focus();
  };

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
            label: 'All changes saved',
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
      <header className="z-30 flex shrink-0 flex-wrap items-center justify-between border-b border-border bg-surface lg:h-[60px] lg:flex-nowrap lg:gap-3 lg:px-5">
        {/* Left: Back + Brand + Inline Title + Sync Status */}
        <div className="order-1 flex h-14 min-w-0 flex-1 items-center gap-2 pl-2.5 sm:gap-3 sm:pl-4 lg:h-auto lg:pl-0">
          <Link
            to={isAuthenticated ? '/dashboard' : '/'}
            aria-label={isAuthenticated ? 'Back to dashboard' : 'Back to home'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink-secondary shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>

          <NexCvLogo size="sm" markOnly className="hidden shrink-0 sm:inline-flex" />

          <div className="group relative flex min-w-0 max-w-[230px] flex-1 items-center">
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
              className="w-full truncate rounded-lg border border-transparent bg-transparent py-1.5 pl-2 pr-7 font-display text-sm font-bold tracking-[-0.015em] text-ink transition-colors hover:border-border hover:bg-canvas focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
            <PenLine
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-0"
              aria-hidden="true"
            />
          </div>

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
            <Badge
              variant={syncBadge.variant}
              className="hidden shrink-0 gap-1 sm:inline-flex lg:hidden xl:inline-flex"
            >
              {syncBadge.icon}
              <span>{syncBadge.label}</span>
            </Badge>
          )}
        </div>

        {/* Center (lg+) / Compact Mode Row (<lg): Single Semantic Workspace Mode Tablist */}
        <div className="order-3 w-full border-t border-border bg-canvas/70 px-3 py-1.5 lg:order-2 lg:w-auto lg:border-t-0 lg:bg-transparent lg:p-0">
          <div
            role="tablist"
            aria-label="Builder workspace mode"
            className="flex w-full items-center gap-0.5 rounded-xl border border-border bg-surface-subtle p-1 sm:inline-flex sm:w-auto"
          >
            {WORKSPACE_TABS.map((tab, index) => {
              const isSelected = activeTab === tab.value;
              const tabId = `${tabBaseId}-tab-${tab.value}`;
              const panelId = `${tabBaseId}-panel-${tab.value}`;

              return (
                <button
                  key={tab.value}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={tabId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={isSelected ? panelId : undefined}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.value)}
                  onKeyDown={(event) => handleWorkspaceTabKeyDown(event, index)}
                  className={cn(
                    'inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs transition-colors sm:flex-none sm:px-3.5',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    isSelected
                      ? 'bg-surface font-semibold text-accent shadow-studio-xs'
                      : 'font-medium text-ink-secondary hover:text-ink',
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Mobile Pane Switch + Primary CTA + Account Menu */}
        <div className="order-2 flex h-14 shrink-0 items-center justify-end gap-1.5 pr-2.5 sm:gap-2 sm:pr-4 lg:order-3 lg:h-auto lg:flex-1 lg:pr-0">
          <div className="flex items-center rounded-xl border border-border bg-surface-subtle p-0.5 lg:hidden">
            <button
              type="button"
              aria-pressed={mobilePane === 'editor'}
              onClick={() => onMobilePaneChange('editor')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-0 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:gap-1.5 sm:px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                mobilePane === 'editor'
                  ? 'bg-surface font-semibold text-accent shadow-studio-xs'
                  : 'text-slate-600 hover:text-ink',
              )}
            >
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Edit</span>
            </button>
            <button
              type="button"
              aria-pressed={mobilePane === 'preview'}
              onClick={() => onMobilePaneChange('preview')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-0 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:gap-1.5 sm:px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                mobilePane === 'preview'
                  ? 'bg-surface font-semibold text-accent shadow-studio-xs'
                  : 'text-slate-600 hover:text-ink',
              )}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Preview</span>
            </button>
          </div>

          {isLoading ? (
            <button type="button" disabled className={PRIMARY_CTA_CLASSES}>
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Download PDF</span>
            </button>
          ) : isAuthenticated ? (
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className={PRIMARY_CTA_CLASSES}
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Download PDF</span>
            </button>
          ) : (
            <Link
              to={buildAuthPath('/login', BUILDER_RETURN_TO)}
              className={PRIMARY_CTA_CLASSES}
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
          title="PDF export"
          description="Print-ready A4 PDF export is coming soon."
          footer={
            <Button
              size="sm"
              variant="primary"
              onClick={() => setExportModalOpen(false)}
            >
              Got it
            </Button>
          }
        >
          <div className="space-y-2 rounded-xl border border-border bg-canvas p-4 text-xs leading-relaxed text-ink-secondary">
            <p>
              Your resume content, layout, and styling are saved automatically as you edit so
              nothing is lost while you refine your draft.
            </p>
            <p>
              High-resolution, ATS-friendly A4 PDF downloads matching your live preview will be
              available right here shortly.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
