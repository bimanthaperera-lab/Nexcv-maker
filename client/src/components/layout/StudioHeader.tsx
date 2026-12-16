import { FileText } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useSystemHealth } from '../../hooks/useSystemHealth';
import { cn } from '../../lib/cn';
import { Badge } from '../ui';

const NAV_ITEMS = [
  { to: '/', label: 'Studio', end: true },
  { to: '/dashboard', label: 'Dashboard', end: false },
  { to: '/builder', label: 'Builder', end: false },
] as const;

export function StudioHeader() {
  const { state, data } = useSystemHealth();

  const statusLabel =
    state === 'online'
      ? `API ${data?.latencyMs ?? 0}ms`
      : state === 'checking'
        ? 'Checking API'
        : 'API offline';

  const statusVariant =
    state === 'online' ? 'success' : state === 'checking' ? 'neutral' : 'warning';

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-7">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-ink tracking-[-0.02em]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-canvas text-ink shadow-studio-xs">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>NexCV</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-surface-subtle text-ink'
                      : 'text-ink-secondary hover:text-ink hover:bg-canvas',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant={statusVariant} mono dot>
            {statusLabel}
          </Badge>
          <Link
            to="/login"
            className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
