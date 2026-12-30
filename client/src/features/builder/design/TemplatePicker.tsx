import type { TemplateCategory, TemplateMetadata } from '@nexcv/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, LayoutTemplate, RefreshCw } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Badge, Button } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import {
  getTemplateBundleApi,
  listTemplatesApi,
  TEMPLATE_BUNDLE_STALE_TIME_MS,
  templateBundleQueryKey,
  TEMPLATES_LIST_QUERY_KEY,
} from '../api/templateApi';
import { useCvBuilderStore } from '../store/cvBuilderStore';
import { TemplatePreviewCard } from './TemplatePreviewCard';

type CategoryFilter = 'all' | TemplateCategory;

const CATEGORY_TABS: ReadonlyArray<{ value: CategoryFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'ats', label: 'ATS' },
  { value: 'modern', label: 'Modern' },
  { value: 'tech', label: 'Tech' },
  { value: 'executive', label: 'Executive' },
];

const SKELETON_CARD_KEYS = [0, 1, 2, 3, 4, 5] as const;

function TemplatePickerSkeleton() {
  return (
    <div role="status" aria-label="Loading templates" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {SKELETON_CARD_KEYS.map((key) => (
        <div
          key={key}
          className="overflow-hidden rounded-2xl border border-border bg-surface shadow-studio-xs"
        >
          <div className="studio-drafting-mat border-b border-border p-3">
            <div className="aspect-[210/297] w-full animate-pulse rounded-[3px] bg-surface-subtle" />
          </div>
          <div className="space-y-2.5 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-surface-subtle" />
              <div className="h-3 w-3 animate-pulse rounded-full bg-surface-subtle" />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-4 w-11 animate-pulse rounded-full bg-surface-subtle" />
              <div className="h-4 w-8 animate-pulse rounded-full bg-surface-subtle" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TemplatePicker() {
  const queryClient = useQueryClient();
  const draft = useCvBuilderStore((state) => state.getActiveDraft());
  const activeTemplateBundle = useCvBuilderStore((state) => state.activeTemplateBundle);
  const setActiveTemplateBundle = useCvBuilderStore((state) => state.setActiveTemplateBundle);
  const applyTemplateSelection = useCvBuilderStore((state) => state.applyTemplateSelection);

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const categoryTabBaseId = useId();

  const latestSelectionRef = useRef(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    return () => {
      latestSelectionRef.current += 1;
    };
  }, []);

  const templatesQuery = useQuery<TemplateMetadata[]>({
    queryKey: TEMPLATES_LIST_QUERY_KEY,
    queryFn: () => listTemplatesApi(),
    retry: false,
    staleTime: 60_000,
  });

  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const isCatalogLoaded =
    !templatesQuery.isPending && !templatesQuery.isError && templates.length > 0;
  const hasDynamicTemplate = activeTemplateBundle !== null || draft.templateSlug !== null;

  const categoryCounts = useMemo<Record<CategoryFilter, number>>(() => {
    const counts: Record<CategoryFilter, number> = { all: templates.length, ats: 0, modern: 0, tech: 0, executive: 0 };
    for (const tpl of templates) counts[tpl.category] += 1;
    return counts;
  }, [templates]);

  const filteredTemplates = useMemo(
    () => (activeCategory === 'all' ? templates : templates.filter((tpl) => tpl.category === activeCategory)),
    [templates, activeCategory],
  );

  const activeCategoryLabel = CATEGORY_TABS.find((tab) => tab.value === activeCategory)?.label ?? activeCategory;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const lastIndex = CATEGORY_TABS.length - 1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % CATEGORY_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + CATEGORY_TABS.length) % CATEGORY_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = lastIndex;

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = CATEGORY_TABS[nextIndex];
    if (!nextTab) return;
    setActiveCategory(nextTab.value);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleSelectTemplate = async (template: TemplateMetadata) => {
    const requestId = latestSelectionRef.current + 1;
    latestSelectionRef.current = requestId;
    setLoadingSlug(template.slug);
    setSelectionError(null);

    try {
      const bundle = await queryClient.fetchQuery({
        queryKey: templateBundleQueryKey(template.slug),
        queryFn: () => getTemplateBundleApi(template.slug),
        staleTime: TEMPLATE_BUNDLE_STALE_TIME_MS,
      });
      if (latestSelectionRef.current !== requestId) return;

      setActiveTemplateBundle({
        slug: bundle.slug,
        name: bundle.name,
        html: bundle.html,
        css: bundle.css,
        version: bundle.version,
      });
      applyTemplateSelection(bundle.slug, bundle.defaultDesign);
    } catch {
      if (latestSelectionRef.current !== requestId) return;
      setSelectionError(`Unable to apply ${template.name}. Please try again.`);
    } finally {
      if (latestSelectionRef.current === requestId) {
        setLoadingSlug(null);
      }
    }
  };

  const handleClearTemplate = () => {
    latestSelectionRef.current += 1;
    setLoadingSlug(null);
    setSelectionError(null);
    setActiveTemplateBundle(null);
    applyTemplateSelection(null);
  };

  return (
    <section aria-label="Templates" className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Templates
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Switch layouts anytime — your text, photo, and sections stay intact.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hasDynamicTemplate && (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleClearTemplate}
              className="rounded-xl"
            >
              Standard layout
            </Button>
          )}
          {activeTemplateBundle && (
            <Badge variant="neutral" mono className="tabular-nums">
              v{activeTemplateBundle.version}
            </Badge>
          )}
        </div>
      </header>

      {isCatalogLoaded && (
        <div
          role="tablist"
          aria-label="Filter templates by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CATEGORY_TABS.map((tab, index) => {
            const isActive = activeCategory === tab.value;
            return (
              <button
                key={tab.value}
                ref={(el) => { tabRefs.current[index] = el; }}
                id={`${categoryTabBaseId}-tab-${tab.value}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={isActive ? `${categoryTabBaseId}-panel` : undefined}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveCategory(tab.value)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  isActive
                    ? 'border border-ink bg-ink text-white shadow-studio-xs'
                    : 'border border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink',
                )}
              >
                <span>{tab.label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'font-mono text-[11px] tabular-nums',
                    isActive ? 'text-white/75' : 'text-ink-muted',
                  )}
                >
                  {categoryCounts[tab.value]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {isCatalogLoaded && draft.hasCustomDesign && (
        <p className="rounded-xl border border-border bg-surface px-3.5 py-2 text-xs text-ink-secondary shadow-studio-xs">
          Custom design preserved when switching templates.
        </p>
      )}

      {selectionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{selectionError}</span>
        </div>
      )}

      {templatesQuery.isPending ? (
        <TemplatePickerSkeleton />
      ) : templatesQuery.isError ? (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border border-danger/25 bg-surface p-5 shadow-studio-xs"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            <span>Unable to load templates</span>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            The Standard layout remains active so you can continue editing your resume.
          </p>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={templatesQuery.isFetching}
            onClick={() => void templatesQuery.refetch()}
            className="rounded-xl"
          >
            Retry
          </Button>
        </div>
      ) : templates.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-center shadow-studio-xs">
          <p className="font-display text-sm font-bold text-ink">No published templates available</p>
          <p className="text-xs leading-relaxed text-ink-secondary">
            The Standard layout stays active while no published templates are listed.
          </p>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={templatesQuery.isFetching}
            onClick={() => void templatesQuery.refetch()}
            className="rounded-xl"
          >
            Refresh
          </Button>
        </div>
      ) : (
        <div
          id={`${categoryTabBaseId}-panel`}
          role="tabpanel"
          aria-labelledby={`${categoryTabBaseId}-tab-${activeCategory}`}
        >
          {filteredTemplates.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-border-strong bg-surface p-6 text-center shadow-studio-xs">
              <p className="text-xs text-ink-secondary">No templates in {activeCategoryLabel} yet.</p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setActiveCategory('all')}
                className="rounded-xl"
              >
                Show all
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredTemplates.map((template) => (
                <TemplatePreviewCard
                  key={template.slug}
                  template={template}
                  isSelected={draft.templateSlug === template.slug}
                  isLoadingSelection={loadingSlug === template.slug}
                  onSelect={(selected) => void handleSelectTemplate(selected)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
