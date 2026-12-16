import { FilePlus2, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { StudioHeader } from '../../components/layout/StudioHeader';
import { Badge, Button, EmptyState, Input, Modal } from '../../components/ui';
import { useCvBuilderStore } from '../builder/store/cvBuilderStore';
import type { StudioCvDraft } from '../builder/store/types';
import { CvDraftCard } from './CvDraftCard';

export function DashboardPage() {
  const navigate = useNavigate();
  const drafts = useCvBuilderStore((state) => state.drafts);
  const createDraft = useCvBuilderStore((state) => state.createDraft);
  const duplicateDraft = useCvBuilderStore((state) => state.duplicateDraft);
  const renameDraft = useCvBuilderStore((state) => state.renameDraft);
  const deleteDraft = useCvBuilderStore((state) => state.deleteDraft);

  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [renameTarget, setRenameTarget] = useState<StudioCvDraft | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudioCvDraft | null>(null);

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

  const handleCreate = () => {
    const id = createDraft(newTitle.trim() || 'Untitled Resume');
    setNewTitle('');
    setCreateOpen(false);
    toast.success('Resume draft created.');
    navigate(`/builder/${id}`);
  };

  const handleDuplicate = (id: string) => {
    duplicateDraft(id);
    toast.success('Resume duplicated.');
  };

  const openRenameModal = (draft: StudioCvDraft) => {
    setRenameTarget(draft);
    setRenameValue(draft.title);
  };

  const handleRenameSubmit = () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      toast.error('Enter a resume title.');
      return;
    }
    renameDraft(renameTarget.id, trimmed);
    setRenameTarget(null);
    toast.success('Resume renamed.');
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    deleteDraft(deleteTarget.id);
    setDeleteTarget(null);
    toast.success('Resume deleted.');
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StudioHeader />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink">My resumes</h1>
              <Badge variant="neutral" mono>
                {drafts.length}
              </Badge>
            </div>
            <p className="text-sm text-ink-secondary">
              Create, tailor, and organize resumes per role. Drafts sync to MongoDB once Phase 2
              accounts connect.
            </p>
          </div>

          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            New resume
          </Button>
        </div>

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
          {filteredDrafts.length === 0 ? (
            <EmptyState
              icon={<FilePlus2 className="h-5 w-5" />}
              title="No matching resumes"
              description="Try a different search term or start a new structured resume."
              action={
                <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setCreateOpen(true)}>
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
                  onDuplicate={handleDuplicate}
                  onRename={openRenameModal}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New resume"
        description="Give this draft a clear role label so you can track tailored versions."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleCreate}>
              Create and open
            </Button>
          </>
        }
      >
        <Input
          label="Resume title"
          placeholder="e.g. Full-Stack Engineer — 2026"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          maxLength={160}
          autoFocus
        />
      </Modal>

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename resume"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleRenameSubmit}>
              Save name
            </Button>
          </>
        }
      >
        <Input
          label="Resume title"
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          maxLength={160}
          autoFocus
        />
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete resume"
        description={`Delete "${deleteTarget?.title ?? ''}" from local drafts? This cannot be undone.`}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleDeleteConfirm}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-secondary">
          If this is your last remaining draft, the workspace will initialize a fresh blank resume
          automatically.
        </p>
      </Modal>
    </div>
  );
}
