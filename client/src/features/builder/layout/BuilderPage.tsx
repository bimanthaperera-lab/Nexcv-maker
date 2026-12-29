import type { CvSectionKey } from '@nexcv/shared';
import {
  AlignLeft,
  Award,
  Briefcase,
  EyeOff,
  FolderGit2,
  GraduationCap,
  Languages,
  LayoutTemplate,
  Loader2,
  Palette,
  PenLine,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import { DesignPanel } from '../design/DesignPanel';
import { TemplatePicker } from '../design/TemplatePicker';
import { useBuilderSync } from '../hooks/useBuilderSync';
import { LiveA4Preview } from '../preview/LiveA4Preview';
import { SectionEditorRouter } from '../sections/SectionEditorRouter';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { getSectionCompletionCount, SECTION_META_LIST } from '../store/sectionMeta';
import type { BuilderEditorTab } from '../store/types';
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

export function BuilderPage() {
  const { id } = useParams<{ id?: string }>();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const activeSection = useCvBuilderStore((state) => state.activeSection);
  const setActiveSection = useCvBuilderStore((state) => state.setActiveSection);
  const activeTab = useCvBuilderStore((state) => state.activeTab);
  const setActiveTab = useCvBuilderStore((state) => state.setActiveTab);

  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const workspaceTabBaseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const { retrySave, isResolving } = useBuilderSync(id);

  if (isResolving) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-dvh items-center justify-center bg-canvas px-4 text-ink"
      >
        <div className="inline-flex items-center gap-2.5 text-sm font-medium text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Opening studio...</span>
        </div>
      </div>
    );
  }

  const hiddenSet = new Set(draft.design.hiddenSections);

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

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink">
      <BuilderToolbar
        mobilePane={mobilePane}
        onMobilePaneChange={setMobilePane}
        onRetrySync={retrySave}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Editor Workspace (Mode Bar + Content / Templates / Design) */}
        <div
          className={cn(
            'min-h-0 w-full flex-col border-r border-border bg-surface lg:w-[54%] xl:w-[50%]',
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex',
          )}
        >
          {/* Dedicated 3-Tab Workspace Mode Bar */}
          <div className="flex h-11 shrink-0 items-stretch border-b border-border bg-canvas/60 px-3 sm:px-4">
            <div
              role="tablist"
              aria-label="Builder workspace mode"
              className="flex items-stretch gap-1 sm:gap-2"
            >
              {WORKSPACE_TABS.map((tab, index) => {
                const isSelected = activeTab === tab.value;
                const tabId = `${workspaceTabBaseId}-tab-${tab.value}`;
                const panelId = `${workspaceTabBaseId}-panel-${tab.value}`;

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
                    aria-controls={panelId}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.value)}
                    onKeyDown={(event) => handleWorkspaceTabKeyDown(event, index)}
                    className={cn(
                      '-mb-px inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-xs font-medium transition-colors sm:px-3',
                      'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                      isSelected
                        ? 'border-accent text-accent'
                        : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink',
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Workspace Tab Panel */}
          <div
            id={`${workspaceTabBaseId}-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`${workspaceTabBaseId}-tab-${activeTab}`}
            className="flex min-h-0 flex-1 overflow-hidden"
          >
            {activeTab === 'content' && (
              <aside
                aria-label="Resume sections"
                className="w-14 shrink-0 overflow-y-auto border-r border-border bg-canvas/50 p-2 sm:w-48"
              >
                <nav className="space-y-0.5">
                  {SECTION_META_LIST.map((meta) => {
                    const isActive = activeSection === meta.key;
                    const count = getSectionCompletionCount(draft.content, meta.key);
                    const isHidden = hiddenSet.has(meta.key);

                    return (
                      <button
                        key={meta.key}
                        type="button"
                        onClick={() => setActiveSection(meta.key)}
                        title={meta.label}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-md px-2 py-2 text-left text-xs font-medium transition-colors sm:justify-between',
                          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                          isActive
                            ? 'bg-accent-soft text-accent shadow-studio-xs ring-1 ring-accent/25'
                            : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
                          isHidden && 'opacity-50',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {SECTION_ICONS[meta.key]}
                          <span className="hidden truncate sm:inline">{meta.shortLabel}</span>
                        </span>
                        <span className="hidden items-center gap-1 sm:inline-flex">
                          {isHidden && (
                            <EyeOff className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                          )}
                          {count > 0 && (
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 font-mono text-[10px]',
                                isActive
                                  ? 'bg-surface/80 text-accent'
                                  : 'bg-surface-subtle text-ink-secondary',
                              )}
                            >
                              {count}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </aside>
            )}

            <main
              className={cn(
                'min-w-0 flex-1 overflow-y-auto',
                activeTab === 'templates' ? 'p-5 sm:p-6' : 'p-5 sm:p-7',
              )}
            >
              <div
                key={draft.id}
                className={cn('mx-auto', activeTab === 'templates' ? 'max-w-3xl' : 'max-w-xl')}
              >
                {activeTab === 'content' ? (
                  <SectionEditorRouter section={activeSection} />
                ) : activeTab === 'templates' ? (
                  <TemplatePicker />
                ) : (
                  <DesignPanel />
                )}
              </div>
            </main>
          </div>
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
