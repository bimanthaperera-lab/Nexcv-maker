import type { CvDocument } from '@nexcv/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, FilePlus2, Loader2, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { StudioHeader } from '../../components/layout/StudioHeader';
import { Button, EmptyState } from '../../components/ui';
import { getSafeApiErrorMessage } from '../../lib/apiClient';
import { AccountQuotaStrip } from '../account/AccountQuotaStrip';
import { useAuth } from '../auth/useAuth';
import { createCvApi, deleteCvApi, duplicateCvApi, listCvsApi, updateCvApi } from '../builder/api/cvApi';
import { discardDeletedBuilderDraft, getPendingOrFailedBuilderDraftIds, waitForPendingBuilderSaves } from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { getDraftCompletionPercent } from '../builder/store/sectionMeta';
import { mergeServerDrafts, type StudioCvDraft } from '../builder/store/types';
import { CvDraftCard, formatTemplateLabel } from './CvDraftCard';
import { DashboardModals } from './DashboardModals';
import {
  DASHBOARD_PAGE_SIZE,
  DashboardPagination,
  formatShowingLabel,
  paginateItems,
} from './DashboardPagination';
import {
  DashboardGuestSyncBanner,
  DashboardHeader,
  DashboardToolbar,
  getDashboardLayoutClassName,
  readDashboardViewMode,
  writeDashboardViewMode,
  type DashboardSort,
  type DashboardViewMode,
} from './DashboardToolbar';
import { GuestDraftImportBanner } from './GuestDraftImportBanner';
import { useGuestDraftImport } from './useGuestDraftImport';

