import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui';
import { getSafeApiErrorMessage } from '../../lib/apiClient';
import { cn } from '../../lib/cn';
import { useAccountSummary } from './useAccount';

interface QuotaMeterItem {
  key: string;
  label: string;
  used: number;
  limit: number;
}

export function getQuotaToneClass(used: number, limit: number): {
  barClass: string;
  percent: number;
  isAtLimit: boolean;
} {
  const ratio = limit > 0 ? used / limit : 1;
  const percent = Math.min(100, Math.max(0, Math.round(ratio * 100)));

  if (ratio >= 1) {
    return { barClass: 'bg-danger', percent, isAtLimit: true };
  }
  if (ratio >= 0.8) {
    return { barClass: 'bg-warning', percent, isAtLimit: false };
  }
  return { barClass: 'bg-accent', percent, isAtLimit: false };
}

export function AccountQuotaStrip() {
  const summaryQuery = useAccountSummary(true);

  if (summaryQuery.isLoading) {
    return (
      <section
        aria-label="Account plan and monthly usage"
        className="mt-5 overflow-hidden rounded-2xl border border-border bg-surface shadow-studio-sm"
      >
        <div
          role="status"
          aria-label="Loading monthly usage"
          className="flex flex-col divide-y divide-border lg:flex-row lg:items-stretch lg:divide-x lg:divide-y-0"
        >
          <div className="flex items-center justify-between gap-3 bg-canvas/70 px-5 py-4 lg:w-56 lg:shrink-0 lg:flex-col lg:items-start lg:justify-center lg:gap-1.5">
            <div className="h-5 w-24 animate-pulse rounded-full bg-surface-subtle" />
            <div className="h-3.5 w-28 animate-pulse rounded bg-surface-subtle" />
          </div>
          <div className="grid flex-1 grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2.5 px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3.5 w-20 animate-pulse rounded bg-surface-subtle" />
                  <div className="h-3.5 w-10 animate-pulse rounded bg-surface-subtle" />
                </div>
                <div className="h-1.5 w-full animate-pulse rounded-full bg-surface-subtle" />
                <div className="h-3 w-28 animate-pulse rounded bg-surface-subtle" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    const errorMessage = getSafeApiErrorMessage(
      summaryQuery.error,
      'Unable to load monthly usage right now.',
    );

    return (
      <section
        aria-label="Account plan and monthly usage"
        className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-surface px-5 py-3.5 shadow-studio-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
          <AlertCircle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            loading={summaryQuery.isFetching}
            onClick={() => void summaryQuery.refetch()}
            className="rounded-xl"
          >
            Retry
          </Button>
        </div>
      </section>
    );
  }

  const { user, quota } = summaryQuery.data;
  const isPro = user.plan === 'pro';
  const planLabel = isPro ? 'Pro' : 'Free';

  const meters: QuotaMeterItem[] = [
    {
      key: 'pdf-exports',
      label: 'PDF exports',
      used: quota.pdfExportCount,
      limit: quota.limits.pdfExports,
    },
    {
      key: 'ai-summaries',
      label: 'AI summaries',
      used: quota.aiSummaryCount,
      limit: quota.limits.aiSummary,
    },
    {
      key: 'ai-bullets',
      label: 'AI bullets',
      used: quota.aiBulletsCount,
      limit: quota.limits.aiBullets,
    },
  ];

  return (
    <section
      aria-label="Account plan and monthly usage"
      className="mt-5 overflow-hidden rounded-2xl border border-border bg-surface shadow-studio-sm"
    >
      <div className="flex flex-col divide-y divide-border lg:flex-row lg:items-stretch lg:divide-x lg:divide-y-0">
        <div className="flex items-center justify-between gap-3 bg-canvas/70 px-5 py-4 lg:w-56 lg:shrink-0 lg:flex-col lg:items-start lg:justify-center lg:gap-1.5">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                isPro ? 'bg-primary text-white' : 'bg-accent-soft text-accent',
              )}
            >
              {planLabel}
            </span>
            <span className="text-xs font-semibold text-ink">Workspace plan</span>
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {quota.monthKey} UTC
          </span>
        </div>

        <div className="grid flex-1 grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {meters.map((meter) => {
            const { barClass, percent, isAtLimit } = getQuotaToneClass(meter.used, meter.limit);
            const remaining = Math.max(0, meter.limit - meter.used);
            return (
              <div key={meter.key} className="flex flex-col justify-center gap-2 px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
                    <span
                      aria-hidden="true"
                      className={cn('h-2 w-2 shrink-0 rounded-full', barClass)}
                    />
                    <span>{meter.label}</span>
                  </span>
                  <span
                    className={cn(
                      'font-mono text-xs font-semibold tabular-nums',
                      isAtLimit ? 'text-danger' : 'text-ink',
                    )}
                  >
                    {meter.used} / {meter.limit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    role="progressbar"
                    aria-label={meter.label}
                    aria-valuemin={0}
                    aria-valuemax={meter.limit}
                    aria-valuenow={Math.max(0, Math.min(meter.used, meter.limit))}
                    aria-valuetext={`${meter.used} of ${meter.limit}`}
                    className={cn('h-full rounded-full transition-[width] duration-300', barClass)}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="text-xs text-ink-muted">{remaining} remaining this month</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
