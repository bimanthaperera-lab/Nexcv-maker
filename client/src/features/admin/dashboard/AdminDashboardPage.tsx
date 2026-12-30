import { type AdminStatsResponse, PLAN_MONTHLY_LIMITS } from '@nexcv/shared';
import { AlertCircle, FileCode2, RefreshCw, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Badge, Button } from '../../../components/ui';
import { getSafeApiErrorMessage } from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';
import { useAdminStats } from '../api/adminApi';

const COUNT_FORMATTER = new Intl.NumberFormat('en-US');
const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const PLAN_LIMIT_REFERENCE = [
  { key: 'free', title: 'Free plan limits / mo', limits: PLAN_MONTHLY_LIMITS.free },
  { key: 'pro', title: 'Pro plan limits / mo', limits: PLAN_MONTHLY_LIMITS.pro },
] as const;

const KPI_CELL_CLASS = 'flex flex-col justify-between bg-surface px-[22px] py-5';
const KPI_VALUE_CLASS =
  'font-mono text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] tabular-nums text-ink';

const formatCount = (value: number): string => COUNT_FORMATTER.format(value);
const formatJoinedDate = (isoDate: string): string => {
  const parsed = new Date(isoDate);
  return Number.isNaN(parsed.getTime()) ? isoDate : DATE_FORMATTER.format(parsed);
};
const computePercent = (part: number, total: number): number =>
  total <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((part / total) * 100)));
const getUserMonogram = (name: string, email: string): string => {
  const source = name.trim() || email.trim();
  return source.length > 0 ? source.charAt(0).toUpperCase() : '?';
};
const STATS_ERROR_FALLBACK =
  'Unable to reach the admin metrics endpoint. Check your connection and try again.';

function SafeAdminLink({ to, children }: { to: string; children: ReactNode }) {
  const inRouter = useInRouterContext();
  const className =
    'inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-[var(--shadow-studio-xs)] transition-colors hover:border-border-strong hover:bg-canvas';
  return inRouter ? <Link to={to} className={className}>{children}</Link> : <a href={to} className={className}>{children}</a>;
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading platform overview" className="space-y-6">
      <div className="overflow-hidden rounded-[10px] border border-border bg-border">
        <div className="grid grid-cols-1 gap-px sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((cell) => (
            <div key={cell} className="space-y-3 bg-surface p-5">
              <div className="h-3.5 w-20 animate-pulse rounded bg-surface-subtle" />
              <div className="h-8 w-24 animate-pulse rounded bg-surface-subtle" />
              <div className="h-3 w-36 animate-pulse rounded bg-surface-subtle" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-[10px] border border-border bg-surface p-5 lg:col-span-5">
          <div className="h-4 w-32 animate-pulse rounded bg-surface-subtle" />
          {[0, 1, 2].map((row) => (
            <div key={row} className="space-y-2">
              <div className="flex justify-between">
                <div className="h-3.5 w-24 animate-pulse rounded bg-surface-subtle" />
                <div className="h-3.5 w-12 animate-pulse rounded bg-surface-subtle" />
              </div>
              <div className="h-1.5 w-full animate-pulse rounded-full bg-surface-subtle" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-[10px] border border-border bg-surface p-5 lg:col-span-7">
          <div className="mb-2 h-4 w-32 animate-pulse rounded bg-surface-subtle" />
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-10 w-full animate-pulse rounded bg-surface-subtle" />
          ))}
        </div>
      </div>
    </div>
  );
}

