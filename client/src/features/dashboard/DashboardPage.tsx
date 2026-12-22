import type { CvDocument } from '@nexcv/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Cloud, FilePlus2, Loader2, LogIn, Plus, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { StudioHeader } from '../../components/layout/StudioHeader';
import { Badge, Button, EmptyState, Input } from '../../components/ui';
import { AccountQuotaStrip } from '../account/AccountQuotaStrip';
import { useAuth } from '../auth/useAuth';
import {
  createCvApi,
  deleteCvApi,
  duplicateCvApi,
  listCvsApi,
  updateCvApi,
} from '../builder/api/cvApi';
import {
  discardDeletedBuilderDraft,
  getPendingOrFailedBuilderDraftIds,
  waitForPendingBuilderSaves,
} from '../builder/hooks/useBuilderSync';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import { mergeServerDrafts, type StudioCvDraft } from '../builder/store/types';
import { CvDraftCard } from './CvDraftCard';
import { DashboardModals } from './DashboardModals';
import { GuestDraftImportBanner } from './GuestDraftImportBanner';
import { useGuestDraftImport } from './useGuestDraftImport';

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const guestImport = useGuestDraftImport(isAuthenticated, user?.id ?? null);
  const cvsQueryKey = ['cvs', user?.id ?? 'guest'] as const;

  const localDrafts = useCvBuilderStore((state) => state.drafts);
  const createDraft = useCvBuilderStore((state) => state.createDraft);
  const duplicateDraft = useCvBuilderStore((state) => state.duplicateDraft);
  const renameDraft = useCvBuilderStore((state) => state.renameDraft);
  const deleteDraft = useCvBuilderStore((state) => state.deleteDraft);
  const hydrateServerDrafts = useCvBuilderStore((state) => state.hydrateServerDrafts);
  const upsertServerDraft = useCvBuilderStore((state) => state.upsertServerDraft);
  const removeServerDraft = useCvBuilderStore((state) => state.removeServerDraft);

  const serverCvsQuery = useQuery<CvDocument[]>({
    queryKey: cvsQueryKey,
    queryFn: async ({ signal }) => {
      await waitForPendingBuilderSaves(user?.id ?? null);
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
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
      void queryClient.refetchQueries(
        { queryKey: ['cvs', user?.id ?? 'guest'] },
        { cancelRefetch: false },
      );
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

  const createMutation = useMutation({
    mutationFn: (title: string) => createCvApi({ title, templateSlug: null }),
    onSuccess: (doc) => {
      upsertServerDraft(doc, true);
      void queryClient.invalidateQueries({ queryKey: ['cvs'] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateCvApi,
    onSuccess: (doc) => {
      upsertServerDraft(doc, false);
      void queryClient.invalidateQueries({ queryKey: ['cvs'] });
    },
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => updateCvApi(id, { title }),
    onSuccess: (doc) => {
      upsertServerDraft(doc, false);
      void queryClient.invalidateQueries({ queryKey: ['cvs'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCvApi,
    onMutate: async (id: string) => {
      discardDeletedBuilderDraft(id);
      await queryClient.cancelQueries({ queryKey: ['cvs'] });
    },
    onSuccess: (_res, id) => {
      discardDeletedBuilderDraft(id);
      removeServerDraft(id);
      queryClient.setQueryData<CvDocument[]>(cvsQueryKey, (cur) =>
        Array.isArray(cur) ? cur.filter((doc) => doc.id !== id) : cur,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['cvs'] });
    },
  });

  const drafts: StudioCvDraft[] = useMemo(() => {
    if (isAuthenticated) {
      const preserveDraftIds = getPendingOrFailedBuilderDraftIds(user?.id ?? null);
      return mergeServerDrafts(localDrafts, serverCvsQuery.data ?? [], {
        preserveDraftIds,
      }).merged;
    }
    return localDrafts.filter((draft) => !draft.isServerBacked);
  }, [isAuthenticated, user?.id, serverCvsQuery.data, localDrafts]);

  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [renameTarget, setRenameTarget] = useState<StudioCvDraft | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudioCvDraft | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const filteredDrafts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return drafts;
    return drafts.filter(
      (draft) =>
        draft.title.toLowerCase().includes(trimmed) ||
        draft.content.personal.fullName.toLowerCase().includes(trimmed) ||
        draft.content.personal.headline.toLowerCase().includes(trimmed),
    );
  }, [drafts, query]);

  const handleCreate = async () => {
    const title = newTitle.trim() || 'Untitled Resume';
    if (isAuthenticated) {
      try {
        const created = await createMutation.mutateAsync(title);
        setNewTitle('');
        setCreateOpen(false);
        toast.success('Resume created in MongoDB.');
        navigate(`/builder/${created.id}`);
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : 'Unable to create resume.');
      }
      return;
    }

    const id = createDraft(title);
    setNewTitle('');
    setCreateOpen(false);
    toast.success('Local draft created.');
    navigate(`/builder/${id}`);
  };

  const handleDuplicate = async (id: string) => {
    if (isAuthenticated) {
      try {
        await duplicateMutation.mutateAsync(id);
        toast.success('Resume duplicated.');
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : 'Unable to duplicate resume.');
      }
      return;
    }
    duplicateDraft(id);
    toast.success('Resume duplicated.');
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
    if (isAuthenticated) {
      try {
        await renameMutation.mutateAsync({ id: renameTarget.id, title: trimmed });
        setRenameTarget(null);
        toast.success('Resume renamed.');
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : 'Unable to rename resume.');
      }
      return;
    }
    renameDraft(renameTarget.id, trimmed);
    setRenameTarget(null);
    toast.success('Resume renamed.');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    if (isAuthenticated) {
      try {
        await deleteMutation.mutateAsync(deleteTarget.id);
        setDeleteTarget(null);
        toast.success('Resume deleted.');
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : 'Unable to delete resume.');
      }
      return;
    }
    deleteDraft(deleteTarget.id);
    setDeleteTarget(null);
    toast.success('Resume deleted.');
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StudioHeader
        accountModalOpen={accountModalOpen}
        onAccountModalOpenChange={setAccountModalOpen}
      />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink">My resumes</h1>
              <Badge variant="neutral" mono>
                {drafts.length}
              </Badge>
              {isAuthenticated && (
                <Badge variant={serverCvsQuery.isError ? 'warning' : 'success'} className="gap-1">
                  <Cloud className="h-3 w-3" aria-hidden="true" />
                  <span>{serverCvsQuery.isError ? 'Sync unavailable' : 'MongoDB synced'}</span>
                </Badge>
              )}
            </div>
            <p className="text-sm text-ink-secondary">
              {isAuthenticated && user
                ? `Signed in as ${user.name}. Your resumes save automatically to MongoDB.`
                : 'Working in local draft mode. Sign in to sync resumes across devices in MongoDB.'}
            </p>
          </div>

          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            New resume
          </Button>
        </div>

        {isAuthenticated ? (
          <>
            <AccountQuotaStrip onOpenSettings={() => setAccountModalOpen(true)} />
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
          <div className="mt-5 flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-secondary">
              Your drafts are currently stored in browser storage only. Sign in or create a free
              account to persist resumes in MongoDB.
            </p>
            <Link
              to="/login"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-canvas px-3 text-xs font-medium text-ink hover:border-border-strong"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign in to sync</span>
            </Link>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            aria-label="Search resumes"
            placeholder="Search by title, name, or headline..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leftAddon={<Search className="h-4 w-4" />}
            containerClassName="w-full sm:max-w-sm"
          />
          <span className="font-mono text-xs text-ink-muted">
            Showing {filteredDrafts.length} of {drafts.length}
          </span>
        </div>

        <section className="mt-6">
          {isAuthenticated && serverCvsQuery.isLoading && drafts.length === 0 ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-border bg-surface py-16 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Loading your resumes from MongoDB...</span>
            </div>
          ) : isAuthenticated && serverCvsQuery.isError ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5 text-danger" />}
              title="Unable to load resumes"
              description={
                serverCvsQuery.error instanceof Error
                  ? serverCvsQuery.error.message
                  : 'Check your MongoDB connection and try again.'
              }
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => void serverCvsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : filteredDrafts.length === 0 ? (
            <EmptyState
              icon={<FilePlus2 className="h-5 w-5" />}
              title={drafts.length === 0 ? 'No resumes yet' : 'No matching resumes'}
              description={
                drafts.length === 0
                  ? 'Create your first structured resume to start building in the live studio.'
                  : 'Try a different search term or start a new structured resume.'
              }
              action={
                <Button
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setCreateOpen(true)}
                >
                  New resume
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDrafts.map((draft) => (
                <CvDraftCard
                  key={draft.id}
                  draft={draft}
                  onDuplicate={(id) => void handleDuplicate(id)}
                  onRename={openRenameModal}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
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
