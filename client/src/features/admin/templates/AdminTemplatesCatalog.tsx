import type { AdminTemplateStatusFilter, TemplateCategory, TemplateMetadata } from '@nexcv/shared';
import { AlertCircle, ChevronDown, FileCode2, LayoutGrid, List, Plus, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, EmptyState } from '../../../components/ui';
import { getSafeApiErrorMessage } from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';
import { AdminTemplateCard, TEMPLATE_CATEGORY_LABELS, TemplateStatusToggleButton, resolveTemplateAccentColor } from './AdminTemplateCard';

export type TemplateCatalogViewMode = 'grid' | 'list';
export type TemplateCatalogCategoryFilter = 'all' | TemplateCategory;

export const PAGE_SIZE_GRID = 6;
export const PAGE_SIZE_LIST = 10;

const STATUS_FILTERS: ReadonlyArray<{ value: AdminTemplateStatusFilter; label: string }> = [
  { value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' },
];
const CATEGORY_OPTIONS: ReadonlyArray<{ value: TemplateCatalogCategoryFilter; label: string }> = [
  { value: 'all', label: 'All categories' }, { value: 'ats', label: 'ATS' },
  { value: 'modern', label: 'Modern' }, { value: 'tech', label: 'Tech' }, { value: 'executive', label: 'Executive' },
];
const LAYOUT_OPTIONS = [
  { mode: 'grid' as const, label: 'Grid view', Icon: LayoutGrid },
  { mode: 'list' as const, label: 'List view', Icon: List },
];
const TABLE_COLUMNS = [
  { label: 'Template', cls: 'px-4 py-2.5' }, { label: 'Category', cls: 'px-3 py-2.5' },
  { label: 'Tier', cls: 'px-3 py-2.5' }, { label: 'Version', cls: 'px-3 py-2.5' },
  { label: 'Typography', cls: 'px-3 py-2.5' }, { label: 'Status', cls: 'px-3 py-2.5' },
  { label: 'Actions', cls: 'px-4 py-2.5 text-right' },
] as const;
const SKELETON_ITEMS = [0, 1, 2, 3, 4, 5] as const;
const ACCENT_BTN_CLASS =
  'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-accent text-xs font-medium text-white shadow-studio-xs transition-colors hover:bg-accent-hover';
const CATALOG_ERROR_FALLBACK =
  'Unable to load the template catalog right now. Check your connection and try again.';

function CatalogSkeleton({ viewMode }: { viewMode: TemplateCatalogViewMode }) {
  if (viewMode === 'list') {
    return (
      <div role="status" aria-label="Loading templates" className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-surface">
        {SKELETON_ITEMS.map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="space-y-1.5">
              <div className="h-3.5 w-40 animate-pulse rounded bg-surface-subtle" />
              <div className="h-3 w-28 animate-pulse rounded bg-surface-subtle" />
            </div>
            <div className="h-7 w-24 animate-pulse rounded-md bg-surface-subtle" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div role="status" aria-label="Loading templates" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {SKELETON_ITEMS.map((cell) => (
        <div key={cell} className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="studio-drafting-mat flex h-[236px] items-start justify-center border-b border-border pt-[22px]">
            <div className="aspect-[210/297] w-[176px] animate-pulse rounded-[2px] border border-border bg-surface" />
          </div>
          <div className="space-y-2.5 p-4">
            <div className="h-4 w-36 animate-pulse rounded bg-surface-subtle" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}

function PaginationBar({
  rangeStart, rangeEnd, totalFiltered, page, totalPages, embedded = false, onPageChange,
}: {
  rangeStart: number; rangeEnd: number; totalFiltered: number;
  page: number; totalPages: number; embedded?: boolean; onPageChange: (nextPage: number) => void;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-secondary', embedded ? 'border-t border-border bg-canvas/60' : 'rounded-[10px] border border-border bg-surface')}>
      <span className="font-mono tabular-nums">Showing {rangeStart}–{rangeEnd} of {totalFiltered}</span>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <span className="px-1 font-mono tabular-nums text-ink">Page {page} of {totalPages}</span>
        <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export interface AdminTemplatesCatalogProps {
  templates: readonly TemplateMetadata[];
  isLoading: boolean;
  error: unknown;
  togglingSlug: string | null;
  onRetry: () => void;
  onSelectTemplate: (slug: string) => void;
  onCreateTemplate: () => void;
  onToggleStatus: (template: TemplateMetadata) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  statusFilter?: AdminTemplateStatusFilter;
  onStatusFilterChange?: (value: AdminTemplateStatusFilter) => void;
  categoryFilter?: TemplateCatalogCategoryFilter;
  onCategoryFilterChange?: (value: TemplateCatalogCategoryFilter) => void;
  viewMode?: TemplateCatalogViewMode;
  onViewModeChange?: (mode: TemplateCatalogViewMode) => void;
  page?: number;
  onPageChange?: (page: number) => void;
}

export function AdminTemplatesCatalog(props: AdminTemplatesCatalogProps) {
  const { templates, isLoading, error, togglingSlug, onRetry, onSelectTemplate, onCreateTemplate, onToggleStatus, onPageChange } = props;
  const [local, setLocal] = useState<{
    search: string; status: AdminTemplateStatusFilter;
    category: TemplateCatalogCategoryFilter; viewMode: TemplateCatalogViewMode; page: number;
  }>({ search: '', status: 'all', category: 'all', viewMode: 'grid', page: 1 });

  const search = props.search ?? local.search;
  const statusFilter = props.statusFilter ?? local.status;
  const categoryFilter = props.categoryFilter ?? local.category;
  const viewMode = props.viewMode ?? local.viewMode;
  const page = props.page ?? local.page;

  const setPage = (next: number) => (onPageChange ? onPageChange(next) : setLocal((prev) => ({ ...prev, page: next })));
  const applyFilter = <K extends 'search' | 'status' | 'category' | 'viewMode'>(
    key: K,
    val: (typeof local)[K],
    handler?: (next: (typeof local)[K]) => void,
  ) => {
    if (handler) handler(val);
    else setLocal((prev) => ({ ...prev, [key]: val, page: 1 }));
    if (onPageChange) onPageChange(1);
  };
  const updateSearch = (val: string) => applyFilter('search', val, props.onSearchChange);
  const updateStatus = (val: AdminTemplateStatusFilter) => applyFilter('status', val, props.onStatusFilterChange);
  const updateCategory = (val: TemplateCatalogCategoryFilter) => applyFilter('category', val, props.onCategoryFilterChange);
  const updateViewMode = (val: TemplateCatalogViewMode) => applyFilter('viewMode', val, props.onViewModeChange);

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase();
    return templates.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'inactive' && item.isActive) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return query.length === 0 || item.name.toLowerCase().includes(query) || item.slug.toLowerCase().includes(query);
    });
  }, [categoryFilter, search, statusFilter, templates]);

  const totalFiltered = filteredTemplates.length;
  const activeInViewCount = useMemo(() => filteredTemplates.filter((item) => item.isActive).length, [filteredTemplates]);
  const pageSize = viewMode === 'grid' ? PAGE_SIZE_GRID : PAGE_SIZE_LIST;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const effectivePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page !== effectivePage) {
      if (onPageChange) onPageChange(effectivePage);
      else setLocal((prev) => (prev.page === effectivePage ? prev : { ...prev, page: effectivePage }));
    }
  }, [effectivePage, onPageChange, page]);

  const paginatedTemplates = useMemo(
    () => filteredTemplates.slice((effectivePage - 1) * pageSize, effectivePage * pageSize),
    [effectivePage, filteredTemplates, pageSize],
  );
  const rangeStart = totalFiltered === 0 ? 0 : (effectivePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(effectivePage * pageSize, totalFiltered);
  const hasActiveFilters = search.trim().length > 0 || statusFilter !== 'all' || categoryFilter !== 'all';

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-ink">Template Studio</h1>
          <p className="text-[13.5px] text-ink-secondary">
            Browse published A4 resume templates, toggle catalog availability, or open any template in the studio editor.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <span className="font-mono font-medium tabular-nums text-ink">{totalFiltered}</span>
          <span>in view</span>
          <span aria-hidden="true" className="text-border-strong">/</span>
          <span className="font-mono font-medium tabular-nums text-success">{activeInViewCount}</span>
          <span>active</span>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-[250px]">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
              aria-label="Search templates by name or slug"
              placeholder="Search templates..."
              className="h-9 w-full rounded-md border border-border bg-surface pl-8 pr-3 text-[13px] text-ink shadow-studio-xs transition-colors placeholder:text-ink-muted hover:border-border-strong focus:border-accent"
            />
          </div>

          <div role="group" aria-label="Filter templates by status" className="inline-flex h-9 items-center gap-0.5 rounded-md border border-border bg-canvas p-0.5">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={statusFilter === filter.value}
                onClick={() => updateStatus(filter.value)}
                className={cn(
                  'h-full cursor-pointer rounded px-2.5 text-xs font-medium transition-colors',
                  statusFilter === filter.value ? 'bg-surface text-ink shadow-studio-xs' : 'text-ink-secondary hover:text-ink',
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(event) => updateCategory(event.target.value as TemplateCatalogCategoryFilter)}
              aria-label="Filter templates by category"
              className="h-9 cursor-pointer appearance-none rounded-md border border-border bg-surface pl-3 pr-8 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong focus:border-accent"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div role="group" aria-label="Catalog layout" className="inline-flex h-9 items-center gap-0.5 rounded-md border border-border bg-canvas p-0.5">
            {LAYOUT_OPTIONS.map(({ mode, label, Icon }) => (
              <button
                key={mode}
                type="button"
                aria-label={label}
                aria-pressed={viewMode === mode}
                title={label}
                onClick={() => updateViewMode(mode)}
                className={cn(
                  'inline-flex h-full w-8 cursor-pointer items-center justify-center rounded transition-colors',
                  viewMode === mode ? 'bg-surface text-ink shadow-studio-xs' : 'text-ink-secondary hover:text-ink',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>

          <button type="button" onClick={onCreateTemplate} className={cn(ACCENT_BTN_CLASS, 'h-9 px-3.5')}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New template</span>
          </button>
        </div>
      </div>

      {isLoading && templates.length === 0 ? (
        <CatalogSkeleton viewMode={viewMode} />
      ) : error && templates.length === 0 ? (
        <section role="alert" className="rounded-[10px] border border-border bg-surface px-6 py-10 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-danger/20 bg-danger-soft text-danger">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-ink">Unable to load templates</h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">{getSafeApiErrorMessage(error, CATALOG_ERROR_FALLBACK)}</p>
          <div className="mt-5">
            <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>Retry</Button>
          </div>
        </section>
      ) : totalFiltered === 0 ? (
        <EmptyState
          icon={<FileCode2 className="h-5 w-5" />}
          title={hasActiveFilters ? 'No templates match these filters' : 'No templates yet'}
          description={hasActiveFilters ? 'Adjust your search or filter selections, or clear all filters to view the full catalog.' : 'Create your first A4 resume template to publish it in the studio catalog.'}
          action={hasActiveFilters ? (
            <Button size="sm" variant="secondary" onClick={() => { updateSearch(''); updateStatus('all'); updateCategory('all'); }}>Clear filters</Button>
          ) : (
            <button type="button" onClick={onCreateTemplate} className={cn(ACCENT_BTN_CLASS, 'h-8 px-3')}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New template</span>
            </button>
          )}
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {paginatedTemplates.map((template) => (
              <AdminTemplateCard key={template.slug} template={template} isToggling={togglingSlug === template.slug} onSelect={onSelectTemplate} onToggleStatus={onToggleStatus} />
            ))}
          </div>
          <PaginationBar rangeStart={rangeStart} rangeEnd={rangeEnd} totalFiltered={totalFiltered} page={effectivePage} totalPages={totalPages} onPageChange={setPage} />
        </div>
      ) : (
        <section aria-label="Templates table" className="overflow-hidden rounded-[10px] border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-canvas/60 text-[11.5px] font-medium text-ink-secondary">
                  {TABLE_COLUMNS.map((col) => (
                    <th key={col.label} scope="col" className={cn('font-medium', col.cls)}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginatedTemplates.map((template) => {
                  const safeAccent = resolveTemplateAccentColor(template.defaultDesign.accentColor);
                  return (
                    <tr key={template.slug} className="hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span aria-hidden="true" title={safeAccent} className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/15" style={{ backgroundColor: safeAccent }} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-ink">{template.name}</div>
                            <div className="truncate font-mono text-[11px] text-ink-secondary">{template.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3"><span className="rounded-[5px] border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">{TEMPLATE_CATEGORY_LABELS[template.category]}</span></td>
                      <td className="px-3 py-3"><Badge variant={template.tier === 'pro' ? 'accent' : 'neutral'}>{template.tier === 'pro' ? 'Pro' : 'Free'}</Badge></td>
                      <td className="px-3 py-3"><Badge variant="neutral" mono>v{template.version}</Badge></td>
                      <td className="px-3 py-3 text-xs text-ink-secondary">{template.defaultDesign.fontFamily}</td>
                      <td className="px-3 py-3"><TemplateStatusToggleButton template={template} isToggling={togglingSlug === template.slug} onToggle={onToggleStatus} /></td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="secondary" aria-label={`Edit ${template.name}`} onClick={() => onSelectTemplate(template.slug)}>Edit template</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar embedded rangeStart={rangeStart} rangeEnd={rangeEnd} totalFiltered={totalFiltered} page={effectivePage} totalPages={totalPages} onPageChange={setPage} />
        </section>
      )}
    </div>
  );
}
