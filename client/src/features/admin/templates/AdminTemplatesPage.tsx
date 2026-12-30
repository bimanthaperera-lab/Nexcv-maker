import type { AdminTemplateStatusFilter, TemplateBundle, TemplateMetadata } from '@nexcv/shared';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ChevronDown, RefreshCw, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useBlocker, useSearchParams } from 'react-router-dom';
import { Badge, Button, EmptyState, Modal } from '../../../components/ui';
import { getSafeApiErrorMessage } from '../../../lib/apiClient';
import {
  adminTemplateDetailKey, useAdminTemplateDetail, useAdminTemplates,
  useCreateAdminTemplate, useDeleteAdminTemplate, useUpdateAdminTemplate,
} from '../api/adminTemplatesApi';
import { AdminTemplatesCatalog, type TemplateCatalogCategoryFilter, type TemplateCatalogViewMode } from './AdminTemplatesCatalog';
import { NEW_TEMPLATE_DRAFT, parseCreateTemplateDraft, parseUpdateTemplateDraft, templateBundleToDraft, type TemplateDraftForm } from './sampleCvData';
import { TemplateCodeEditor } from './TemplateCodeEditor';
import { TemplateLivePreview } from './TemplateLivePreview';

type StudioView = 'catalog' | 'editor';
type PendingAction = { type: 'catalog' } | { type: 'select'; slug: string } | { type: 'create' } | null;

function EditorSkeleton() {
  return (
    <div role="status" aria-label="Loading template editor" className="grid grid-cols-1 divide-y divide-border xl:grid-cols-[minmax(430px,1fr)_minmax(460px,1.08fr)] xl:divide-x xl:divide-y-0">
      <div className="space-y-4 p-5">
        <div className="h-5 w-48 animate-pulse rounded bg-surface-subtle" />
        <div className="grid grid-cols-2 gap-4 pt-2">
          <div className="h-9 animate-pulse rounded-lg bg-surface-subtle" />
          <div className="h-9 animate-pulse rounded-lg bg-surface-subtle" />
        </div>
        <div className="h-20 animate-pulse rounded-lg bg-surface-subtle" />
        <div className="h-64 animate-pulse rounded-lg bg-surface-subtle" />
      </div>
      <div className="studio-drafting-mat flex min-h-[540px] items-start justify-center p-8">
        <div className="aspect-[210/297] w-[320px] animate-pulse rounded-[2px] border border-border bg-surface" />
      </div>
    </div>
  );
}

