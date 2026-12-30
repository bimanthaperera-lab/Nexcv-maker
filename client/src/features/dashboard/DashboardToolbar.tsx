import { Cloud, LayoutGrid, List, LogIn, Plus, Search, Settings, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Input } from '../../components/ui';
import { cn } from '../../lib/cn';

export type DashboardSort = 'updated' | 'completeness' | 'title';
export type DashboardViewMode = 'grid' | 'list';

const DASHBOARD_VIEW_STORAGE_KEY = 'nexcv:dashboard-view';

export function readDashboardViewMode(): DashboardViewMode {
  try {
    const raw = window.localStorage.getItem(DASHBOARD_VIEW_STORAGE_KEY);
    return raw === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function writeDashboardViewMode(mode: DashboardViewMode): void {
  try {
    window.localStorage.setItem(DASHBOARD_VIEW_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors in private browsing or restricted contexts.
  }
}

export function getDashboardLayoutClassName(
  viewMode: DashboardViewMode,
  isPaginated: boolean,
): string {
  if (viewMode === 'list') {
    return isPaginated ? 'flex min-h-[532px] flex-col gap-2' : 'flex flex-col gap-2';
  }
  return isPaginated
    ? 'grid content-start gap-6 sm:min-h-[1506px] sm:grid-cols-2 lg:min-h-[894px] lg:grid-cols-3'
    : 'grid content-start gap-6 sm:grid-cols-2 lg:grid-cols-3';
}

export interface DashboardHeaderProps {
  draftsCount: number;
  isAuthenticated: boolean;
  userName: string | null;
  isSyncError: boolean;
  onOpenSettings: () => void;
  onOpenCreate: () => void;
}

export function DashboardHeader({
  draftsCount,
  isAuthenticated,
  userName,
  isSyncError,
  onOpenSettings,
  onOpenCreate,
}: DashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-ink sm:text-[28px] sm:leading-tight">
            My resumes
          </h1>
          <Badge variant="neutral" mono className="tabular-nums">
            {draftsCount}
          </Badge>
          {isAuthenticated && (
            <Badge variant={isSyncError ? 'warning' : 'success'} className="gap-1.5">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSyncError ? 'Sync unavailable' : 'All changes saved'}</span>
            </Badge>
          )}
        </div>
        <p className="text-sm text-ink-secondary">
          {isAuthenticated && userName
            ? `Signed in as ${userName}. Your resumes sync automatically across devices.`
            : 'Working in local draft mode. Sign in to sync resumes across devices.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {isAuthenticated && (
          <Button
            variant="secondary"
            leftIcon={<Settings className="h-4 w-4 text-ink-secondary" aria-hidden="true" />}
            onClick={onOpenSettings}
            className="h-10 rounded-xl border-border-strong px-3.5 text-xs font-semibold"
          >
            Account settings
          </Button>
        )}
        <Button
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={onOpenCreate}
          className="h-10 rounded-xl px-4 text-xs font-semibold shadow-[0_6px_16px_-4px_rgba(15,20,41,0.28)]"
        >
          New resume
        </Button>
      </div>
    </div>
  );
}

export function DashboardGuestSyncBanner() {
  return (
    <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-studio-xs sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs leading-relaxed text-ink-secondary">
        Your drafts are currently stored in this browser only. Sign in or create a free account to
        sync resumes across devices.
      </p>
      <Link
        to="/login"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border-strong bg-canvas px-3.5 text-xs font-semibold text-ink transition-colors hover:border-primary hover:bg-surface"
      >
        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sign in to sync</span>
      </Link>
    </div>
  );
}

export interface DashboardToolbarProps {
  query: string;
  sortBy: DashboardSort;
  showingLabel: string;
  viewMode: DashboardViewMode;
  onQueryChange: (value: string) => void;
  onSortChange: (value: DashboardSort) => void;
  onViewModeChange: (mode: DashboardViewMode) => void;
}

const VIEW_BUTTON_BASE =
  'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export function DashboardToolbar({
  query,
  sortBy,
  showingLabel,
  viewMode,
  onQueryChange,
  onSortChange,
  onViewModeChange,
}: DashboardToolbarProps) {
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Input
        type="search"
        aria-label="Search resumes"
        placeholder="Search resumes by title, name, or headline..."
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        leftAddon={<Search className="h-4 w-4" />}
        containerClassName="w-full sm:max-w-sm"
        className="h-10 rounded-xl text-xs"
      />
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end sm:gap-3">
        <span className="font-mono text-xs tabular-nums text-ink-secondary">{showingLabel}</span>
        <div className="flex items-center gap-2">
          <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-xs text-ink-secondary shadow-studio-xs transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <select
              aria-label="Sort resumes"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as DashboardSort)}
              className="h-full cursor-pointer bg-transparent font-medium text-ink focus:outline-none"
            >
              <option value="updated">Last updated</option>
              <option value="completeness">Most complete</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
          <div
            role="group"
            aria-label="View layout"
            className="inline-flex h-10 items-center gap-0.5 rounded-xl border border-border bg-surface p-1 shadow-studio-xs"
          >
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              title="Grid view"
              onClick={() => onViewModeChange('grid')}
              className={cn(
                VIEW_BUTTON_BASE,
                viewMode === 'grid'
                  ? 'bg-primary text-white shadow-studio-xs'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              title="List view"
              onClick={() => onViewModeChange('list')}
              className={cn(
                VIEW_BUTTON_BASE,
                viewMode === 'list'
                  ? 'bg-primary text-white shadow-studio-xs'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
