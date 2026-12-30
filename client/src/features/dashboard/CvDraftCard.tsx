import { ArrowUpRight, Copy, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui';
import { getDraftCompletionPercent } from '../builder/store/sectionMeta';
import type { StudioCvDraft } from '../builder/store/types';
import { CvDraftThumbnail } from './CvDraftThumbnail';

export interface CvDraftCardProps {
  draft: StudioCvDraft;
  onDuplicate: (id: string) => void;
  onRename: (draft: StudioCvDraft) => void;
  onDelete: (draft: StudioCvDraft) => void;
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

export function CvDraftCard({ draft, onDuplicate, onRename, onDelete }: CvDraftCardProps) {
  const completion = getDraftCompletionPercent(draft.content);
  const subtitle =
    draft.content.personal.fullName ||
    draft.content.personal.headline ||
    'Empty draft · Ready to edit';
  const templateLabel = formatTemplateLabel(draft.templateSlug);
  const accentHex = getSafeAccentHex(draft.design.accentColor);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[18px] border border-border bg-surface shadow-[0_2px_8px_rgba(15,20,41,0.04)] transition-all duration-200 hover:border-border-strong hover:shadow-studio-md">
      <div className="studio-drafting-mat relative h-[196px] overflow-hidden border-b border-border">
        <span className="absolute right-3 top-3 z-10 inline-flex items-center rounded-full border border-border bg-surface/95 px-2.5 py-1 text-xs font-medium text-ink-secondary shadow-studio-xs backdrop-blur-xs">
          {templateLabel}
        </span>
        <CvDraftThumbnail draft={draft} accentHex={accentHex} />
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-5">
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-bold tracking-[-0.015em] text-ink">
            {draft.title}
          </h2>
          <p className="mt-0.5 truncate text-xs text-ink-secondary">{subtitle}</p>
        </div>

        <div className="mt-auto space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-secondary">Profile completeness</span>
            <span className="font-mono font-semibold tabular-nums text-ink">{completion}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${completion}%`, backgroundColor: accentHex }}
            />
          </div>
          <p className="text-xs text-ink-muted">{formatUpdatedLabel(draft.updatedAt)}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border bg-canvas/80 px-4 py-3">
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Rename ${draft.title}`}
            onClick={() => onRename(draft)}
            className="h-8 w-8 rounded-lg px-0 text-ink-secondary hover:bg-surface hover:text-ink"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Duplicate ${draft.title}`}
            onClick={() => onDuplicate(draft.id)}
            className="h-8 w-8 rounded-lg px-0 text-ink-secondary hover:bg-surface hover:text-ink"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Delete ${draft.title}`}
            onClick={() => onDelete(draft)}
            className="h-8 w-8 rounded-lg px-0 text-ink-secondary hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <Link
          to={`/builder/${draft.id}`}
          aria-label={`Open ${draft.title}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-primary hover:bg-primary hover:text-white"
        >
          <span>Open</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
