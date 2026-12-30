import type {
  AdminUserListQuery, AdminUserStatusFilter, AdminUserSummary, UserPlan, UserRole,
} from '@nexcv/shared';
import {
  AlertCircle, Ban, CheckCircle2, ChevronLeft, ChevronRight,
  RefreshCw, RotateCcw, Search, Shield, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Input, Select } from '../../../components/ui';
import { getSafeApiErrorMessage } from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';
import { useAuth } from '../../auth/useAuth';
import {
  useAdminUsers, useDeleteAdminUser, useResetUserQuota,
  useRevokeUserSessions, useSuspendAdminUser, useUpdateAdminUser,
} from '../api/adminUsersApi';
import { UserActionModals, type UserModalAction } from './UserActionModals';
import {
  getRowGuardState,
  UserRowActionsMenu,
  type UserRowGuardState,
} from './UserRowActionsMenu';

export { getRowGuardState, type UserRowGuardState };

const DEFAULT_PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 300;
const COUNT_FMT = new Intl.NumberFormat('en-US');
const DATE_FMT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const ROLE_FILTER_OPTIONS = [{ value: 'all', label: 'All roles' }, { value: 'user', label: 'User' }, { value: 'admin', label: 'Admin' }] as const;
const PLAN_FILTER_OPTIONS = [{ value: 'all', label: 'All plans' }, { value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] as const;
const STATUS_FILTER_OPTIONS = [{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }] as const;
const INLINE_PLAN_OPTIONS = [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] as const;

function formatUtcDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  return Number.isNaN(parsed.getTime()) ? isoDate : DATE_FMT.format(parsed);
}

