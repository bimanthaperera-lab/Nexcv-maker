import { FileText, MoreHorizontal } from 'lucide-react';
import { useCallback, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { getDraftCompletionPercent } from '../builder/store/sectionMeta';
import type { StudioCvDraft } from '../builder/store/types';
import { CvDraftContextMenu } from './CvDraftContextMenu';
import { CvDraftThumbnail } from './CvDraftThumbnail';
import type { DashboardViewMode } from './DashboardToolbar';

export interface CvDraftCardProps {
  draft: StudioCvDraft;
  viewMode?: DashboardViewMode;
  onDuplicate: (id: string) => void;
  onRename: (draft: StudioCvDraft) => void;
  onDelete: (draft: StudioCvDraft) => void;
}

interface ContextMenuState {
  x: number;
  y: number;
  openedBy: 'context' | 'button';
}

const TEMPLATE_LABELS: Record<string, string> = {
  'classic-minimal': 'Classic Minimal',
  'compact-ats': 'Compact ATS',
  'modern-two-column': 'Modern Two-Column',
  'technical-clean': 'Technical Clean',
  'executive-serif': 'Executive Serif',
};

const DEFAULT_ACCENT_HEX = '#7C2AE8';

export function formatTemplateLabel(slug: string | null): string {
  const normalized = slug?.trim().toLowerCase() ?? '';
  if (!normalized) return 'Standard layout';
  if (TEMPLATE_LABELS[normalized]) return TEMPLATE_LABELS[normalized];
  return normalized
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getSafeAccentHex(rawColor: string | undefined): string {
  const trimmed = rawColor?.trim() ?? '';
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return DEFAULT_ACCENT_HEX;
}

export function formatUpdatedLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently updated';
  return (
    'Updated ' +
    date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );
}

export function CvDraftCard({
  draft,
  viewMode = 'grid',
  onDuplicate,
  onRename,
  onDelete,
}: CvDraftCardProps) {
  const navigate = useNavigate();
  const cardLinkRef = useRef<HTMLAnchorElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const openerRef = useRef<'context' | 'button' | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);

  const completion = getDraftCompletionPercent(draft.content);
  const templateLabel = formatTemplateLabel(draft.templateSlug);
  const accentHex = getSafeAccentHex(draft.design.accentColor);
  const updatedLabel = formatUpdatedLabel(draft.updatedAt);

  const handleCloseMenu = useCallback((restoreFocus: boolean) => {
    const opener = openerRef.current;
    openerRef.current = null;
    setMenu(null);
    if (!restoreFocus) return;
    if (opener === 'button') {
      menuTriggerRef.current?.focus();
    } else {
      cardLinkRef.current?.focus();
    }
  }, []);

  const handleContextMenu = (event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault();
    openerRef.current = 'context';
    setMenu({ x: event.clientX, y: event.clientY, openedBy: 'context' });
  };

  const handleToggleButtonMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (menu !== null) {
      openerRef.current = null;
      setMenu(null);
      return;
    }
    const rect = menuTriggerRef.current?.getBoundingClientRect();
    openerRef.current = 'button';
    setMenu({
      x: rect ? rect.right : 0,
      y: rect ? rect.bottom + 6 : 0,
      openedBy: 'button',
    });
  };

  const moreActionsButton = (
    <button
      ref={menuTriggerRef}
      type="button"
      aria-label={`More actions for ${draft.title}`}
      aria-haspopup="menu"
      aria-expanded={menu !== null}
      onClick={handleToggleButtonMenu}
      className={cn(
        'relative z-10 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-all duration-150',
        'hover:bg-surface-subtle hover:text-ink',
        'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
        'opacity-100',
        menu !== null
          ? 'bg-surface-subtle text-ink opacity-100'
          : '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100',
      )}
    >
      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  const contextMenu = menu !== null && (
    <CvDraftContextMenu
      draft={draft}
      x={menu.x}
      y={menu.y}
      align={menu.openedBy === 'button' ? 'right' : 'left'}
      triggerRef={menuTriggerRef}
      onOpen={() => navigate(`/builder/${draft.id}`)}
      onRename={onRename}
      onDuplicate={onDuplicate}
      onDelete={onDelete}
      onClose={handleCloseMenu}
    />
  );

  if (viewMode === 'list') {
    return (
      <article
        onContextMenu={handleContextMenu}
        data-view-mode="list"
        className="group relative flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-2 shadow-[0_1px_4px_rgba(15,20,41,0.03)] transition-all duration-150 hover:border-border-strong hover:shadow-studio-sm has-[a:focus-visible]:border-accent"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas"
        >
          <FileText className="h-4 w-4" style={{ color: accentHex }} />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-semibold leading-snug tracking-[-0.01em] text-ink">
            <Link
              ref={cardLinkRef}
              to={`/builder/${draft.id}`}
              aria-label={`Open ${draft.title}`}
              className="block truncate rounded-sm text-inherit after:absolute after:inset-0 after:z-0 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
            >
              {draft.title}
            </Link>
          </h2>
          <p className="truncate text-[11px] text-ink-muted">{updatedLabel}</p>
        </div>

        <div className="hidden shrink-0 items-center gap-2.5 sm:flex">
          <span className="rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
            {templateLabel}
          </span>
          <span className="w-8 text-right font-mono text-[11px] font-semibold tabular-nums text-ink-secondary">
            {completion}%
          </span>
        </div>

        {moreActionsButton}
        {contextMenu}
      </article>
    );
  }

  return (
    <article
      onContextMenu={handleContextMenu}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[18px] border border-border bg-surface shadow-[0_2px_8px_rgba(15,20,41,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-studio-md has-[a:focus-visible]:border-accent has-[a:focus-visible]:shadow-studio-md"
    >
      <div className="studio-drafting-mat relative h-[216px] overflow-hidden border-b border-border">
        <span className="pointer-events-none absolute right-3 top-3 z-10 inline-flex items-center rounded-full border border-border bg-surface/95 px-2.5 py-1 text-xs font-medium text-ink-secondary shadow-studio-xs backdrop-blur-xs">
          {templateLabel}
        </span>
        <CvDraftThumbnail draft={draft} accentHex={accentHex} />
      </div>

      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[15px] font-bold leading-snug tracking-[-0.015em] text-ink">
            <Link
              ref={cardLinkRef}
              to={`/builder/${draft.id}`}
              aria-label={`Open ${draft.title}`}
              className="block truncate rounded-sm text-inherit after:absolute after:inset-0 after:z-0 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
            >
              {draft.title}
            </Link>
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
            <span className="truncate">{updatedLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-mono font-medium tabular-nums text-ink-secondary">
              {completion}%
            </span>
          </p>
        </div>

        {moreActionsButton}
      </div>

      {contextMenu}
    </article>
  );
}
