import type { CvContent, CvSectionKey } from '@nexcv/shared';
import {
  AlignLeft,
  Award,
  Briefcase,
  EyeOff,
  FolderGit2,
  GraduationCap,
  Languages,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../../lib/cn';
import {
  getDraftCompletionPercent,
  getSectionCompletionCount,
  SECTION_META_LIST,
} from '../store/sectionMeta';

const CORE_SECTION_TOTAL = 5;

const SECTION_ICONS: Record<CvSectionKey, ReactNode> = {
  personal: <User className="h-4 w-4 shrink-0" aria-hidden="true" />,
  summary: <AlignLeft className="h-4 w-4 shrink-0" aria-hidden="true" />,
  experience: <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />,
  education: <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />,
  skills: <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />,
  projects: <FolderGit2 className="h-4 w-4 shrink-0" aria-hidden="true" />,
  certifications: <Award className="h-4 w-4 shrink-0" aria-hidden="true" />,
  languages: <Languages className="h-4 w-4 shrink-0" aria-hidden="true" />,
  references: <Users className="h-4 w-4 shrink-0" aria-hidden="true" />,
};

function getFilledCoreSectionCount(content: CvContent): number {
  const checkpoints = [
    content.personal.fullName.trim().length > 0 && content.personal.email.trim().length > 0,
    content.summary.trim().length > 0,
    content.experience.length > 0,
    content.education.length > 0,
    content.skills.length > 0,
  ];
  return checkpoints.filter(Boolean).length;
}

export interface BuilderSectionRailProps {
  content: CvContent;
  activeSection: CvSectionKey;
  hiddenSections: readonly CvSectionKey[];
  onSelectSection: (section: CvSectionKey) => void;
}

export function BuilderSectionRail({
  content,
  activeSection,
  hiddenSections,
  onSelectSection,
}: BuilderSectionRailProps) {
  const completionPercent = getDraftCompletionPercent(content);
  const filledCoreCount = getFilledCoreSectionCount(content);
  const hiddenSet = new Set(hiddenSections);

  return (
    <aside
      aria-label="Resume sections"
      className="flex w-14 shrink-0 flex-col border-r border-border bg-surface sm:w-[208px]"
    >
      <div className="hidden border-b border-border p-3.5 sm:block">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-ink">Resume strength</span>
          <span className="font-mono font-semibold tabular-nums text-accent">
            {completionPercent}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Resume strength"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completionPercent}
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle"
        >
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${completionPercent}%` }}
          />
        </div>

        <p className="mt-1.5 text-[11px] text-ink-muted">
          {filledCoreCount === CORE_SECTION_TOTAL
            ? 'All 5 core sections filled'
            : `${filledCoreCount} of ${CORE_SECTION_TOTAL} core sections filled`}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2 sm:p-2.5">
        {SECTION_META_LIST.map((meta) => {
          const isActive = activeSection === meta.key;
          const count = getSectionCompletionCount(content, meta.key);
          const isHidden = hiddenSet.has(meta.key);

          return (
            <button
              key={meta.key}
              type="button"
              onClick={() => onSelectSection(meta.key)}
              title={meta.label}
              aria-current={isActive ? 'step' : undefined}
              className={cn(
                'flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium transition-colors sm:justify-between',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                isActive
                  ? 'bg-accent-soft font-semibold text-accent ring-1 ring-accent/20'
                  : 'text-ink-secondary hover:bg-canvas hover:text-ink',
                isHidden && 'opacity-50',
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {SECTION_ICONS[meta.key]}
                <span className="sr-only sm:not-sr-only sm:truncate">{meta.shortLabel}</span>
              </span>

              <span aria-hidden="true" className="hidden items-center gap-1.5 sm:inline-flex">
                {isHidden && <EyeOff className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />}
                {count > 0 ? (
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums',
                      isActive ? 'bg-surface text-accent' : 'bg-surface-subtle text-ink-muted',
                    )}
                  >
                    {count}
                  </span>
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-border-strong/70" />
                )}
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
