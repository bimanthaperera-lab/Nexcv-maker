import { ArrowUpRight, Copy, FileText, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, buttonClasses } from '../../components/ui';
import { getDraftCompletionPercent } from '../builder/store/sectionMeta';
import type { StudioCvDraft } from '../builder/store/types';

export interface CvDraftCardProps {
  draft: StudioCvDraft;
  onDuplicate: (id: string) => void;
  onRename: (draft: StudioCvDraft) => void;
  onDelete: (draft: StudioCvDraft) => void;
}

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently updated';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CvDraftCard({ draft, onDuplicate, onRename, onDelete }: CvDraftCardProps) {
  const completion = getDraftCompletionPercent(draft.content);
  const subtitle = draft.content.personal.fullName || draft.content.personal.headline || 'Empty draft';

  return (
    <Card padding="none" className="flex flex-col overflow-hidden transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-3 p-5 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas text-ink"
            style={{ borderTopColor: draft.design.accentColor, borderTopWidth: '2px' }}
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-ink">{draft.title}</h2>
            <p className="mt-0.5 truncate text-xs text-ink-secondary">{subtitle}</p>
          </div>
        </div>
        <Badge variant="neutral" mono>
          {draft.templateSlug ?? 'wireframe'}
        </Badge>
      </div>

      <div className="px-5 pb-4 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-ink-secondary">
          <span>Profile completeness</span>
          <span className="font-mono text-ink">{completion}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{ width: `${completion}%`, backgroundColor: draft.design.accentColor }}
          />
        </div>
        <p className="font-mono text-[11px] text-ink-muted">
          Updated {formatUpdatedAt(draft.updatedAt)}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border bg-canvas/50 px-4 py-2.5">
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Rename ${draft.title}`}
            onClick={() => onRename(draft)}
          >
            <Pencil className="h-3.5 w-3.5 text-ink-secondary" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Duplicate ${draft.title}`}
            onClick={() => onDuplicate(draft.id)}
          >
            <Copy className="h-3.5 w-3.5 text-ink-secondary" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Delete ${draft.title}`}
            onClick={() => onDelete(draft)}
          >
            <Trash2 className="h-3.5 w-3.5 text-ink-secondary" />
          </Button>
        </div>

        <Link
          to={`/builder/${draft.id}`}
          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
        >
          <span>Open</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
