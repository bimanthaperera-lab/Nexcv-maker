import type { AdminUserSummary, UserRole } from '@nexcv/shared';
import { AlertCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Badge, Button, Input, Modal, type ButtonVariant } from '../../../components/ui';

export type UserModalAction =
  | { type: 'suspend'; user: AdminUserSummary }
  | { type: 'revoke'; user: AdminUserSummary }
  | { type: 'reset-quota'; user: AdminUserSummary }
  | { type: 'role'; user: AdminUserSummary; nextRole: UserRole }
  | { type: 'delete'; user: AdminUserSummary };

export interface UserActionModalsProps {
  activeAction: UserModalAction | null;
  isPending: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (action: UserModalAction) => void;
}

const COUNT_FORMATTER = new Intl.NumberFormat('en-US');

export function isEmailConfirmationValid(typedEmail: string, targetEmail: string): boolean {
  const normalizedTarget = targetEmail.trim().toLowerCase();
  if (normalizedTarget.length === 0) {
    return false;
  }
  return typedEmail.trim().toLowerCase() === normalizedTarget;
}

export const isDeleteConfirmationValid = isEmailConfirmationValid;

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

function AccountSummaryBox({ user, trailing }: { user: AdminUserSummary; trailing?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{user.name}</p>
        <p className="truncate font-mono text-[11px] text-ink-secondary">{user.email}</p>
      </div>
      {trailing}
    </div>
  );
}

interface ActionModalShellProps {
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  confirmClassName?: string;
  confirmDisabled?: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
  children: ReactNode;
}

