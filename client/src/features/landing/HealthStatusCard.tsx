import { RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../components/ui';
import { useSystemHealth } from '../../hooks/useSystemHealth';

export interface HealthStatusCardProps {
  workspaceName: string;
  className?: string;
}

export function HealthStatusCard({ workspaceName, className }: HealthStatusCardProps) {
  const { state, data, error, isRefetching, recheck } = useSystemHealth();

  const badgeVariant =
    state === 'online' ? 'success' : state === 'checking' ? 'neutral' : 'warning';
  const badgeText =
    state === 'online' ? 'Connected' : state === 'checking' ? 'Checking' : 'Offline';

  return (
    <Card padding="lg" className={className}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>API health monitor</CardTitle>
          <Badge variant={badgeVariant} mono dot>
            {badgeText}
          </Badge>
        </div>
        <CardDescription>
          Live probe against{' '}
          <code className="font-mono text-xs text-ink">GET /api/v1/health</code>
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <dl className="divide-y divide-border rounded-lg border border-border bg-canvas/60 text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-secondary">Status</dt>
            <dd className="font-mono text-ink">
              {state === 'online' ? data?.payload.status ?? 'ok' : state}
            </dd>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-secondary">PDF engine</dt>
            <dd className="font-mono text-ink">
              {state === 'online' ? data?.payload.pdfEngine ?? 'puppeteer' : '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-secondary">Round-trip</dt>
            <dd className="font-mono text-ink">
              {state === 'online' && data ? `${data.latencyMs} ms` : '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-secondary">Studio workspace</dt>
            <dd className="font-mono text-ink">{workspaceName}</dd>
          </div>
        </dl>

        {state === 'offline' && (
          <p className="rounded-lg border border-warning/20 bg-warning-soft px-3 py-2 text-xs leading-relaxed text-warning">
            {error?.message ?? 'API server is not reachable.'} Start{' '}
            <code className="font-mono">@nexcv/server</code> on port 5000 and re-check.
          </p>
        )}
      </CardContent>

      <CardFooter>
        <span className="font-mono text-[11px] text-ink-muted">
          {data
            ? `Checked ${new Date(data.checkedAt).toLocaleTimeString()}`
            : 'Manual probe ready'}
        </span>
        <Button
          variant="secondary"
          size="sm"
          loading={isRefetching}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={recheck}
        >
          Check connection
        </Button>
      </CardFooter>
    </Card>
  );
}
