import { AlertCircle, RefreshCw, Settings } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import { cn } from '../../lib/cn';
import { useAccountSummary } from './useAccount';

export interface AccountQuotaStripProps {
  onOpenSettings: () => void;
}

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

export function AccountQuotaStrip({ onOpenSettings }: AccountQuotaStripProps) {
  const summaryQuery = useAccountSummary(true);

  if (summaryQuery.isLoading) {
    return (
      <section
        aria-label="Account plan and monthly usage"
        className="mt-5 rounded-lg border border-border bg-surface shadow-studio-xs"
      >
        <div
          role="status"
          aria-label="Loading monthly usage"
          className="flex flex-col divide-y divide-border lg:flex-row lg:items-stretch lg:divide-x lg:divide-y-0"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 lg:w-44 lg:shrink-0 lg:flex-col lg:items-start lg:justify-center lg:gap-1.5">
            <div className="h-5 w-14 animate-pulse rounded-full bg-surface-subtle" />
            <div className="h-3.5 w-20 animate-pulse rounded bg-surface-subtle" />
          </div>
          <div className="grid flex-1 grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-3.5 w-20 animate-pulse rounded bg-surface-subtle" />
                  <div className="h-3.5 w-10 animate-pulse rounded bg-surface-subtle" />
                </div>
                <div className="h-1.5 w-full animate-pulse rounded-full bg-surface-subtle" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-end px-4 py-3.5 lg:shrink-0 lg:justify-center">
            <div className="h-8 w-32 animate-pulse rounded-md bg-surface-subtle" />
          </div>
        </div>
      </section>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    const errorMessage =
      summaryQuery.error instanceof Error
        ? summaryQuery.error.message
        : 'Unable to load monthly usage right now.';

    return (
      <section
        aria-label="Account plan and monthly usage"
        className="mt-5 flex flex-col gap-3 rounded-lg border border-border bg-surface px-4 py-3 shadow-studio-xs sm:flex-row sm:items-center sm:justify-between"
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
          >
            Retry
          </Button>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Settings className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onOpenSettings}
          >
            Account settings
          </Button>
        </div>
      </section>
    );
  }

  const { user, quota } = summaryQuery.data;
  const planLabel = user.plan === 'pro' ? 'Pro' : 'Free';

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
      className="mt-5 rounded-lg border border-border bg-surface shadow-studio-xs"
    >
      <div className="flex flex-col divide-y divide-border lg:flex-row lg:items-stretch lg:divide-x lg:divide-y-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:w-44 lg:shrink-0 lg:flex-col lg:items-start lg:justify-center lg:gap-1">
          <div className="flex items-center gap-2">
            <Badge variant={user.plan === 'pro' ? 'accent' : 'neutral'}>{planLabel}</Badge>
            <span className="text-xs font-medium text-ink-secondary">Plan</span>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-ink-secondary">
            {quota.monthKey} UTC
          </span>
        </div>

        <div className="grid flex-1 grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {meters.map((meter) => {
            const { barClass, percent, isAtLimit } = getQuotaToneClass(meter.used, meter.limit);
            return (
              <div key={meter.key} className="flex flex-col justify-center gap-2 px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-ink-secondary">{meter.label}</span>
                  <span
                    className={cn(
                      'font-mono text-xs font-medium tabular-nums',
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
                    aria-valuenow={meter.used}
                    className={cn('h-full rounded-full transition-[width] duration-200', barClass)}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end px-4 py-3 lg:shrink-0 lg:justify-center">
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Settings className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onOpenSettings}
          >
            Account settings
          </Button>
        </div>
      </div>
    </section>
  );
}
