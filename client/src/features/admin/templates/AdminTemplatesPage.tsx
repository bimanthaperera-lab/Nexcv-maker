import type { AdminTemplateStatusFilter, TemplateMetadata } from '@nexcv/shared';
import { AlertCircle, FileCode2, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useBlocker } from 'react-router-dom';
import { Badge, Button, EmptyState, Modal } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import {
  useAdminTemplateDetail, useAdminTemplates,
  useCreateAdminTemplate, useDeleteAdminTemplate, useUpdateAdminTemplate,
} from '../api/adminTemplatesApi';
import {
  NEW_TEMPLATE_DRAFT, parseCreateTemplateDraft, parseUpdateTemplateDraft,
  templateBundleToDraft, type TemplateDraftForm,
} from './sampleCvData';
import { TemplateCodeEditor } from './TemplateCodeEditor';
import { TemplateLivePreview } from './TemplateLivePreview';

type PendingAction = { type: 'select'; slug: string } | { type: 'create' } | null;

const STATUS_FILTERS: ReadonlyArray<{ value: AdminTemplateStatusFilter; label: string }> = [
  { value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' },
];

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : fallback;
}

function EditorSkeleton() {
  return (
    <div role="status" aria-label="Loading template editor" className="space-y-4 p-5">
      <div className="h-5 w-48 animate-pulse rounded bg-surface-subtle" />
      <div className="grid grid-cols-2 gap-4 pt-2">
        <div className="h-9 animate-pulse rounded-lg bg-surface-subtle" />
        <div className="h-9 animate-pulse rounded-lg bg-surface-subtle" />
      </div>
      <div className="h-20 animate-pulse rounded-lg bg-surface-subtle" />
      <div className="h-64 animate-pulse rounded-lg bg-surface-subtle" />
    </div>
  );
}

function CatalogRow({
  item, isSelected, isToggling, onSelect, onToggleStatus,
}: {
  item: TemplateMetadata; isSelected: boolean; isToggling: boolean;
  onSelect: () => void; onToggleStatus: () => void;
}) {
  return (
    <div className={cn('border-l-2 px-3.5 py-2.5 transition-colors', isSelected ? 'border-accent bg-accent-soft/45' : 'border-transparent hover:bg-canvas/80')}>
      <button type="button" aria-current={isSelected ? 'true' : undefined} onClick={onSelect} className="block w-full text-left cursor-pointer focus:outline-none focus-visible:underline">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink">{item.name}</p>
            <p className="truncate font-mono text-[11px] text-ink-secondary">{item.slug}</p>
          </div>
          <Badge variant="neutral" mono className="shrink-0 px-1.5 py-0 text-[10px]">v{item.version}</Badge>
        </div>
      </button>
      <div className="mt-2 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <Badge variant="neutral" className="px-1.5 py-0 text-[10px]">{item.category}</Badge>
          <Badge variant={item.tier === 'pro' ? 'accent' : 'neutral'} className="px-1.5 py-0 text-[10px]">{item.tier}</Badge>
        </div>
        <button
          type="button" disabled={isToggling} onClick={onToggleStatus}
          aria-label={item.isActive ? `Deactivate ${item.name}` : `Activate ${item.name}`}
          className={cn(
            'rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer disabled:opacity-50',
            item.isActive ? 'border-success/30 bg-success-soft text-success hover:border-success/50' : 'border-border bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink',
          )}
        >
          {isToggling ? '...' : item.isActive ? 'Active' : 'Inactive'}
        </button>
      </div>
    </div>
  );
}

