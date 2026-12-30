import type { CvSectionKey } from '@nexcv/shared';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import { DesignPanel } from '../design/DesignPanel';
import { TemplatePicker } from '../design/TemplatePicker';
import { useBuilderSync } from '../hooks/useBuilderSync';
import { LiveA4Preview } from '../preview/LiveA4Preview';
import { SectionEditorRouter } from '../sections/SectionEditorRouter';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { SECTION_META_LIST } from '../store/sectionMeta';
import { BuilderSectionRail } from './BuilderSectionRail';
import { BuilderToolbar } from './BuilderToolbar';

export function BuilderPage() {
  const { id } = useParams<{ id?: string }>();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const activeSection = useCvBuilderStore((state) => state.activeSection);
  const setActiveSection = useCvBuilderStore((state) => state.setActiveSection);
  const activeTab = useCvBuilderStore((state) => state.activeTab);

  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const workspaceTabBaseId = useId();
  const editorScrollRef = useRef<HTMLElement>(null);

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

  const foundSectionIndex = SECTION_META_LIST.findIndex((item) => item.key === activeSection);
  const activeSectionIndex = foundSectionIndex === -1 ? 0 : foundSectionIndex;
  const prevSectionMeta = activeSectionIndex > 0 ? SECTION_META_LIST[activeSectionIndex - 1] : null;
  const nextSectionMeta =
    activeSectionIndex < SECTION_META_LIST.length - 1
      ? SECTION_META_LIST[activeSectionIndex + 1]
      : null;

  const handleSelectSection = (section: CvSectionKey) => {
    setActiveSection(section);
    const scrollContainer = editorScrollRef.current;
    if (scrollContainer && typeof scrollContainer.scrollTo === 'function') {
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-ink">
      <BuilderToolbar
        mobilePane={mobilePane}
        onMobilePaneChange={setMobilePane}
        onRetrySync={retrySave}
        workspaceTabBaseId={workspaceTabBaseId}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Editor Workspace (Content / Templates / Design) */}
        <div
          className={cn(
            'min-h-0 w-full flex-col border-r border-border bg-canvas lg:w-[52%] xl:w-[49%]',
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex',
          )}
        >
          {/* Active Workspace Tab Panel */}
          <div
            id={`${workspaceTabBaseId}-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`${workspaceTabBaseId}-tab-${activeTab}`}
            className="flex min-h-0 flex-1 overflow-hidden"
          >
            {activeTab === 'content' ? (
              <>
                <BuilderSectionRail
                  content={draft.content}
                  activeSection={activeSection}
                  hiddenSections={draft.design.hiddenSections}
                  onSelectSection={handleSelectSection}
                />

                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <main
                    ref={editorScrollRef}
                    className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6"
                  >
                    <div key={draft.id} className="mx-auto max-w-[560px]">
                      <SectionEditorRouter section={activeSection} />
                    </div>
                  </main>

                  <footer className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-t border-border bg-surface/90 px-4 py-1.5 sm:px-6">
                    <button
                      type="button"
                      disabled={!prevSectionMeta}
                      onClick={() => {
                        if (prevSectionMeta) {
                          handleSelectSection(prevSectionMeta.key);
                        }
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Previous</span>
                    </button>

                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                      {activeSectionIndex + 1} / {SECTION_META_LIST.length}
                    </span>

                    <button
                      type="button"
                      disabled={!nextSectionMeta}
                      onClick={() => {
                        if (nextSectionMeta) {
                          handleSelectSection(nextSectionMeta.key);
                        }
                      }}
                      className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span className="min-w-0 max-w-full truncate">
                        {nextSectionMeta ? `Next: ${nextSectionMeta.shortLabel}` : 'Done'}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </footer>
                </div>
              </>
            ) : (
              <main className="min-w-0 flex-1 overflow-y-auto p-5 sm:p-6">
                <div
                  key={draft.id}
                  className={cn('mx-auto', activeTab === 'templates' ? 'max-w-3xl' : 'max-w-xl')}
                >
                  {activeTab === 'templates' ? <TemplatePicker /> : <DesignPanel />}
                </div>
              </main>
            )}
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
