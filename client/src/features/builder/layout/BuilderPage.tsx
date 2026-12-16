import type { CvSectionKey } from '@nexcv/shared';
import {
  AlignLeft,
  Award,
  Briefcase,
  EyeOff,
  FolderGit2,
  GraduationCap,
  Languages,
  Palette,
  PenLine,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import { DesignPanel } from '../design/DesignPanel';
import { LiveA4Preview } from '../preview/LiveA4Preview';
import { SectionEditorRouter } from '../sections/SectionEditorRouter';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { getSectionCompletionCount, SECTION_META_LIST } from '../store/sectionMeta';
import { BuilderToolbar } from './BuilderToolbar';

const SECTION_ICONS: Record<CvSectionKey, ReactNode> = {
  personal: <User className="h-4 w-4" aria-hidden="true" />,
  summary: <AlignLeft className="h-4 w-4" aria-hidden="true" />,
  experience: <Briefcase className="h-4 w-4" aria-hidden="true" />,
  education: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
  skills: <Wrench className="h-4 w-4" aria-hidden="true" />,
  projects: <FolderGit2 className="h-4 w-4" aria-hidden="true" />,
  certifications: <Award className="h-4 w-4" aria-hidden="true" />,
  languages: <Languages className="h-4 w-4" aria-hidden="true" />,
  references: <Users className="h-4 w-4" aria-hidden="true" />,
};

export function BuilderPage() {
  const { id } = useParams<{ id?: string }>();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const selectDraft = useCvBuilderStore((state) => state.selectDraft);
  const activeSection = useCvBuilderStore((state) => state.activeSection);
  const setActiveSection = useCvBuilderStore((state) => state.setActiveSection);
  const activeTab = useCvBuilderStore((state) => state.activeTab);
  const setActiveTab = useCvBuilderStore((state) => state.setActiveTab);

  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  useEffect(() => {
    if (id) {
      selectDraft(id);
    }
  }, [id, selectDraft]);

  const hiddenSet = new Set(draft.design.hiddenSections);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink">
      <BuilderToolbar mobilePane={mobilePane} onMobilePaneChange={setMobilePane} />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Editor Workspace (Section Rail + Form / Design) */}
        <div
          className={cn(
            'flex min-h-0 w-full border-r border-border bg-surface lg:w-[54%] xl:w-[50%]',
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex',
          )}
        >
          {/* Compact Section Rail */}
          <aside
            aria-label="Resume sections"
            className="w-14 shrink-0 overflow-y-auto border-r border-border bg-canvas/50 p-2 sm:w-48"
          >
            <div className="mb-2 flex items-center rounded-md border border-border bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('content')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors',
                  activeTab === 'content'
                    ? 'bg-primary text-white'
                    : 'text-ink-secondary hover:text-ink',
                )}
              >
                <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Content</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('design')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors',
                  activeTab === 'design'
                    ? 'bg-primary text-white'
                    : 'text-ink-secondary hover:text-ink',
                )}
              >
                <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Design</span>
              </button>
            </div>

            <nav className="space-y-0.5">
              {SECTION_META_LIST.map((meta) => {
                const isActive = activeTab === 'content' && activeSection === meta.key;
                const count = getSectionCompletionCount(draft.content, meta.key);
                const isHidden = hiddenSet.has(meta.key);

                return (
                  <button
                    key={meta.key}
                    type="button"
                    onClick={() => setActiveSection(meta.key)}
                    title={meta.label}
                    className={cn(
                      'flex w-full items-center justify-center gap-2.5 rounded-md px-2 py-2 text-left text-xs font-medium transition-colors sm:justify-between',
                      isActive
                        ? 'bg-surface text-ink shadow-studio-xs ring-1 ring-border'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
                      isHidden && 'opacity-50',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {SECTION_ICONS[meta.key]}
                      <span className="hidden truncate sm:inline">{meta.shortLabel}</span>
                    </span>
                    <span className="hidden items-center gap-1 sm:inline-flex">
                      {isHidden && <EyeOff className="h-3 w-3 text-ink-muted" aria-hidden="true" />}
                      {count > 0 && (
                        <span className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                          {count}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Active Form or Design Panel */}
          <main className="min-w-0 flex-1 overflow-y-auto p-5 sm:p-7">
            <div key={draft.id} className="mx-auto max-w-xl">
              {activeTab === 'content' ? (
                <SectionEditorRouter section={activeSection} />
              ) : (
                <DesignPanel />
              )}
            </div>
          </main>
        </div>

        {/* Right Live A4 Preview Pane */}
        <section
          aria-label="Live A4 resume preview"
          className={cn(
            'min-h-0 flex-1 overflow-hidden',
            mobilePane === 'editor' ? 'hidden lg:block' : 'block',
          )}
        >
          <LiveA4Preview />
        </section>
      </div>
    </div>
  );
}