const parseTimestamp = (value: string): number => {
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
};

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const guestImport = useGuestDraftImport(isAuthenticated, user?.id ?? null);
  const cvsQueryKey = ['cvs', user?.id ?? 'guest'] as const;

  const localDrafts = useCvBuilderStore((s) => s.drafts);
  const hydrateServerDrafts = useCvBuilderStore((s) => s.hydrateServerDrafts);

  const serverCvsQuery = useQuery<CvDocument[]>({
    queryKey: cvsQueryKey,
    queryFn: async ({ signal }) => {
      await waitForPendingBuilderSaves(user?.id ?? null);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return listCvsApi(signal);
    },
    enabled: isAuthenticated,
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    const handleFocus = () => {
      void queryClient.refetchQueries({ queryKey: ['cvs', user?.id ?? 'guest'] }, { cancelRefetch: false });
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isAuthenticated, user?.id, queryClient]);

  useEffect(() => {
    if (isAuthenticated && serverCvsQuery.data) {
      const preserveDraftIds = getPendingOrFailedBuilderDraftIds(user?.id ?? null);
      hydrateServerDrafts(serverCvsQuery.data, { preserveDraftIds });
    }
  }, [isAuthenticated, user?.id, serverCvsQuery.data, hydrateServerDrafts]);

  const invalidateCvs = () => void queryClient.invalidateQueries({ queryKey: ['cvs'] });
  const syncDoc = (doc: CvDocument, activate = false) => {
    useCvBuilderStore.getState().upsertServerDraft(doc, activate);
    invalidateCvs();
  };

  const createMutation = useMutation({
    mutationFn: (title: string) => createCvApi({ title, templateSlug: null }),
    onSuccess: (doc) => syncDoc(doc, true),
  });
  const duplicateMutation = useMutation({ mutationFn: duplicateCvApi, onSuccess: (doc) => syncDoc(doc) });
  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => updateCvApi(id, { title }),
    onSuccess: (doc) => syncDoc(doc),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteCvApi,
    onMutate: async (id: string) => {
      discardDeletedBuilderDraft(id);
      await queryClient.cancelQueries({ queryKey: ['cvs'] });
    },
    onSuccess: (_res, id) => {
      discardDeletedBuilderDraft(id);
      useCvBuilderStore.getState().removeServerDraft(id);
      queryClient.setQueryData<CvDocument[]>(cvsQueryKey, (cur) =>
        Array.isArray(cur) ? cur.filter((doc) => doc.id !== id) : cur,
      );
    },
    onSettled: invalidateCvs,
  });

  const drafts: StudioCvDraft[] = useMemo(() => {
    if (isAuthenticated) {
      const preserveDraftIds = getPendingOrFailedBuilderDraftIds(user?.id ?? null);
      return mergeServerDrafts(localDrafts, serverCvsQuery.data ?? [], { preserveDraftIds }).merged;
    }
    return localDrafts.filter((draft) => !draft.isServerBacked);
  }, [isAuthenticated, user?.id, serverCvsQuery.data, localDrafts]);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<DashboardSort>('updated');
  const [viewMode, setViewMode] = useState<DashboardViewMode>(readDashboardViewMode);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [renameTarget, setRenameTarget] = useState<StudioCvDraft | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudioCvDraft | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const filteredDrafts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const matched = !trimmed
      ? drafts
      : drafts.filter(
          (draft) =>
            draft.title.toLowerCase().includes(trimmed) ||
            draft.content.personal.fullName.toLowerCase().includes(trimmed) ||
            draft.content.personal.headline.toLowerCase().includes(trimmed) ||
            formatTemplateLabel(draft.templateSlug).toLowerCase().includes(trimmed),
        );

    if (sortBy === 'completeness') {
      return [...matched].sort(
        (a, b) => getDraftCompletionPercent(b.content) - getDraftCompletionPercent(a.content),
      );
    }
    if (sortBy === 'title') {
      return [...matched].sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...matched].sort((a, b) => parseTimestamp(b.updatedAt) - parseTimestamp(a.updatedAt));
  }, [drafts, query, sortBy]);

  const { safePage, totalPages, rangeStart, rangeEnd, pageItems } = paginateItems(
    filteredDrafts,
    page,
    DASHBOARD_PAGE_SIZE,
  );

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setPage(1);
  };

  const handleSortChange = (nextSort: DashboardSort) => {
    setSortBy(nextSort);
    setPage(1);
  };

  const handleViewModeChange = (nextMode: DashboardViewMode) => {
    setViewMode(nextMode);
    writeDashboardViewMode(nextMode);
  };

  const showingLabel = formatShowingLabel(
    filteredDrafts.length,
    drafts.length,
    rangeStart,
    rangeEnd,
    totalPages,
  );

  const runSafe = async (fn: () => Promise<void>, fallback: string) => {
    try {
      await fn();
    } catch (error: unknown) {
      toast.error(getSafeApiErrorMessage(error, fallback));
    }
  };

  const handleCreate = async () => {
    const title = newTitle.trim() || 'Untitled Resume';
    if (!isAuthenticated) {
      const id = useCvBuilderStore.getState().createDraft(title);
      setNewTitle('');
      setCreateOpen(false);
      toast.success('Local draft created.');
      navigate(`/builder/${id}`);
      return;
    }
    await runSafe(async () => {
      const created = await createMutation.mutateAsync(title);
      setNewTitle('');
      setCreateOpen(false);
      toast.success('Resume created.');
      navigate(`/builder/${created.id}`);
    }, 'Unable to create resume.');
  };

  const handleDuplicate = async (id: string) => {
    if (!isAuthenticated) {
      useCvBuilderStore.getState().duplicateDraft(id);
      toast.success('Resume duplicated.');
      return;
    }
    await runSafe(async () => {
      await duplicateMutation.mutateAsync(id);
      toast.success('Resume duplicated.');
    }, 'Unable to duplicate resume.');
  };

  const openRenameModal = (draft: StudioCvDraft) => {
    setRenameTarget(draft);
    setRenameValue(draft.title);
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      toast.error('Enter a resume title.');
      return;
    }
    if (!isAuthenticated) {
      useCvBuilderStore.getState().renameDraft(renameTarget.id, trimmed);
      setRenameTarget(null);
      toast.success('Resume renamed.');
      return;
    }
    await runSafe(async () => {
      await renameMutation.mutateAsync({ id: renameTarget.id, title: trimmed });
      setRenameTarget(null);
      toast.success('Resume renamed.');
    }, 'Unable to rename resume.');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    if (!isAuthenticated) {
      useCvBuilderStore.getState().deleteDraft(deleteTarget.id);
      setDeleteTarget(null);
      toast.success('Resume deleted.');
      return;
    }
    await runSafe(async () => {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success('Resume deleted.');
    }, 'Unable to delete resume.');
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StudioHeader
        accountModalOpen={accountModalOpen}
        onAccountModalOpenChange={setAccountModalOpen}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <DashboardHeader
          draftsCount={drafts.length}
          isAuthenticated={isAuthenticated}
          userName={user?.name ?? null}
          isSyncError={serverCvsQuery.isError}
          onOpenSettings={() => setAccountModalOpen(true)}
          onOpenCreate={() => setCreateOpen(true)}
        />

        {isAuthenticated ? (
          <>
            <AccountQuotaStrip />
            <GuestDraftImportBanner
              drafts={guestImport.pendingDrafts}
              isImporting={guestImport.isImporting}
              progress={guestImport.progress}
              error={guestImport.error}
              onImport={() => void guestImport.importDrafts()}
              onDiscard={guestImport.discardDrafts}
            />
          </>
        ) : (
          <DashboardGuestSyncBanner />
        )}

        <DashboardToolbar
          query={query}
          sortBy={sortBy}
          showingLabel={showingLabel}
          viewMode={viewMode}
          onQueryChange={handleQueryChange}
          onSortChange={handleSortChange}
          onViewModeChange={handleViewModeChange}
        />

        <section aria-label="Saved resumes" className="mt-6">
          {isAuthenticated && serverCvsQuery.isLoading && drafts.length === 0 ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-surface py-16 text-sm text-ink-secondary shadow-studio-xs">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Loading your resumes...</span>
            </div>
          ) : isAuthenticated && serverCvsQuery.isError ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5 text-danger" />}
              title="Unable to load resumes"
              description={getSafeApiErrorMessage(serverCvsQuery.error, 'Check your connection and try again.')}
              className="rounded-2xl bg-surface py-14"
              action={
                <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void serverCvsQuery.refetch()} className="rounded-xl">
                  Retry
                </Button>
              }
            />
          ) : filteredDrafts.length === 0 ? (
            <EmptyState
              icon={<FilePlus2 className="h-5 w-5 text-accent" />}
              title={drafts.length === 0 ? 'No resumes yet' : 'No matching resumes'}
              description={
                drafts.length === 0
                  ? 'Create your first resume to open the live A4 studio and switch layouts anytime.'
                  : 'Try clearing your search or create a new resume.'
              }
              className="rounded-2xl bg-surface py-14"
              action={
                <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setCreateOpen(true)} className="rounded-xl">
                  New resume
                </Button>
              }
            />
          ) : (
            <>
              <div className={getDashboardLayoutClassName(viewMode, totalPages > 1)}>
                {pageItems.map((draft) => (
                  <CvDraftCard
                    key={draft.id}
                    draft={draft}
                    viewMode={viewMode}
                    onDuplicate={(id) => void handleDuplicate(id)}
                    onRename={openRenameModal}
                    onDelete={setDeleteTarget}
                  />
                ))}
              </div>
              <DashboardPagination
                currentPage={safePage}
                totalPages={totalPages}
                totalItems={filteredDrafts.length}
                rangeStart={rangeStart}
                rangeEnd={rangeEnd}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
      </main>

      <DashboardModals
        isAuthenticated={isAuthenticated}
        createOpen={createOpen}
        newTitle={newTitle}
        createLoading={createMutation.isPending}
        onNewTitleChange={setNewTitle}
        onCreateClose={() => setCreateOpen(false)}
        onCreateSubmit={() => void handleCreate()}
        renameTarget={renameTarget}
        renameValue={renameValue}
        renameLoading={renameMutation.isPending}
        onRenameValueChange={setRenameValue}
        onRenameClose={() => setRenameTarget(null)}
        onRenameSubmit={() => void handleRenameSubmit()}
        deleteTarget={deleteTarget}
        deleteLoading={deleteMutation.isPending}
        onDeleteClose={() => setDeleteTarget(null)}
        onDeleteConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  );
}
