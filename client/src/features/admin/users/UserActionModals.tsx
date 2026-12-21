import type { AdminUserSummary } from '@nexcv/shared';
import { AlertCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Input, Modal } from '../../../components/ui';

export type UserModalAction =
  | { type: 'suspend'; user: AdminUserSummary }
  | { type: 'revoke'; user: AdminUserSummary }
  | { type: 'reset-quota'; user: AdminUserSummary }
  | { type: 'delete'; user: AdminUserSummary };

export interface UserActionModalsProps {
  activeAction: UserModalAction | null;
  isPending: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (action: UserModalAction) => void;
}

const COUNT_FORMATTER = new Intl.NumberFormat('en-US');

export function isDeleteConfirmationValid(typedEmail: string, targetEmail: string): boolean {
  const normalizedTarget = targetEmail.trim().toLowerCase();
  if (normalizedTarget.length === 0) {
    return false;
  }
  return typedEmail.trim().toLowerCase() === normalizedTarget;
}

function ModalErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-xs text-danger"
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

export function UserActionModals({
  activeAction,
  isPending,
  errorMessage,
  onClose,
  onConfirm,
}: UserActionModalsProps) {
  const [typedEmail, setTypedEmail] = useState('');

  const actionType = activeAction?.type ?? null;
  const targetUserId = activeAction?.user.id ?? null;

  useEffect(() => {
    setTypedEmail('');
  }, [actionType, targetUserId]);

  const handleClose = () => {
    if (!isPending) {
      onClose();
    }
  };

  if (!activeAction) {
    return null;
  }

  const { user } = activeAction;

  if (activeAction.type === 'suspend') {
    const willSuspend = !user.isSuspended;
    return (
      <Modal
        open
        onClose={handleClose}
        size="sm"
        title={willSuspend ? 'Suspend user account' : 'Unsuspend user account'}
        description={
          willSuspend
            ? 'Suspending immediately blocks authentication and invalidates active tokens.'
            : 'Unsuspending restores sign-in and API access for this account.'
        }
        footer={
          <>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={handleClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant={willSuspend ? 'danger' : 'primary'}
              loading={isPending}
              onClick={() => onConfirm(activeAction)}
            >
              {willSuspend ? 'Suspend user' : 'Unsuspend user'}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <div className="rounded-lg border border-border bg-canvas px-3.5 py-2.5">
            <p className="font-medium text-ink">{user.name}</p>
            <p className="font-mono text-[11px] text-ink-secondary">{user.email}</p>
          </div>
          {willSuspend ? (
            <p>
              This sets <code className="font-mono text-ink">isSuspended</code> to{' '}
              <code className="font-mono text-ink">true</code>, increments{' '}
              <code className="font-mono text-ink">tokenVersion</code> to revoke active sessions,
              and blocks future login and token refresh requests with HTTP{' '}
              <span className="font-mono text-ink">403</span>.
            </p>
          ) : (
            <p>
              This clears the account suspension flag so{' '}
              <span className="font-medium text-ink">{user.email}</span> can sign in and access
              saved resumes again.
            </p>
          )}
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </Modal>
    );
  }

  if (activeAction.type === 'revoke') {
    return (
      <Modal
        open
        onClose={handleClose}
        size="sm"
        title="Revoke active sessions"
        description="Force sign-out across all browsers and devices."
        footer={
          <>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={handleClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              loading={isPending}
              onClick={() => onConfirm(activeAction)}
            >
              Revoke sessions
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <div className="rounded-lg border border-border bg-canvas px-3.5 py-2.5">
            <p className="font-medium text-ink">{user.name}</p>
            <p className="font-mono text-[11px] text-ink-secondary">{user.email}</p>
          </div>
          <p>
            Revoking sessions increments <code className="font-mono text-ink">tokenVersion</code>{' '}
            for this account, invalidating every active access and refresh token immediately. The
            user will need to sign in again with their password.
          </p>
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </Modal>
    );
  }

  if (activeAction.type === 'reset-quota') {
    const { monthKey, pdfExportCount, aiSummaryCount, aiBulletsCount } = user.currentMonthQuota;
    return (
      <Modal
        open
        onClose={handleClose}
        size="sm"
        title="Reset monthly quota"
        description="Reset all metered usage counters for the current billing cycle to zero."
        footer={
          <>
            <Button size="sm" variant="secondary" disabled={isPending} onClick={handleClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              loading={isPending}
              onClick={() => onConfirm(activeAction)}
            >
              Reset quota
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{user.name}</p>
              <p className="truncate font-mono text-[11px] text-ink-secondary">{user.email}</p>
            </div>
            <Badge variant="neutral" mono className="shrink-0">
              {monthKey}
            </Badge>
          </div>

          <div className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-surface text-center">
            <div className="px-2 py-2.5">
              <p className="text-[11px] text-ink-secondary">PDF exports</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                {COUNT_FORMATTER.format(pdfExportCount)}
              </p>
            </div>
            <div className="px-2 py-2.5">
              <p className="text-[11px] text-ink-secondary">AI summaries</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                {COUNT_FORMATTER.format(aiSummaryCount)}
              </p>
            </div>
            <div className="px-2 py-2.5">
              <p className="text-[11px] text-ink-secondary">AI bullets</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                {COUNT_FORMATTER.format(aiBulletsCount)}
              </p>
            </div>
          </div>

          <p>
            Confirming resets PDF exports, AI summaries, and AI bullets for{' '}
            <span className="font-mono text-ink">{monthKey}</span> to{' '}
            <span className="font-mono text-ink">0</span>.
          </p>
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </Modal>
    );
  }

  const canConfirmDelete = isDeleteConfirmationValid(typedEmail, user.email);

  const handleDeleteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (canConfirmDelete && !isPending) {
      onConfirm(activeAction);
    }
  };

  return (
    <Modal
      open
      onClose={handleClose}
      size="sm"
      title="Delete user permanently"
      description="This action cannot be undone and permanently removes all associated data."
      footer={
        <>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={handleClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="danger"
            loading={isPending}
            disabled={!canConfirmDelete}
            onClick={() => onConfirm(activeAction)}
          >
            Delete user
          </Button>
        </>
      }
    >
      <form onSubmit={handleDeleteSubmit} className="space-y-3.5 text-xs leading-relaxed">
        <div className="rounded-lg border border-danger/30 bg-danger-soft/70 px-3.5 py-3 text-ink">
          <p className="font-semibold text-danger">Permanent cascade deletion</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-secondary">
            <li>
              User account <span className="font-mono font-medium text-ink">{user.email}</span>
            </li>
            <li>
              All{' '}
              <span className="font-mono font-medium tabular-nums text-ink">
                {COUNT_FORMATTER.format(user.cvCount)}
              </span>{' '}
              owned CV {user.cvCount === 1 ? 'document' : 'documents'}
            </li>
            <li>All monthly UsageQuota history records</li>
          </ul>
        </div>

        <Input
          autoFocus
          type="email"
          label={`Type ${user.email} to confirm deletion`}
          placeholder={user.email}
          value={typedEmail}
          disabled={isPending}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setTypedEmail(event.target.value)}
        />

        {errorMessage && <ModalErrorBanner message={errorMessage} />}
      </form>
    </Modal>
  );
}