function ActionModalShell(props: ActionModalShellProps) {
  const {
    title, description, confirmLabel, confirmVariant = 'primary', confirmClassName,
    confirmDisabled = false, isPending, onClose, onConfirm, children,
  } = props;
  return (
    <Modal
      open
      dismissible={!isPending}
      onClose={onClose}
      size="sm"
      title={title}
      description={description}
      footer={
        <>
          <Button size="sm" variant="secondary" disabled={isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant={confirmVariant}
            loading={isPending}
            disabled={confirmDisabled}
            onClick={onConfirm}
            className={confirmClassName}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}

export function UserActionModals({
  activeAction, isPending, errorMessage, onClose, onConfirm,
}: UserActionModalsProps) {
  const [typedEmail, setTypedEmail] = useState('');
  const actionType = activeAction?.type ?? null;
  const targetUserId = activeAction?.user.id ?? null;
  const targetNextRole = activeAction?.type === 'role' ? activeAction.nextRole : null;

  useEffect(() => {
    setTypedEmail('');
  }, [actionType, targetUserId, targetNextRole]);

  const handleClose = () => {
    if (!isPending) onClose();
  };

  if (!activeAction) {
    return null;
  }

  const { user } = activeAction;
  const confirmCurrentAction = () => onConfirm(activeAction);

  if (activeAction.type === 'suspend') {
    const willSuspend = !user.isSuspended;
    return (
      <ActionModalShell
        title={willSuspend ? 'Suspend user account' : 'Unsuspend user account'}
        description={
          willSuspend
            ? 'Suspending immediately blocks sign-in and invalidates active sessions.'
            : 'Unsuspending restores sign-in and studio access for this account.'
        }
        confirmLabel={willSuspend ? 'Suspend user' : 'Unsuspend user'}
        confirmVariant={willSuspend ? 'danger' : 'primary'}
        isPending={isPending}
        onClose={handleClose}
        onConfirm={confirmCurrentAction}
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <AccountSummaryBox user={user} />
          {willSuspend ? (
            <p>
              All active browser sessions will be signed out immediately and future sign-in
              attempts will be blocked.
            </p>
          ) : (
            <p>
              This restores account access so{' '}
              <span className="font-medium text-ink">{user.email}</span> can sign in and access
              their saved resumes again.
            </p>
          )}
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </ActionModalShell>
    );
  }

  if (activeAction.type === 'revoke') {
    return (
      <ActionModalShell
        title="Revoke active sessions"
        description="Force sign-out across all browsers and devices."
        confirmLabel="Revoke sessions"
        isPending={isPending}
        onClose={handleClose}
        onConfirm={confirmCurrentAction}
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <AccountSummaryBox user={user} />
          <p>
            Every active session for this account will be signed out immediately. The user will
            need to sign in again with their password.
          </p>
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </ActionModalShell>
    );
  }

  if (activeAction.type === 'reset-quota') {
    const { monthKey, pdfExportCount, aiSummaryCount, aiBulletsCount } = user.currentMonthQuota;
    const quotaStats = [
      { label: 'PDF exports', value: pdfExportCount },
      { label: 'AI summaries', value: aiSummaryCount },
      { label: 'AI bullets', value: aiBulletsCount },
    ];
    return (
      <ActionModalShell
        title="Reset monthly quota"
        description="Reset all metered usage counters for the current billing cycle to zero."
        confirmLabel="Reset quota"
        isPending={isPending}
        onClose={handleClose}
        onConfirm={confirmCurrentAction}
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <AccountSummaryBox
            user={user}
            trailing={<Badge variant="neutral" mono className="shrink-0">{monthKey}</Badge>}
          />
          <div className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-surface text-center">
            {quotaStats.map((stat) => (
              <div key={stat.label} className="px-2 py-2.5">
                <p className="text-[11px] text-ink-secondary">{stat.label}</p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                  {COUNT_FORMATTER.format(stat.value)}
                </p>
              </div>
            ))}
          </div>
          <p>
            Confirming resets PDF exports, AI summaries, and AI bullets for{' '}
            <span className="font-mono text-ink">{monthKey}</span> to{' '}
            <span className="font-mono text-ink">0</span>.
          </p>
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </ActionModalShell>
    );
  }

  const emailMatches = isEmailConfirmationValid(typedEmail, user.email);
  const handleEmailFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (emailMatches && !isPending) onConfirm(activeAction);
  };

  if (activeAction.type === 'role') {
    if (activeAction.nextRole === 'admin') {
      return (
        <ActionModalShell
          title="Promote user to Administrator"
          description="Administrators gain full access to users, quotas, and template publishing."
          confirmLabel="Promote to Admin"
          confirmClassName="!bg-accent !border-accent hover:!bg-accent-hover hover:!border-accent-hover text-white"
          confirmDisabled={!emailMatches}
          isPending={isPending}
          onClose={handleClose}
          onConfirm={confirmCurrentAction}
        >
          <form onSubmit={handleEmailFormSubmit} className="space-y-3.5 text-xs leading-relaxed">
            <div className="rounded-lg border border-warning/30 bg-warning-soft px-3.5 py-3 text-ink">
              <p className="font-semibold text-warning">High-privilege access change</p>
              <p className="mt-1 text-ink-secondary">
                Promoting <span className="font-mono font-medium text-ink">{user.email}</span>{' '}
                allows them to manage templates, view platform metrics, and manage other user
                accounts.
              </p>
            </div>
            <Input
              autoFocus type="email" label={`Type ${user.email} to confirm promotion`}
              placeholder={user.email} value={typedEmail} disabled={isPending}
              autoComplete="off" spellCheck={false}
              onChange={(event) => setTypedEmail(event.target.value)}
            />
            {errorMessage && <ModalErrorBanner message={errorMessage} />}
          </form>
        </ActionModalShell>
      );
    }

    return (
      <ActionModalShell
        title="Demote administrator to User"
        description="Immediately removes Admin Console access for this account."
        confirmLabel="Demote to User"
        isPending={isPending}
        onClose={handleClose}
        onConfirm={confirmCurrentAction}
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-secondary">
          <AccountSummaryBox user={user} />
          <p>
            This account will return to standard user permissions and Admin Console access will be
            removed immediately.
          </p>
          {errorMessage && <ModalErrorBanner message={errorMessage} />}
        </div>
      </ActionModalShell>
    );
  }

  return (
    <ActionModalShell
      title="Delete user permanently"
      description="This action cannot be undone and permanently removes all associated data."
      confirmLabel="Delete user"
      confirmVariant="danger"
      confirmDisabled={!emailMatches}
      isPending={isPending}
      onClose={handleClose}
      onConfirm={confirmCurrentAction}
    >
      <form onSubmit={handleEmailFormSubmit} className="space-y-3.5 text-xs leading-relaxed">
        <div className="rounded-lg border border-danger/30 bg-danger-soft/70 px-3.5 py-3 text-ink">
          <p className="font-semibold text-danger">Permanent cascade deletion</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink-secondary">
            <li>User account <span className="font-mono font-medium text-ink">{user.email}</span></li>
            <li>
              All <span className="font-mono font-medium tabular-nums text-ink">{COUNT_FORMATTER.format(user.cvCount)}</span>{' '}
              owned CV {user.cvCount === 1 ? 'document' : 'documents'}
            </li>
            <li>All monthly usage quota history records</li>
          </ul>
        </div>
        <Input
          autoFocus type="email" label={`Type ${user.email} to confirm deletion`}
          placeholder={user.email} value={typedEmail} disabled={isPending}
          autoComplete="off" spellCheck={false}
          onChange={(event) => setTypedEmail(event.target.value)}
        />
        {errorMessage && <ModalErrorBanner message={errorMessage} />}
      </form>
    </ActionModalShell>
  );
}