function StatusBanner({ tone, message, onDismiss }: { tone: 'success' | 'danger'; message: string; onDismiss: () => void }) {
  const isDanger = tone === 'danger';
  return (
    <div role={isDanger ? 'alert' : undefined} className={cn('flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs', isDanger ? 'border-danger/30 bg-danger-soft text-danger' : 'border-success/30 bg-success-soft text-success')}>
      <div className="flex items-center gap-2">
        {isDanger ? <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
        <span className={cn(!isDanger && 'font-medium')}>{message}</span>
      </div>
      <button type="button" onClick={onDismiss} aria-label={isDanger ? 'Dismiss error' : 'Dismiss notification'} className={cn('rounded p-1 transition-colors cursor-pointer', isDanger ? 'text-danger/80 hover:bg-danger/10 hover:text-danger' : 'text-success/80 hover:bg-success/10 hover:text-success')}>
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function DirectorySkeleton() {
  return (
    <div role="status" aria-label="Loading user directory" className="divide-y divide-border">
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="grid grid-cols-12 items-center gap-4 px-5 py-3.5">
          <div className="col-span-4 h-8 animate-pulse rounded bg-surface-subtle" />
          <div className="col-span-2 h-6 w-16 animate-pulse rounded bg-surface-subtle" />
          <div className="col-span-2 h-8 animate-pulse rounded bg-surface-subtle" />
          <div className="col-span-2 h-5 w-16 animate-pulse rounded-full bg-surface-subtle" />
          <div className="col-span-2 h-7 animate-pulse rounded bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}

function UserTableRow({ user, currentActorId, isRowBusy, onChangeUserPlan, onRequestAction }: {
  user: AdminUserSummary; currentActorId: string | null; isRowBusy: boolean;
  onChangeUserPlan: (user: AdminUserSummary, nextPlan: UserPlan) => void;
  onRequestAction: (action: UserModalAction) => void;
}) {
  const guard = getRowGuardState(user, currentActorId);
  const quota = user.currentMonthQuota;
  const monogram = user.name.trim()[0]?.toUpperCase() ?? 'U';
  const quotaSummary = `Cycle ${quota.monthKey}: ${quota.pdfExportCount} PDF, ${quota.aiSummaryCount} AI summaries, ${quota.aiBulletsCount} AI bullets`;

  return (
    <tr className="align-middle transition-colors hover:bg-canvas/50">
      <td className="px-5 py-3">
        <div className="flex items-center gap-2.5">
          <div aria-hidden="true" className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-border bg-canvas text-[11.5px] font-semibold text-ink">{monogram}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-ink">{user.name}</span>
              {guard.isSelf && <Badge variant="accent" className="px-1.5 py-0 text-[10px]">You</Badge>}
            </div>
            <p className="text-xs text-ink-secondary">{user.email}</p>
            <p className="mt-0.5 font-mono text-[10.5px] tabular-nums text-ink-muted">Joined {formatUtcDate(user.createdAt)}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        {user.role === 'admin' ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#C7D0E4] bg-[#EEF1F9] px-2.5 py-0.5 text-[11.5px] font-semibold text-ink">
            <Shield className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />Admin
          </span>
        ) : (
          <span className="inline-flex items-center whitespace-nowrap rounded-md border border-border bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-medium text-ink-secondary">User</span>
        )}
      </td>
      <td className="px-3 py-3">
        <Select aria-label={`Plan for ${user.name}`} value={user.plan} options={INLINE_PLAN_OPTIONS} disabled={isRowBusy} onChange={(e) => onChangeUserPlan(user, e.target.value as UserPlan)} className="h-8 w-24 rounded-md pl-2.5 pr-7 text-xs" />
        {isRowBusy && <p className="mt-1 text-[11px] text-accent">Saving...</p>}
      </td>
      <td className="px-3 py-3">{user.isSuspended ? <Badge variant="danger" dot>Suspended</Badge> : <Badge variant="success" dot>Active</Badge>}</td>
      <td className="px-3 py-3 font-mono text-xs tabular-nums" title={quotaSummary}>
        <div className="flex items-baseline gap-2">
          <span className="font-medium text-ink">{COUNT_FMT.format(user.cvCount)} {user.cvCount === 1 ? 'CV' : 'CVs'}</span>
          <span className="text-[11px] text-ink-muted">{quota.monthKey}</span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-ink-secondary">
          <span>PDF {COUNT_FMT.format(quota.pdfExportCount)}</span>
          <span>AI Sum {COUNT_FMT.format(quota.aiSummaryCount)}</span>
          <span>AI Bul {COUNT_FMT.format(quota.aiBulletsCount)}</span>
        </div>
      </td>
      <td className="px-5 py-3">
        <div className="flex flex-nowrap items-center justify-end gap-1.5">
          <Button size="sm" variant="secondary" disabled={!guard.canSuspend || isRowBusy} title={guard.selfGuardReason ?? (user.isSuspended ? `Unsuspend ${user.email}` : `Suspend ${user.email}`)} aria-label={user.isSuspended ? `Unsuspend ${user.name}` : `Suspend ${user.name}`} leftIcon={user.isSuspended ? <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> : <Ban className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onRequestAction({ type: 'suspend', user })} className="h-7 px-2.5 text-xs">
            {user.isSuspended ? 'Unsuspend' : 'Suspend'}
          </Button>
          <UserRowActionsMenu user={user} guard={guard} disabled={isRowBusy} onRequestAction={onRequestAction} />
        </div>
      </td>
    </tr>
  );
}

export function AdminUsersPage() {
  const { user: currentActor } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [planFilter, setPlanFilter] = useState<UserPlan | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AdminUserStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [pendingRows, setPendingRows] = useState<Record<string, 'plan'>>({});
  const inFlightRowsRef = useRef<Set<string>>(new Set());
  const [activeAction, setActiveAction] = useState<UserModalAction | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = globalThis.setTimeout(() => { setDebouncedSearch(trimmed); setPage(1); }, SEARCH_DEBOUNCE_MS);
    return () => globalThis.clearTimeout(timer);
  }, [debouncedSearch, searchInput]);

  const queryFilters = useMemo<Partial<AdminUserListQuery>>(
    () => ({
      search: debouncedSearch || undefined,
      role: roleFilter === 'all' ? undefined : roleFilter,
      plan: planFilter === 'all' ? undefined : planFilter,
      status: statusFilter, page, limit: DEFAULT_PAGE_LIMIT,
    }),
    [debouncedSearch, planFilter, page, roleFilter, statusFilter],
  );

  const usersQuery = useAdminUsers(queryFilters);
  const updateMutation = useUpdateAdminUser();
  const suspendMutation = useSuspendAdminUser();
  const revokeMutation = useRevokeUserSessions();
  const resetQuotaMutation = useResetUserQuota();
  const deleteMutation = useDeleteAdminUser();

  const pagination = usersQuery.data?.pagination;
  useEffect(() => {
    if (!pagination) return;
    const maxValidPage = Math.max(1, pagination.totalPages);
    if (page > maxValidPage) setPage(maxValidPage);
  }, [page, pagination]);

  const isModalPending = suspendMutation.isPending || revokeMutation.isPending || resetQuotaMutation.isPending
    || deleteMutation.isPending || (activeAction?.type === 'role' && updateMutation.isPending);

  const handleClearFilters = () => {
    setSearchInput(''); setDebouncedSearch(''); setRoleFilter('all'); setPlanFilter('all'); setStatusFilter('all'); setPage(1);
  };

  const handlePlanChange = async (target: AdminUserSummary, nextPlan: UserPlan) => {
    if (inFlightRowsRef.current.has(target.id) || nextPlan === target.plan) return;
    inFlightRowsRef.current.add(target.id);
    setInlineError(null);
    setPendingRows((current) => ({ ...current, [target.id]: 'plan' }));
    try {
      await updateMutation.mutateAsync({ id: target.id, input: { plan: nextPlan } });
      setFeedbackMessage(`Updated plan for ${target.email} to ${nextPlan}.`);
    } catch (error: unknown) {
      setInlineError(getSafeApiErrorMessage(error, `Failed to update plan for ${target.email}.`));
    } finally {
      inFlightRowsRef.current.delete(target.id);
      setPendingRows((current) => {
        if (!(target.id in current)) return current;
        const next = { ...current };
        delete next[target.id];
        return next;
      });
    }
  };

  const handleConfirmModal = async (action: UserModalAction) => {
    setModalError(null); setInlineError(null);
    try {
      if (action.type === 'suspend') {
        const nextSuspended = !action.user.isSuspended;
        await suspendMutation.mutateAsync({ id: action.user.id, suspended: nextSuspended });
        setFeedbackMessage(nextSuspended ? `Suspended ${action.user.email} and revoked active sessions.` : `Restored account access for ${action.user.email}.`);
      } else if (action.type === 'revoke') {
        await revokeMutation.mutateAsync(action.user.id);
        setFeedbackMessage(`Revoked active sessions for ${action.user.email}.`);
      } else if (action.type === 'reset-quota') {
        const result = await resetQuotaMutation.mutateAsync(action.user.id);
        setFeedbackMessage(`Reset ${result.quota.monthKey} monthly quota for ${action.user.email}.`);
      } else if (action.type === 'role') {
        await updateMutation.mutateAsync({ id: action.user.id, input: { role: action.nextRole } });
        setFeedbackMessage(action.nextRole === 'admin' ? `Promoted ${action.user.email} to Administrator.` : `Changed role for ${action.user.email} to User.`);
      } else {
        const result = await deleteMutation.mutateAsync(action.user.id);
        setFeedbackMessage(`Deleted ${action.user.email} (${result.deletedCvsCount} CVs, ${result.deletedQuotasCount} quota records).`);
      }
      setActiveAction(null);
    } catch (error: unknown) {
      setModalError(getSafeApiErrorMessage(error, 'Unable to complete the requested user action.'));
    }
  };

  const users = usersQuery.data?.items ?? [];
  const hasFilters = searchInput.trim().length > 0 || roleFilter !== 'all' || planFilter !== 'all' || statusFilter !== 'all';
  const hasData = pagination !== undefined;
  const totalItems = pagination?.totalItems ?? 0;
  const currentPage = pagination?.page ?? 1;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const pageSize = pagination?.pageSize ?? DEFAULT_PAGE_LIMIT;
  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = totalItems === 0 ? 0 : Math.min(currentPage * pageSize, totalItems);

  return (
    <>
      <div className="space-y-5">
        <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-ink">User directory</h1>
            <p className="text-[13.5px] text-ink-secondary">Manage accounts, role and plan assignments, monthly quotas, and access status.</p>
          </div>
          {hasData && (
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              <span>Matching accounts</span>
              <Badge variant="neutral" mono className="tabular-nums">{COUNT_FMT.format(totalItems)}</Badge>
            </div>
          )}
        </header>

        <div aria-live="polite" aria-atomic="true">
          {feedbackMessage && <StatusBanner tone="success" message={feedbackMessage} onDismiss={() => setFeedbackMessage(null)} />}
        </div>
        {inlineError && <StatusBanner tone="danger" message={inlineError} onDismiss={() => setInlineError(null)} />}

        <section aria-label="User accounts ledger" className="overflow-hidden rounded-[10px] border border-border bg-surface">
          <div className="flex flex-col gap-3 border-b border-border bg-canvas/40 p-4 lg:flex-row lg:items-center">
            <div className="flex-1">
              <Input type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by name or email..." aria-label="Search users by name or email" leftAddon={<Search className="h-4 w-4" />} />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
              <Select aria-label="Filter by role" value={roleFilter} options={ROLE_FILTER_OPTIONS} onChange={(e) => { setRoleFilter(e.target.value as UserRole | 'all'); setPage(1); }} className="lg:w-32" />
              <Select aria-label="Filter by plan" value={planFilter} options={PLAN_FILTER_OPTIONS} onChange={(e) => { setPlanFilter(e.target.value as UserPlan | 'all'); setPage(1); }} className="lg:w-32" />
              <Select aria-label="Filter by status" value={statusFilter} options={STATUS_FILTER_OPTIONS} onChange={(e) => { setStatusFilter(e.target.value as AdminUserStatusFilter); setPage(1); }} className="lg:w-36" />
              {hasFilters && <Button size="sm" variant="ghost" onClick={handleClearFilters} className="h-9 px-3">Clear filters</Button>}
            </div>
          </div>

          {usersQuery.isLoading && !hasData ? (
            <DirectorySkeleton />
          ) : usersQuery.error && !hasData ? (
            <div role="alert" className="px-6 py-12 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-danger/20 bg-danger-soft text-danger"><AlertCircle className="h-5 w-5" aria-hidden="true" /></div>
              <h2 className="mt-4 text-sm font-semibold text-ink">Unable to load user directory</h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">{getSafeApiErrorMessage(usersQuery.error, 'Check your connection and try loading the directory again.')}</p>
              <div className="mt-5"><Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => { void usersQuery.refetch(); }}>Retry</Button></div>
            </div>
          ) : users.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <h2 className="text-sm font-semibold text-ink">{hasFilters ? 'No matching users' : 'No user accounts yet'}</h2>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-secondary">
                {hasFilters ? 'Adjust or clear your search and filter selections to view more accounts.' : 'Registered NexCV accounts will appear in this ledger automatically.'}
              </p>
              {hasFilters && <div className="mt-4"><Button size="sm" variant="secondary" onClick={handleClearFilters}>Clear filters</Button></div>}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-canvas/50 text-xs font-medium text-ink-secondary">
                    <th scope="col" className="px-5 py-2.5 font-medium">Account</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Role</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Plan</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">CVs &amp; monthly quota</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((user) => (
                    <UserTableRow key={user.id} user={user} currentActorId={currentActor?.id ?? null} isRowBusy={pendingRows[user.id] !== undefined} onChangeUserPlan={(t, p) => { void handlePlanChange(t, p); }} onRequestAction={(a) => { setModalError(null); setActiveAction(a); }} />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {hasData && (
            <div className="flex flex-col gap-3 border-t border-border bg-canvas/40 px-5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 text-ink-secondary">
                <span className="font-mono tabular-nums">
                  {totalItems === 0 ? 'Showing 0 of 0' : `Showing ${COUNT_FMT.format(rangeStart)}\u2013${COUNT_FMT.format(rangeEnd)} of ${COUNT_FMT.format(totalItems)}`}
                </span>
                {usersQuery.isFetching && !usersQuery.isLoading && <span className="text-accent" role="status">Updating...</span>}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" disabled={currentPage <= 1 || usersQuery.isLoading} leftIcon={<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => setPage(Math.max(1, currentPage - 1))}>Previous</Button>
                <span className="px-1.5 font-mono tabular-nums text-ink-secondary">Page {COUNT_FMT.format(currentPage)} of {COUNT_FMT.format(totalPages)}</span>
                <Button size="sm" variant="secondary" disabled={currentPage >= totalPages || usersQuery.isLoading} rightIcon={<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => setPage(currentPage + 1)}>Next</Button>
              </div>
            </div>
          )}
        </section>
      </div>
      <UserActionModals activeAction={activeAction} isPending={isModalPending} errorMessage={modalError} onClose={() => { setModalError(null); setActiveAction(null); }} onConfirm={(action) => { void handleConfirmModal(action); }} />
    </>
  );
}

export default AdminUsersPage;
