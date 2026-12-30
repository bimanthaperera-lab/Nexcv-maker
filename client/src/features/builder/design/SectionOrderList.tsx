import type { CvSectionKey } from '@nexcv/shared';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Lock } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../../lib/cn';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { SECTION_META_MAP } from '../store/sectionMeta';

export function SectionOrderList() {
  const design = useCvBuilderStore((state) => state.getActiveDraft().design);
  const reorderSections = useCvBuilderStore((state) => state.reorderSections);
  const toggleSectionVisibility = useCvBuilderStore((state) => state.toggleSectionVisibility);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const hiddenSet = new Set<CvSectionKey>(design.hiddenSections);

  const handleDrop = (targetIndex: number) => {
    if (dragIndex !== null && dragIndex !== targetIndex && targetIndex > 0) {
      reorderSections(dragIndex, targetIndex);
    }
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-0.5">
        <h3 className="text-xs font-semibold text-ink">Section order &amp; visibility</h3>
        <p className="text-[11px] leading-relaxed text-ink-muted">
          Drag rows or use arrows to reorder. Toggle visibility for optional sections.
        </p>
      </div>

      <ul className="space-y-1.5">
        {design.sectionOrder.map((key, index) => {
          const meta = SECTION_META_MAP[key];
          const isPinned = !meta.reorderable;
          const isHidden = hiddenSet.has(key);
          const isDropTarget = overIndex === index && dragIndex !== index && !isPinned;

          return (
            <li
              key={key}
              draggable={!isPinned}
              onDragStart={() => !isPinned && setDragIndex(index)}
              onDragOver={(event) => {
                if (isPinned) return;
                event.preventDefault();
                setOverIndex(index);
              }}
              onDragLeave={() => setOverIndex(null)}
              onDrop={(event) => {
                event.preventDefault();
                handleDrop(index);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={cn(
                'flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2 text-xs transition-colors',
                isDropTarget && 'border-accent bg-accent-soft/70',
                isHidden && 'opacity-55',
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                {isPinned ? (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                ) : (
                  <GripVertical
                    className="h-3.5 w-3.5 shrink-0 cursor-grab text-ink-muted"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate font-medium text-ink">{meta.label}</span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {!isPinned && (
                  <>
                    <button
                      type="button"
                      aria-label={`Move ${meta.label} up`}
                      disabled={index <= 1}
                      onClick={() => reorderSections(index, index - 1)}
                      className="cursor-pointer rounded-lg p-1 text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${meta.label} down`}
                      disabled={index >= design.sectionOrder.length - 1}
                      onClick={() => reorderSections(index, index + 1)}
                      className="cursor-pointer rounded-lg p-1 text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={isHidden ? `Show ${meta.label}` : `Hide ${meta.label}`}
                      onClick={() => toggleSectionVisibility(key)}
                      className="cursor-pointer rounded-lg p-1 text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {isHidden ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </>
                )}
                {isPinned && (
                  <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                    Pinned
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
