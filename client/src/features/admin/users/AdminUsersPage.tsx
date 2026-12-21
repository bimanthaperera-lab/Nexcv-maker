import type {
  AdminUserListQuery, AdminUserStatusFilter, AdminUserSummary,
  PaginationMeta, UserPlan, UserRole,
} from '@nexcv/shared';
import {
  AlertCircle, Ban, CheckCircle2, ChevronLeft, ChevronRight,
  Gauge, LogOut, RefreshCw, RotateCcw, Search, Trash2, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Input, Select } from '../../../components/ui';
import { cn } from '../../../lib/cn';
import { useAuth } from '../../auth/useAuth';
import {
  useAdminUsers, useDeleteAdminUser, useResetUserQuota,
  useRevokeUserSessions, useSuspendAdminUser, useUpdateAdminUser,
} from '../api/adminUsersApi';
import { UserActionModals, type UserModalAction } from './UserActionModals';

export interface UserRowGuardState {
  isSelf: boolean;
  canChangeRole: boolean;
  canSuspend: boolean;
  canDelete: boolean;
  selfGuardReason: string | null;
}

export interface AdminUsersViewProps {
  users: AdminUserSummary[];
  pagination?: PaginationMeta;
  currentActorId: string | null;
  searchInput: string;
  roleFilter: UserRole | 'all';
  planFilter: UserPlan | 'all';
  statusFilter: AdminUserStatusFilter;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  pendingRows: Readonly<Record<string, 'role' | 'plan'>>;
  feedbackMessage: string | null;
  inlineError: string | null;
  onSearchChange: (value: string) => void;
  onRoleFilterChange: (value: UserRole | 'all') => void;
  onPlanFilterChange: (value: UserPlan | 'all') => void;
  onStatusFilterChange: (value: AdminUserStatusFilter) => void;
  onClearFilters: () => void;
  onPageChange: (nextPage: number) => void;
  onRetry: () => void;
  onChangeUserRole: (user: AdminUserSummary, nextRole: UserRole) => void;
  onChangeUserPlan: (user: AdminUserSummary, nextPlan: UserPlan) => void;
  onRequestAction: (action: UserModalAction) => void;
  onDismissFeedback: () => void;
  onDismissInlineError: () => void;
}

