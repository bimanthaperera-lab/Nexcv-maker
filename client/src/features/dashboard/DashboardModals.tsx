import { Button, Input, Modal } from '../../components/ui';
import type { StudioCvDraft } from '../builder/store/types';

export interface DashboardModalsProps {
  isAuthenticated: boolean;
  createOpen: boolean;
  newTitle: string;
  createLoading: boolean;
  onNewTitleChange: (value: string) => void;
  onCreateClose: () => void;
  onCreateSubmit: () => void;

  renameTarget: StudioCvDraft | null;
  renameValue: string;
  renameLoading: boolean;
  onRenameValueChange: (value: string) => void;
  onRenameClose: () => void;
  onRenameSubmit: () => void;

  deleteTarget: StudioCvDraft | null;
  deleteLoading: boolean;
  onDeleteClose: () => void;
  onDeleteConfirm: () => void;
}

export function DashboardModals({
  isAuthenticated,
  createOpen,
  newTitle,
  createLoading,
  onNewTitleChange,
  onCreateClose,
  onCreateSubmit,
  renameTarget,
  renameValue,
  renameLoading,
  onRenameValueChange,
  onRenameClose,
  onRenameSubmit,
  deleteTarget,
  deleteLoading,
  onDeleteClose,
  onDeleteConfirm,
}: DashboardModalsProps) {
  return (
    <>
      <Modal
        open={createOpen}
        onClose={onCreateClose}
        title="New resume"
        description="Give this resume a clear role label so you can track tailored versions."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={onCreateClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" loading={createLoading} onClick={onCreateSubmit}>
              Create and open
            </Button>
          </>
        }
      >
        <Input
          label="Resume title"
          placeholder="e.g. Full-Stack Engineer — 2026"
          value={newTitle}
          onChange={(e) => onNewTitleChange(e.target.value)}
          maxLength={160}
          autoFocus
        />
      </Modal>

      <Modal
        open={Boolean(renameTarget)}
        onClose={onRenameClose}
        title="Rename resume"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={onRenameClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" loading={renameLoading} onClick={onRenameSubmit}>
              Save name
            </Button>
          </>
        }
      >
        <Input
          label="Resume title"
          value={renameValue}
          onChange={(e) => onRenameValueChange(e.target.value)}
          maxLength={160}
          autoFocus
        />
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={onDeleteClose}
        title="Delete resume"
        description={`Delete "${deleteTarget?.title ?? ''}"? This cannot be undone.`}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={onDeleteClose}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" loading={deleteLoading} onClick={onDeleteConfirm}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-secondary">
          {isAuthenticated
            ? 'This permanently removes the resume from your MongoDB account.'
            : 'If this is your last remaining local draft, the workspace will initialize a fresh blank resume.'}
        </p>
      </Modal>
    </>
  );
}