export function AdminTemplatesPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<StudioView>('catalog');
  const [mode, setMode] = useState<'edit' | 'create'>('edit');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [draft, setDraft] = useState<TemplateDraftForm>(NEW_TEMPLATE_DRAFT);
  const [baselineDraft, setBaselineDraft] = useState<TemplateDraftForm>(NEW_TEMPLATE_DRAFT);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<{
    search: string; status: AdminTemplateStatusFilter;
    category: TemplateCatalogCategoryFilter; viewMode: TemplateCatalogViewMode; page: number;
  }>({ search: '', status: 'all', category: 'all', viewMode: 'grid', page: 1 });

  const listQuery = useAdminTemplates('all');
  const detailQuery = useAdminTemplateDetail(view === 'editor' && mode === 'edit' ? selectedSlug : null);
  const createMutation = useCreateAdminTemplate();
  const updateMutation = useUpdateAdminTemplate();
  const deleteMutation = useDeleteAdminTemplate();

  const templates = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const isDirty = useMemo(
    () => view === 'editor' && JSON.stringify(draft) !== JSON.stringify(baselineDraft),
    [baselineDraft, draft, view],
  );

  const activeTargetRef = useRef({ view, mode, selectedSlug });
  activeTargetRef.current = { view, mode, selectedSlug };
  const hydratedBundleRef = useRef<TemplateBundle | null>(null);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  const wantsCreate = searchParams.get('create') === '1';
  const clearCreateParam = () => {
    if (!searchParams.has('create')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('create');
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (!wantsCreate) return;
    if (isDirty) {
      setPendingAction((current) => (current?.type === 'create' ? current : { type: 'create' }));
      return;
    }
    hydratedBundleRef.current = null;
    setValidationError(null); setView('editor'); setMode('create'); setSelectedSlug(null); setLoadedSlug(null);
    setDraft(NEW_TEMPLATE_DRAFT); setBaselineDraft(NEW_TEMPLATE_DRAFT);
    const next = new URLSearchParams(searchParams); next.delete('create'); setSearchParams(next, { replace: true });
  }, [isDirty, searchParams, setSearchParams, wantsCreate]);

  useEffect(() => {
    if (view !== 'editor' || mode !== 'edit' || !detailQuery.data || detailQuery.data.slug !== selectedSlug) return;
    if (loadedSlug === detailQuery.data.slug && (isDirty || hydratedBundleRef.current === detailQuery.data)) return;
    const hydrated = templateBundleToDraft(detailQuery.data);
    hydratedBundleRef.current = detailQuery.data;
    setDraft(hydrated); setBaselineDraft(hydrated); setLoadedSlug(detailQuery.data.slug); setValidationError(null);
  }, [detailQuery.data, isDirty, loadedSlug, mode, selectedSlug, view]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const resetToStarterDraft = () => {
    hydratedBundleRef.current = null;
    setLoadedSlug(null); setDraft(NEW_TEMPLATE_DRAFT); setBaselineDraft(NEW_TEMPLATE_DRAFT);
  };

  const applyNavigation = (action: Exclude<PendingAction, null>) => {
    setValidationError(null);
    if (action.type === 'select') {
      const cached = queryClient.getQueryData<TemplateBundle>(adminTemplateDetailKey(action.slug));
      setView('editor'); setMode('edit'); setSelectedSlug(action.slug);
      if (cached && cached.slug === action.slug) {
        const hydrated = templateBundleToDraft(cached);
        hydratedBundleRef.current = cached;
        setLoadedSlug(cached.slug); setDraft(hydrated); setBaselineDraft(hydrated);
        return;
      }
      resetToStarterDraft();
      return;
    }
    resetToStarterDraft();
    if (action.type === 'catalog') { setView('catalog'); setSelectedSlug(null); return; }
    setView('editor'); setMode('create'); setSelectedSlug(null); clearCreateParam();
  };

  const requestNavigation = (action: Exclude<PendingAction, null>) => {
    if (action.type === 'select' && view === 'editor' && mode === 'edit' && action.slug === selectedSlug) return;
    if (action.type === 'create' && view === 'editor' && mode === 'create' && !isDirty) return;
    if (isDirty) return setPendingAction(action);
    applyNavigation(action);
  };

  const handleSave = async () => {
    setValidationError(null);
    if (mode === 'create') {
      const parsed = parseCreateTemplateDraft(draft);
      if (!parsed.ok) return setValidationError(parsed.error);
      try {
        const created = await createMutation.mutateAsync(parsed.data);
        const saved = templateBundleToDraft(created);
        hydratedBundleRef.current = created;
        setMode('edit'); setSelectedSlug(created.slug); setLoadedSlug(created.slug);
        setDraft(saved); setBaselineDraft(saved);
        toast.success(`Template "${created.name}" created.`);
      } catch (error: unknown) {
        const message = getSafeApiErrorMessage(error, 'Failed to create template.');
        setValidationError(message); toast.error(message);
      }
      return;
    }

    if (!selectedSlug) return;
    const parsed = parseUpdateTemplateDraft(draft);
    if (!parsed.ok) return setValidationError(parsed.error);
    try {
      const updated = await updateMutation.mutateAsync({ slug: selectedSlug, input: parsed.data });
      const saved = templateBundleToDraft(updated);
      hydratedBundleRef.current = updated;
      setDraft(saved); setBaselineDraft(saved); setLoadedSlug(updated.slug);
      toast.success(`Saved "${updated.name}" (v${updated.version}).`);
    } catch (error: unknown) {
      const message = getSafeApiErrorMessage(error, 'Failed to save template changes.');
      setValidationError(message); toast.error(message);
    }
  };

  const handleQuickToggleStatus = async (template: TemplateMetadata) => {
    const nextActive = !template.isActive;
    setTogglingSlug(template.slug);
    try {
      await updateMutation.mutateAsync({ slug: template.slug, input: { isActive: nextActive } });
      const currentTarget = activeTargetRef.current;
      if (currentTarget.view === 'editor' && currentTarget.mode === 'edit' && currentTarget.selectedSlug === template.slug) {
        setDraft((prev) => (prev.slug === template.slug ? { ...prev, isActive: nextActive } : prev));
        setBaselineDraft((prev) => (prev.slug === template.slug ? { ...prev, isActive: nextActive } : prev));
      }
      toast.success(nextActive ? 'Template published.' : 'Template marked inactive.');
    } catch (error: unknown) {
      toast.error(getSafeApiErrorMessage(error, 'Unable to update template status.'));
    } finally {
      setTogglingSlug((current) => (current === template.slug ? null : current));
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedSlug) return;
    const targetSlug = selectedSlug;
    const targetName = (loadedSlug === targetSlug ? draft.name : templates.find((t) => t.slug === targetSlug)?.name) || targetSlug;
    try {
      await deleteMutation.mutateAsync(targetSlug);
      setDeleteModalOpen(false); setView('catalog'); setSelectedSlug(null); setValidationError(null); resetToStarterDraft();
      toast.success(`Deleted "${targetName}".`);
    } catch (error: unknown) {
      toast.error(getSafeApiErrorMessage(error, 'Failed to delete template.'));
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const isDeleting = deleteMutation.isPending;
  const isBusy = isSaving || isDeleting;
  const isEditHydrated = mode === 'edit' && Boolean(selectedSlug) && loadedSlug === selectedSlug;
  const isDetailLoading =
    view === 'editor' && mode === 'edit' && Boolean(selectedSlug) &&
    !isEditHydrated && !(detailQuery.error && !detailQuery.isFetching);
  const hasEditorContext = mode === 'create' || isEditHydrated;
  const selectedMeta = useMemo(
    () => (mode === 'edit' && selectedSlug ? templates.find((item) => item.slug === selectedSlug) ?? null : null),
    [mode, selectedSlug, templates],
  );
  const headerSource = mode === 'edit' && !isEditHydrated
    ? { name: selectedMeta?.name ?? selectedSlug ?? 'Loading template…', slug: selectedMeta?.slug ?? selectedSlug ?? 'slug-required', version: selectedMeta?.version ?? '1.0.0', isActive: selectedMeta?.isActive ?? true }
    : { name: draft.name.trim() || (mode === 'create' ? 'New template' : 'Untitled template'), slug: draft.slug || 'slug-required', version: draft.version || '1.0.0', isActive: draft.isActive };

  const isUnsavedModalOpen = pendingAction !== null || blocker.state === 'blocked';

  const handleKeepEditing = () => {
    if (pendingAction?.type === 'create') clearCreateParam();
    setPendingAction(null);
    if (blocker.state === 'blocked') blocker.reset();
  };

  const handleDiscardAndLeave = () => {
    if (pendingAction) { const next = pendingAction; setPendingAction(null); applyNavigation(next); return; }
    if (blocker.state === 'blocked') { setDraft(baselineDraft); setValidationError(null); blocker.proceed(); }
  };

  return (
    <div className="space-y-4">
      {view === 'catalog' ? (
        <AdminTemplatesCatalog
          templates={templates} isLoading={listQuery.isLoading} error={listQuery.error}
          togglingSlug={togglingSlug} onRetry={() => void listQuery.refetch()}
          onSelectTemplate={(slug) => requestNavigation({ type: 'select', slug })}
          onCreateTemplate={() => requestNavigation({ type: 'create' })}
          onToggleStatus={(template) => void handleQuickToggleStatus(template)}
          search={catalog.search} onSearchChange={(search) => setCatalog((prev) => ({ ...prev, search }))}
          statusFilter={catalog.status} onStatusFilterChange={(status) => setCatalog((prev) => ({ ...prev, status }))}
          categoryFilter={catalog.category} onCategoryFilterChange={(category) => setCatalog((prev) => ({ ...prev, category }))}
          viewMode={catalog.viewMode} onViewModeChange={(viewMode) => setCatalog((prev) => ({ ...prev, viewMode }))}
          page={catalog.page} onPageChange={(page) => setCatalog((prev) => ({ ...prev, page }))}
        />
      ) : (
        <div className="space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface px-4 py-3 shadow-studio-xs">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <Button size="sm" variant="secondary" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => requestNavigation({ type: 'catalog' })}>
                All templates
              </Button>
              <span aria-hidden="true" className="hidden h-5 w-px bg-border sm:inline-block" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate font-display text-base font-bold tracking-[-0.015em] text-ink">{headerSource.name}</h1>
                  <Badge variant={headerSource.isActive ? 'success' : 'neutral'} dot>{headerSource.isActive ? 'Active' : 'Inactive'}</Badge>
                  {isDirty && <Badge variant="warning" dot>Unsaved changes</Badge>}
                </div>
                <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-secondary">{headerSource.slug} · v{headerSource.version}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {templates.length > 0 && (
                <div className="relative">
                  <select
                    aria-label="Switch template" value={mode === 'edit' && selectedSlug ? selectedSlug : ''} disabled={isBusy}
                    onChange={(event) => { if (event.target.value) requestNavigation({ type: 'select', slug: event.target.value }); }}
                    className="h-8 max-w-[190px] cursor-pointer appearance-none rounded-md border border-border bg-surface pl-2.5 pr-7 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong focus:border-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {mode === 'create' && <option value="" disabled>Switch template…</option>}
                    {templates.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary" />
                </div>
              )}

              {mode === 'edit' && (
                <Button size="sm" variant="ghost" disabled={isBusy} leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleteModalOpen(true)} className="!text-danger hover:!bg-danger-soft hover:!text-danger">Delete</Button>
              )}
              <Button size="sm" variant="secondary" disabled={!isDirty || isBusy} leftIcon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => { setDraft(baselineDraft); setValidationError(null); }}>Discard</Button>
              <Button size="sm" variant="primary" loading={isSaving} disabled={isDeleting || (mode === 'edit' && (!isDirty || !hasEditorContext))} leftIcon={<Save className="h-3.5 w-3.5" />} onClick={() => void handleSave()} className="!border-accent !bg-accent text-white hover:!bg-accent-hover">
                {mode === 'create' ? 'Create template' : 'Save changes'}
              </Button>
            </div>
          </header>

          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            {isDetailLoading ? (
              <EditorSkeleton />
            ) : mode === 'edit' && detailQuery.error ? (
              <div className="p-8">
                <EmptyState
                  icon={<AlertCircle className="h-5 w-5 text-danger" />}
                  title="Unable to load template bundle"
                  description={getSafeApiErrorMessage(detailQuery.error, 'The template source could not be retrieved right now.')}
                  action={<Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void detailQuery.refetch()}>Retry</Button>}
                />
              </div>
            ) : hasEditorContext ? (
              <div className="grid grid-cols-1 divide-y divide-border xl:grid-cols-[minmax(430px,1fr)_minmax(460px,1.08fr)] xl:divide-x xl:divide-y-0">
                <TemplateCodeEditor mode={mode} draft={draft} validationError={validationError} onChange={(updater) => { setValidationError(null); setDraft(updater); }} />
                <TemplateLivePreview previewKey={mode === 'create' ? 'create' : selectedSlug ?? 'edit'} html={draft.html} css={draft.css} defaultDesign={draft.defaultDesign} templateName={draft.name} />
              </div>
            ) : null}
          </div>
        </div>
      )}

      <Modal
        open={isUnsavedModalOpen} onClose={handleKeepEditing} size="sm"
        title="Unsaved template changes"
        description="Leaving this template will discard your unsaved edits to details, HTML, or CSS."
        footer={<><Button size="sm" variant="secondary" onClick={handleKeepEditing}>Keep editing</Button><Button size="sm" variant="danger" onClick={handleDiscardAndLeave}>Discard changes</Button></>}
      >
        <p className="text-xs leading-relaxed text-ink-secondary">
          Save your current draft first if you want to keep changes made to <span className="font-mono font-medium text-ink">{draft.slug || draft.name}</span>.
        </p>
      </Modal>

      <Modal
        open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} size="sm"
        title="Delete template"
        description="This permanently removes the template bundle from the catalog."
        footer={<><Button size="sm" variant="secondary" disabled={deleteMutation.isPending} onClick={() => setDeleteModalOpen(false)}>Cancel</Button><Button size="sm" variant="danger" loading={deleteMutation.isPending} onClick={() => void handleConfirmDelete()}>Delete template</Button></>}
      >
        <p className="text-xs leading-relaxed text-ink-secondary">
          Are you sure you want to delete <span className="font-semibold text-ink">{headerSource.name || selectedSlug}</span> (<span className="font-mono text-ink">{selectedSlug}</span>)? Saved CVs referencing this slug will fall back to the standard layout until switched.
        </p>
      </Modal>
    </div>
  );
}