export interface AdminDashboardViewProps {
  stats: AdminStatsResponse | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function AdminDashboardView({ stats, isLoading, error, onRetry }: AdminDashboardViewProps) {
  const totalPlans = stats ? stats.users.freePlan + stats.users.proPlan : 0;
  const proPercent = stats ? computePercent(stats.users.proPlan, totalPlans) : 0;
  const avgCvsPerUser =
    stats && stats.users.total > 0 ? (stats.cvs.total / stats.users.total).toFixed(1) : null;

  const usageRows = stats
    ? [
        { label: 'PDF exports', count: stats.monthlyUsage.pdfExportCount, barClass: 'bg-accent' },
        { label: 'AI summaries', count: stats.monthlyUsage.aiSummaryCount, barClass: 'bg-primary' },
        { label: 'AI bullets', count: stats.monthlyUsage.aiBulletsCount, barClass: 'bg-ink-secondary' },
      ]
    : [];
  const totalMonthlyActions = usageRows.reduce((sum, row) => sum + row.count, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-ink">Platform overview</h1>
          <p className="text-[13.5px] text-ink-secondary">
            Account totals, subscription mix, monthly metered usage, and recent registrations.
          </p>
        </div>
        {stats && (
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <span>Billing cycle</span>
            <Badge variant="neutral" mono>{stats.monthlyUsage.monthKey}</Badge>
          </div>
        )}
      </header>

      {isLoading && !stats ? (
        <DashboardSkeleton />
      ) : error && !stats ? (
        <section role="alert" className="rounded-[10px] border border-border bg-surface px-6 py-10 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-danger/20 bg-danger-soft text-danger">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-ink">Unable to load platform overview</h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">
            {getSafeApiErrorMessage(error, STATS_ERROR_FALLBACK)}
          </p>
          <div className="mt-5">
            <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={onRetry}>
              Retry
            </Button>
          </div>
        </section>
      ) : stats ? (
        <>
          <section aria-label="Platform key metrics">
            <div className="overflow-hidden rounded-[10px] border border-border bg-border">
              <div className="grid grid-cols-1 gap-px sm:grid-cols-2 xl:grid-cols-4">
                <div className={KPI_CELL_CLASS}>
                  <p className="text-[12.5px] font-medium text-ink-secondary">Total users</p>
                  <p className={cn('mt-2.5', KPI_VALUE_CLASS)}>{formatCount(stats.users.total)}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                    <span>
                      <span className="font-mono font-medium tabular-nums text-ink">{formatCount(stats.users.active)}</span> active
                    </span>
                    <span>
                      <span className={cn('font-mono font-medium tabular-nums', stats.users.suspended > 0 ? 'text-danger' : 'text-ink-muted')}>
                        {formatCount(stats.users.suspended)}
                      </span>{' '}
                      suspended
                    </span>
                  </div>
                </div>

                <div className={KPI_CELL_CLASS}>
                  <p className="text-[12.5px] font-medium text-ink-secondary">Plan mix</p>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <p className={KPI_VALUE_CLASS}>{proPercent}%</p>
                    <span className="text-xs font-medium text-ink-secondary">Pro share</span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${proPercent}%` }} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-ink-secondary">
                    <span>
                      Free <span className="font-mono font-medium tabular-nums text-ink">{formatCount(stats.users.freePlan)}</span>
                    </span>
                    <span>
                      Pro <span className="font-mono font-medium tabular-nums text-accent">{formatCount(stats.users.proPlan)}</span>
                    </span>
                  </div>
                </div>

                <div className={KPI_CELL_CLASS}>
                  <p className="text-[12.5px] font-medium text-ink-secondary">Saved CVs</p>
                  <p className={cn('mt-2.5', KPI_VALUE_CLASS)}>{formatCount(stats.cvs.total)}</p>
                  <p className="mt-3 text-xs text-ink-secondary">
                    {avgCvsPerUser !== null ? (
                      <>
                        <span className="font-mono font-medium tabular-nums text-ink">{avgCvsPerUser}</span> average per user
                      </>
                    ) : (
                      'Across all accounts'
                    )}
                  </p>
                </div>

                <div className={KPI_CELL_CLASS}>
                  <p className="text-[12.5px] font-medium text-ink-secondary">Templates</p>
                  <p className={cn('mt-2.5', KPI_VALUE_CLASS)}>{formatCount(stats.templates.total)}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                    <span>
                      <span className="font-mono font-medium tabular-nums text-success">{formatCount(stats.templates.active)}</span> active
                    </span>
                    <span>
                      <span className="font-mono font-medium tabular-nums text-ink-muted">{formatCount(stats.templates.inactive)}</span> inactive
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <section
              aria-label="Current-month usage breakdown"
              className="flex flex-col overflow-hidden rounded-[10px] border border-border bg-surface lg:col-span-5"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h2 className="text-sm font-semibold text-ink">Monthly usage</h2>
                <Badge variant="neutral" mono>{stats.monthlyUsage.monthKey}</Badge>
              </div>
              <div className="flex-1 p-5">
                <p className="text-[12.5px] text-ink-secondary">
                  <span className="font-mono font-medium tabular-nums text-ink">{formatCount(totalMonthlyActions)}</span>{' '}
                  total metered actions recorded this cycle.
                </p>
                <div className="mt-5 space-y-[18px]">
                  {usageRows.map((row) => {
                    const share = computePercent(row.count, totalMonthlyActions);
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                          <span className="font-medium text-ink">{row.label}</span>
                          <span className="font-mono tabular-nums text-ink">
                            {formatCount(row.count)}
                            <span className="ml-2 text-ink-muted">{share}%</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
                          <div className={cn('h-full rounded-full', row.barClass)} style={{ width: `${share}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  {PLAN_LIMIT_REFERENCE.map(({ key, title, limits }) => (
                    <div key={key} className="rounded-lg border border-border bg-canvas px-3 py-2.5">
                      <p className="text-[11.5px] font-semibold text-ink">{title}</p>
                      <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-secondary">
                        {formatCount(limits.pdfExports)} PDF / {formatCount(limits.aiSummary)} Summaries /{' '}
                        {formatCount(limits.aiBullets)} Bullets
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section
              aria-label="Recent signups"
              className="flex flex-col overflow-hidden rounded-[10px] border border-border bg-surface lg:col-span-7"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h2 className="text-sm font-semibold text-ink">Recent signups</h2>
                <span className="font-mono text-xs tabular-nums text-ink-secondary">
                  {formatCount(stats.recentSignups.length)} latest
                </span>
              </div>
              <div className="flex-1">
                {stats.recentSignups.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm font-medium text-ink">No recent signups yet</p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Newly registered user accounts will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-border bg-canvas/60 text-[11.5px] font-medium text-ink-secondary">
                          <th scope="col" className="px-5 py-2.5 font-medium">Account</th>
                          <th scope="col" className="px-3 py-2.5 font-medium">Plan</th>
                          <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                          <th scope="col" className="px-5 py-2.5 text-right font-medium">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {stats.recentSignups.map((signup) => (
                          <tr key={signup.id} className="hover:bg-canvas/60">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  aria-hidden="true"
                                  className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full border border-border bg-canvas text-[11.5px] font-semibold text-ink"
                                >
                                  {getUserMonogram(signup.name, signup.email)}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate font-medium text-ink">{signup.name}</div>
                                  <div className="truncate text-xs text-ink-secondary">{signup.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Badge variant={signup.plan === 'pro' ? 'accent' : 'neutral'}>
                                {signup.plan === 'pro' ? 'Pro' : 'Free'}
                              </Badge>
                            </td>
                            <td className="px-3 py-3">
                              {signup.isSuspended ? (
                                <Badge variant="danger" dot>Suspended</Badge>
                              ) : (
                                <Badge variant="success" dot>Active</Badge>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-xs tabular-nums text-ink-secondary">
                              {formatJoinedDate(signup.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-canvas/60 px-5 py-3.5">
                <SafeAdminLink to="/admin/templates">
                  <FileCode2 className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                  <span>Open Template Studio</span>
                </SafeAdminLink>
                <SafeAdminLink to="/admin/users">
                  <Users className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                  <span>Manage Users</span>
                </SafeAdminLink>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function AdminDashboardPage() {
  const { data, isLoading, error, refetch } = useAdminStats();
  return <AdminDashboardView stats={data} isLoading={isLoading} error={error} onRetry={() => { void refetch(); }} />;
}