const DEFAULT_PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 300;
const SELF_GUARD_REASON = 'You cannot demote, suspend, or delete your own admin account.';
const COUNT_FMT = new Intl.NumberFormat('en-US');
const DATE_FMT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const ROLE_FILTER_OPTIONS = [{ value: 'all', label: 'All roles' }, { value: 'user', label: 'User' }, { value: 'admin', label: 'Admin' }] as const;
const PLAN_FILTER_OPTIONS = [{ value: 'all', label: 'All plans' }, { value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] as const;
const STATUS_FILTER_OPTIONS = [{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }] as const;
const INLINE_ROLE_OPTIONS = [{ value: 'user', label: 'User' }, { value: 'admin', label: 'Admin' }] as const;
const INLINE_PLAN_OPTIONS = [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] as const;

export function getRowGuardState(target: AdminUserSummary, currentActorId: string | null): UserRowGuardState {
  if (currentActorId !== null && target.id === currentActorId) {
    return { isSelf: true, canChangeRole: false, canSuspend: false, canDelete: false, selfGuardReason: SELF_GUARD_REASON };
  }
  return { isSelf: false, canChangeRole: true, canSuspend: true, canDelete: true, selfGuardReason: null };
}

function formatUtcDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  return Number.isNaN(parsed.getTime()) ? isoDate : DATE_FMT.format(parsed);
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : fallback;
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
          <div className="col-span-4 space-y-1.5">
            <div className="h-3.5 w-32 animate-pulse rounded bg-surface-subtle" />
            <div className="h-3 w-44 animate-pulse rounded bg-surface-subtle" />
          </div>
          <div className="col-span-2 h-8 animate-pulse rounded bg-surface-subtle" />
          <div className="col-span-2 h-8 animate-pulse rounded bg-surface-subtle" />
          <div className="col-span-2 h-5 w-16 animate-pulse rounded-full bg-surface-subtle" />
          <div className="col-span-2 h-7 animate-pulse rounded bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}

export function AdminUsersView(props: AdminUsersViewProps) {
  const {
    users, pagination, currentActorId, searchInput, roleFilter, planFilter, statusFilter,
    isLoading, isFetching, error, pendingRows, feedbackMessage, inlineError,
    onSearchChange, onRoleFilterChange, onPlanFilterChange, onStatusFilterChange,
    onClearFilters, onPageChange, onRetry, onChangeUserRole, onChangeUserPlan,
    onRequestAction, onDismissFeedback, onDismissInlineError,
  } = props;

  const hasFilters = searchInput.trim().length > 0 || roleFilter !== 'all' || planFilter !== 'all' || statusFilter !== 'all';
  const hasData = pagination !== undefined;
  const totalItems = pagination?.totalItems ?? 0;
  const currentPage = pagination?.page ?? 1;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const pageSize = pagination?.pageSize ?? DEFAULT_PAGE_LIMIT;
  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = totalItems === 0 ? 0 : Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink">User directory</h1>
          <p className="text-sm text-ink-secondary">Manage accounts, role and plan assignments, monthly quotas, and access status.</p>
        </div>
        {hasData && (
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <span>Matching accounts</span>
            <Badge variant="neutral" mono className="tabular-nums">{COUNT_FMT.format(totalItems)}</Badge>
          </div>
        )}
      </header>

      <div aria-live="polite" aria-atomic="true">
        {feedbackMessage && <StatusBanner tone="success" message={feedbackMessage} onDismiss={onDismissFeedback} />}
      </div>
      {inlineError && <StatusBanner tone="danger" message={inlineError} onDismiss={onDismissInlineError} />}

      <section aria-label="User accounts ledger" className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex flex-col gap-3 border-b border-border bg-canvas/40 p-4 lg:flex-row lg:items-center">
          <div className="flex-1">
            <Input type="search" value={searchInput} onChange={(e) => onSearchChange(e.target.value)} placeholder="Search by name or email..." aria-label="Search users by name or email" leftAddon={<Search className="h-4 w-4" />} />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
            <Select aria-label="Filter by role" value={roleFilter} options={ROLE_FILTER_OPTIONS} onChange={(e) => onRoleFilterChange(e.target.value as UserRole | 'all')} className="lg:w-32" />
            <Select aria-label="Filter by plan" value={planFilter} options={PLAN_FILTER_OPTIONS} onChange={(e) => onPlanFilterChange(e.target.value as UserPlan | 'all')} className="lg:w-32" />
            <Select aria-label="Filter by status" value={statusFilter} options={STATUS_FILTER_OPTIONS} onChange={(e) => onStatusFilterChange(e.target.value as AdminUserStatusFilter)} className="lg:w-36" />
            {hasFilters && <Button size="sm" variant="ghost" onClick={onClearFilters} className="h-9 px-3">Clear filters</Button>}
          </div>
        </div>

        {isLoading && !hasData ? (
          <DirectorySkeleton />
        ) : error && !hasData ? (
          <div role="alert" className="px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-danger/20 bg-danger-soft text-danger">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-sm font-semibold text-ink">Unable to load user directory</h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">{getErrorMessage(error, 'Check your connection and try loading the directory again.')}</p>
            <div className="mt-5"><Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>Retry</Button></div>
          </div>
        ) : users.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h2 className="text-sm font-semibold text-ink">{hasFilters ? 'No matching users' : 'No user accounts yet'}</h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-secondary">
              {hasFilters ? 'Adjust or clear your search and filter selections to view more accounts.' : 'Registered NexCV accounts will appear in this ledger automatically.'}
            </p>
            {hasFilters && <div className="mt-4"><Button size="sm" variant="secondary" onClick={onClearFilters}>Clear filters</Button></div>}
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
                {users.map((user) => {
                  const guard = getRowGuardState(user, currentActorId);
                  const pendingField = pendingRows[user.id] ?? null;
                  const isRowBusy = pendingField !== null;
                  const quota = user.currentMonthQuota;
                  const quotaSummary = `Cycle ${quota.monthKey}: ${quota.pdfExportCount} PDF, ${quota.aiSummaryCount} AI summaries, ${quota.aiBulletsCount} AI bullets`;

                  return (
                    <tr key={user.id} className="align-top transition-colors hover:bg-canvas/50">
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-ink">{user.name}</span>
                          {guard.isSelf && <Badge variant="accent" className="px-1.5 py-0 text-[10px]">You</Badge>}
                        </div>
                        <p className="text-xs text-ink-secondary">{user.email}</p>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-secondary">Joined {formatUtcDate(user.createdAt)}</p>
                      </td>
                      <td className="px-3 py-3">
                        <Select aria-label={`Role for ${user.name}`} value={user.role} options={INLINE_ROLE_OPTIONS} disabled={!guard.canChangeRole || isRowBusy} title={guard.selfGuardReason ?? undefined} onChange={(e) => onChangeUserRole(user, e.target.value as UserRole)} className="h-8 w-24 rounded-md pl-2.5 pr-7 text-xs" />
                        {pendingField === 'role' && <p className="mt-1 text-[11px] text-accent">Saving...</p>}
                      </td>
                      <td className="px-3 py-3">
                        <Select aria-label={`Plan for ${user.name}`} value={user.plan} options={INLINE_PLAN_OPTIONS} disabled={isRowBusy} onChange={(e) => onChangeUserPlan(user, e.target.value as UserPlan)} className="h-8 w-24 rounded-md pl-2.5 pr-7 text-xs" />
                        {pendingField === 'plan' && <p className="mt-1 text-[11px] text-accent">Saving...</p>}
                      </td>
                      <td className="px-3 py-3 pt-4">
                        {user.isSuspended ? <Badge variant="danger" dot>Suspended</Badge> : <Badge variant="success" dot>Active</Badge>}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs tabular-nums" title={quotaSummary}>
                        <div className="flex items-baseline gap-2">
                          <span className="font-medium text-ink">{COUNT_FMT.format(user.cvCount)} {user.cvCount === 1 ? 'CV' : 'CVs'}</span>
                          <span className="text-[11px] text-ink-secondary">{quota.monthKey}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-ink-secondary">
                          <span>PDF {COUNT_FMT.format(quota.pdfExportCount)}</span>
                          <span>AI Sum {COUNT_FMT.format(quota.aiSummaryCount)}</span>
                          <span>AI Bul {COUNT_FMT.format(quota.aiBulletsCount)}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button size="sm" variant="secondary" disabled={!guard.canSuspend || isRowBusy} title={guard.selfGuardReason ?? (user.isSuspended ? `Unsuspend ${user.email}` : `Suspend ${user.email}`)} aria-label={user.isSuspended ? `Unsuspend ${user.name}` : `Suspend ${user.name}`} leftIcon={user.isSuspended ? <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> : <Ban className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onRequestAction({ type: 'suspend', user })} className="h-7 px-2 text-xs">
                            {user.isSuspended ? 'Unsuspend' : 'Suspend'}
                          </Button>
                          <Button size="sm" variant="secondary" disabled={isRowBusy} title={`Revoke active sessions for ${user.email}`} aria-label={`Revoke sessions for ${user.name}`} leftIcon={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onRequestAction({ type: 'revoke', user })} className="h-7 px-2 text-xs">
                            Revoke
                          </Button>
                          <Button size="sm" variant="secondary" disabled={isRowBusy} title={`Reset ${quota.monthKey} quota for ${user.email}`} aria-label={`Reset quota for ${user.name}`} leftIcon={<Gauge className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onRequestAction({ type: 'reset-quota', user })} className="h-7 px-2 text-xs">
                            Reset quota
                          </Button>
                          <Button size="sm" variant="ghost" disabled={!guard.canDelete || isRowBusy} title={guard.selfGuardReason ?? `Delete ${user.email}`} aria-label={`Delete ${user.name}`} leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onRequestAction({ type: 'delete', user })} className={cn('h-7 px-2 text-xs', guard.canDelete && 'text-danger hover:bg-danger-soft hover:text-danger')}>
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
              {isFetching && !isLoading && <span className="text-accent" role="status">Updating...</span>}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={currentPage <= 1 || isLoading} leftIcon={<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onPageChange(currentPage - 1)}>Previous</Button>
              <span className="px-1.5 font-mono tabular-nums text-ink-secondary">Page {COUNT_FMT.format(currentPage)} of {COUNT_FMT.format(totalPages)}</span>
              <Button size="sm" variant="secondary" disabled={currentPage >= totalPages || isLoading} rightIcon={<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />} onClick={() => onPageChange(currentPage + 1)}>Next</Button>
            </div>
          </div>
        )}
      </section>
    </div>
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

  const [pendingRows, setPendingRows] = useState<Record<string, 'role' | 'plan'>>({});
  const inFlightRowsRef = useRef<Set<string>>(new Set());
  const [activeAction, setActiveAction] = useState<UserModalAction | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) {
      return undefined;
    }
    const timer = globalThis.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => globalThis.clearTimeout(timer);
  }, [debouncedSearch, searchInput]);

  const queryFilters = useMemo<Partial<AdminUserListQuery>>(
    () => ({
      search: debouncedSearch || undefined,
      role: roleFilter === 'all' ? undefined : roleFilter,
      plan: planFilter === 'all' ? undefined : planFilter,
      status: statusFilter,
      page,
      limit: DEFAULT_PAGE_LIMIT,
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
    if (!pagination) {
      return;
    }
    const maxValidPage = Math.max(1, pagination.totalPages);
    if (page > maxValidPage) {
      setPage(maxValidPage);
    }
  }, [page, pagination]);

  const isModalPending =
    suspendMutation.isPending || revokeMutation.isPending || resetQuotaMutation.isPending || deleteMutation.isPending;

  const handleClearFilters = () => {
    setSearchInput(''); setDebouncedSearch('');
    setRoleFilter('all'); setPlanFilter('all'); setStatusFilter('all'); setPage(1);
  };

  const handleInlineUpdate = async (target: AdminUserSummary, field: 'role' | 'plan', value: UserRole | UserPlan) => {
    if (
      inFlightRowsRef.current.has(target.id) ||
      (field === 'role' && value === target.role) ||
      (field === 'plan' && value === target.plan)
    ) {
      return;
    }
    inFlightRowsRef.current.add(target.id);
    setInlineError(null);
    setPendingRows((current) => ({ ...current, [target.id]: field }));
    try {
      const input = field === 'role' ? { role: value as UserRole } : { plan: value as UserPlan };
      await updateMutation.mutateAsync({ id: target.id, input });
      setFeedbackMessage(`Updated ${field} for ${target.email} to ${value}.`);
    } catch (error: unknown) {
      setInlineError(getErrorMessage(error, `Failed to update ${field} for ${target.email}.`));
    } finally {
      inFlightRowsRef.current.delete(target.id);
      setPendingRows((current) => {
        if (!(target.id in current)) {
          return current;
        }
        const next = { ...current };
        delete next[target.id];
        return next;
      });
    }
  };

  const handleConfirmModal = async (action: UserModalAction) => {
    setModalError(null);
    setInlineError(null);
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
      } else {
        const result = await deleteMutation.mutateAsync(action.user.id);
        setFeedbackMessage(`Deleted ${action.user.email} (${result.deletedCvsCount} CVs, ${result.deletedQuotasCount} quota records).`);
      }
      setActiveAction(null);
    } catch (error: unknown) {
      setModalError(getErrorMessage(error, 'Unable to complete the requested user action.'));
    }
  };

  return (
    <>
      <AdminUsersView
        users={usersQuery.data?.items ?? []} pagination={pagination} currentActorId={currentActor?.id ?? null}
        searchInput={searchInput} roleFilter={roleFilter} planFilter={planFilter} statusFilter={statusFilter}
        isLoading={usersQuery.isLoading} isFetching={usersQuery.isFetching} error={usersQuery.error}
        pendingRows={pendingRows} feedbackMessage={feedbackMessage} inlineError={inlineError}
        onSearchChange={setSearchInput}
        onRoleFilterChange={(v) => { setRoleFilter(v); setPage(1); }}
        onPlanFilterChange={(v) => { setPlanFilter(v); setPage(1); }}
        onStatusFilterChange={(v) => { setStatusFilter(v); setPage(1); }}
        onClearFilters={handleClearFilters}
        onPageChange={(nextPage) => setPage(Math.max(1, nextPage))}
        onRetry={() => { void usersQuery.refetch(); }}
        onChangeUserRole={(t, r) => { void handleInlineUpdate(t, 'role', r); }}
        onChangeUserPlan={(t, p) => { void handleInlineUpdate(t, 'plan', p); }}
        onRequestAction={(a) => { setModalError(null); setActiveAction(a); }}
        onDismissFeedback={() => setFeedbackMessage(null)}
        onDismissInlineError={() => setInlineError(null)}
      />
      <UserActionModals
        activeAction={activeAction} isPending={isModalPending} errorMessage={modalError}
        onClose={() => { setModalError(null); setActiveAction(null); }}
        onConfirm={(action) => { void handleConfirmModal(action); }}
      />
    </>
  );
}

export default AdminUsersPage;