export function AdminTemplatesPage() {
  const [statusFilter, setStatusFilter] = useState<AdminTemplateStatusFilter>('all');
  const [mode, setMode] = useState<'edit' | 'create'>('edit');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [draft, setDraft] = useState<TemplateDraftForm>(NEW_TEMPLATE_DRAFT);
  const [baselineDraft, setBaselineDraft] = useState<TemplateDraftForm>(NEW_TEMPLATE_DRAFT);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  const listQuery = useAdminTemplates(statusFilter);
  const detailQuery = useAdminTemplateDetail(mode === 'edit' ? selectedSlug : null);
  const createMutation = useCreateAdminTemplate();
  const updateMutation = useUpdateAdminTemplate();
  const deleteMutation = useDeleteAdminTemplate();

  const templates = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(baselineDraft), [baselineDraft, draft]);

  const activeTargetRef = useRef({ mode, selectedSlug });
  activeTargetRef.current = { mode, selectedSlug };

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (mode !== 'edit' || listQuery.isLoading || isDirty) return;
    if (templates.length === 0) {
      if (selectedSlug !== null) { setSelectedSlug(null); setLoadedSlug(null); }
      return;
    }
    if (!selectedSlug || !templates.some((item) => item.slug === selectedSlug)) {
      setSelectedSlug(templates[0]?.slug ?? null);
    }
  }, [isDirty, listQuery.isLoading, mode, selectedSlug, templates]);

  useEffect(() => {
    if (mode !== 'edit' || !detailQuery.data || detailQuery.data.slug !== selectedSlug) return;
    if (loadedSlug === detailQuery.data.slug && isDirty) return;
    const hydrated = templateBundleToDraft(detailQuery.data);
    setDraft(hydrated); setBaselineDraft(hydrated); setLoadedSlug(detailQuery.data.slug); setValidationError(null);
  }, [detailQuery.data, isDirty, loadedSlug, mode, selectedSlug]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const applyNavigation = (action: Exclude<PendingAction, null>) => {
    setValidationError(null);
    if (action.type === 'create') {
      setMode('create'); setSelectedSlug(null); setLoadedSlug(null);
      setDraft(NEW_TEMPLATE_DRAFT); setBaselineDraft(NEW_TEMPLATE_DRAFT);
      return;
    }
    setMode('edit'); setSelectedSlug(action.slug); setLoadedSlug(null);
    setDraft(NEW_TEMPLATE_DRAFT); setBaselineDraft(NEW_TEMPLATE_DRAFT);
  };

  const requestNavigation = (action: Exclude<PendingAction, null>) => {
    if (action.type === 'select' && mode === 'edit' && action.slug === selectedSlug) return;
    if (action.type === 'create' && mode === 'create' && !isDirty) return;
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
        setMode('edit'); setSelectedSlug(created.slug); setLoadedSlug(created.slug);
        setDraft(saved); setBaselineDraft(saved);
        toast.success(`Template "${created.name}" created.`);
      } catch (error: unknown) {
        const message = getErrorMessage(error, 'Failed to create template.');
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
      setDraft(saved); setBaselineDraft(saved); setLoadedSlug(updated.slug);
      toast.success(`Saved "${updated.name}" (v${updated.version}).`);
    } catch (error: unknown) {
      const message = getErrorMessage(error, 'Failed to save template changes.');
      setValidationError(message); toast.error(message);
    }
  };

  const handleQuickToggleStatus = async (template: TemplateMetadata) => {
    const nextActive = !template.isActive;
    setTogglingSlug(template.slug);
    try {
      await updateMutation.mutateAsync({ slug: template.slug, input: { isActive: nextActive } });
      if (activeTargetRef.current.mode === 'edit' && activeTargetRef.current.selectedSlug === template.slug) {
        setDraft((prev) => (prev.slug === template.slug ? { ...prev, isActive: nextActive } : prev));
        setBaselineDraft((prev) => (prev.slug === template.slug ? { ...prev, isActive: nextActive } : prev));
      }
      toast.success(nextActive ? 'Template published.' : 'Template marked inactive.');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Unable to update template status.'));
    } finally {
      setTogglingSlug((current) => (current === template.slug ? null : current));
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedSlug) return;
    const targetSlug = selectedSlug;
    const targetName = draft.name || targetSlug;
    try {
      await deleteMutation.mutateAsync(targetSlug);
      setDeleteModalOpen(false); setLoadedSlug(null); setValidationError(null);
      const remaining = templates.filter((item) => item.slug !== targetSlug);
      setSelectedSlug(remaining[0]?.slug ?? null);
      setDraft(NEW_TEMPLATE_DRAFT); setBaselineDraft(NEW_TEMPLATE_DRAFT);
      toast.success(`Deleted "${targetName}".`);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Failed to delete template.'));
    }
  };

  const activeCount = templates.filter((item) => item.isActive).length;
  const isDetailLoading =
    mode === 'edit' && Boolean(selectedSlug) &&
    (detailQuery.isLoading || (detailQuery.isFetching && loadedSlug !== selectedSlug));
  const hasEditorContext =
    mode === 'create' || (mode === 'edit' && Boolean(selectedSlug) && Boolean(detailQuery.data));

  const isUnsavedModalOpen = pendingAction !== null || blocker.state === 'blocked';

  const handleKeepEditing = () => {
    setPendingAction(null);
    if (blocker.state === 'blocked') {
      blocker.reset();
    }
  };

  const handleDiscardAndLeave = () => {
    if (pendingAction) {
      const next = pendingAction;
      setPendingAction(null);
      applyNavigation(next);
      return;
    }
    if (blocker.state === 'blocked') {
      setDraft(baselineDraft);
      setValidationError(null);
      blocker.proceed();
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink">Template Studio</h1>
          <p className="text-sm text-ink-secondary">
            Author Mustache HTML/CSS templates, manage semantic versions, and proof A4 layouts live.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <span className="font-mono tabular-nums text-ink">{templates.length}</span>
          <span>in view</span>
          <span aria-hidden="true" className="text-border-strong">/</span>
          <span className="font-mono tabular-nums text-success">{activeCount}</span>
          <span>active</span>
        </div>
      </header>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex flex-col lg:flex-row">
          <aside aria-label="Template catalog" className="flex flex-col border-b border-border bg-surface lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
            <div className="space-y-3 border-b border-border p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-ink">Catalog</h2>
                <Button size="sm" variant="primary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => requestNavigation({ type: 'create' })} className="h-7 px-2.5 text-xs">
                  New template
                </Button>
              </div>
              <div role="group" aria-label="Filter templates by status" className="grid grid-cols-3 gap-1 rounded-md border border-border bg-canvas p-0.5">
                {STATUS_FILTERS.map((filter) => (
                  <button
                    key={filter.value} type="button" aria-pressed={statusFilter === filter.value}
                    onClick={() => setStatusFilter(filter.value)}
                    className={cn(
                      'rounded py-1 text-[11px] font-medium transition-colors cursor-pointer',
                      statusFilter === filter.value ? 'bg-surface text-ink shadow-studio-xs' : 'text-ink-secondary hover:text-ink',
                    )}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 flex-1 divide-y divide-border overflow-y-auto lg:max-h-[680px]">
              {listQuery.isLoading ? (
                <div className="space-y-2 p-3.5" role="status" aria-label="Loading templates">
                  {[0, 1, 2, 3].map((row) => <div key={row} className="h-14 animate-pulse rounded bg-surface-subtle" />)}
                </div>
              ) : listQuery.error ? (
                <div className="p-4 text-center">
                  <AlertCircle className="mx-auto h-4 w-4 text-danger" aria-hidden="true" />
                  <p className="mt-2 text-xs text-ink-secondary">{getErrorMessage(listQuery.error, 'Unable to load templates.')}</p>
                  <Button size="sm" variant="secondary" className="mt-3" leftIcon={<RefreshCw className="h-3 w-3" />} onClick={() => void listQuery.refetch()}>Retry</Button>
                </div>
              ) : templates.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-medium text-ink">No templates found</p>
                  <p className="mt-1 text-[11px] text-ink-secondary">Create a new template or switch the status filter.</p>
                </div>
              ) : (
                templates.map((item) => (
                  <CatalogRow
                    key={item.slug} item={item}
                    isSelected={mode === 'edit' && selectedSlug === item.slug}
                    isToggling={togglingSlug === item.slug}
                    onSelect={() => requestNavigation({ type: 'select', slug: item.slug })}
                    onToggleStatus={() => void handleQuickToggleStatus(item)}
                  />
                ))
              )}
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            {isDetailLoading ? (
              <EditorSkeleton />
            ) : mode === 'edit' && detailQuery.error ? (
              <div className="p-8">
                <EmptyState
                  icon={<AlertCircle className="h-5 w-5 text-danger" />}
                  title="Unable to load template bundle"
                  description={getErrorMessage(detailQuery.error, 'The template source could not be retrieved.')}
                  action={<Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void detailQuery.refetch()}>Retry</Button>}
                />
              </div>
            ) : !hasEditorContext ? (
              <div className="p-8">
                <EmptyState
                  icon={<FileCode2 className="h-5 w-5" />}
                  title="No template selected"
                  description="Create your first ATS-friendly resume template or pick one from the catalog rail to start editing."
                  action={<Button size="sm" variant="primary" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => requestNavigation({ type: 'create' })}>Create template</Button>}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 divide-y divide-border xl:grid-cols-[minmax(0,1fr)_360px] xl:divide-x xl:divide-y-0">
                <TemplateCodeEditor
                  mode={mode} draft={draft} isDirty={isDirty}
                  isSaving={createMutation.isPending || updateMutation.isPending}
                  isDeleting={deleteMutation.isPending} validationError={validationError}
                  onChange={(updater) => { setValidationError(null); setDraft(updater); }}
                  onSave={() => void handleSave()}
                  onDiscard={() => { setDraft(baselineDraft); setValidationError(null); }}
                  onRequestDelete={() => setDeleteModalOpen(true)}
                />
                <TemplateLivePreview html={draft.html} css={draft.css} defaultDesign={draft.defaultDesign} templateName={draft.name} />
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={isUnsavedModalOpen} onClose={handleKeepEditing} size="sm"
        title="Unsaved template changes"
        description="Leaving this template will discard your unsaved edits to details, HTML, or CSS."
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={handleKeepEditing}>Keep editing</Button>
            <Button size="sm" variant="danger" onClick={handleDiscardAndLeave}>
              Discard changes
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-ink-secondary">
          Save your current draft first if you want to keep changes made to{' '}
          <span className="font-mono font-medium text-ink">{draft.slug || draft.name}</span>.
        </p>
      </Modal>

      <Modal
        open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} size="sm"
        title="Delete template"
        description="This permanently removes the template bundle from the catalog."
        footer={
          <>
            <Button size="sm" variant="secondary" disabled={deleteMutation.isPending} onClick={() => setDeleteModalOpen(false)}>Cancel</Button>
            <Button size="sm" variant="danger" loading={deleteMutation.isPending} onClick={() => void handleConfirmDelete()}>Delete template</Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-ink-secondary">
          Are you sure you want to delete <span className="font-semibold text-ink">{draft.name || selectedSlug}</span> (
          <span className="font-mono text-ink">{selectedSlug}</span>)? Saved CVs referencing this slug will fall back to the studio wireframe until switched.
        </p>
      </Modal>
    </div>
  );
}
