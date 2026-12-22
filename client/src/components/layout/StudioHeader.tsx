import { FileText, LogOut, User } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AccountSettingsModal } from '../../features/account/AccountSettingsModal';
import { SignOutDraftModal } from '../../features/auth/SignOutDraftModal';
import { useAuth } from '../../features/auth/useAuth';
import { useSignOutWithDraftGuard } from '../../features/auth/useSignOutWithDraftGuard';
import { useSystemHealth } from '../../hooks/useSystemHealth';
import { cn } from '../../lib/cn';
import { Badge, Button } from '../ui';

export interface StudioHeaderProps {
  accountModalOpen?: boolean;
  onAccountModalOpenChange?: (open: boolean) => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Studio', end: true, requiresAuth: false },
  { to: '/dashboard', label: 'Dashboard', end: false, requiresAuth: true },
  { to: '/builder', label: 'Builder', end: false, requiresAuth: false },
] as const;

export function StudioHeader({
  accountModalOpen,
  onAccountModalOpenChange,
}: StudioHeaderProps = {}) {
  const { state, data } = useSystemHealth();
  const { user, isAuthenticated } = useAuth();
  const signOutGuard = useSignOutWithDraftGuard();
  const [internalAccountOpen, setInternalAccountOpen] = useState(false);

  const isControlled =
    accountModalOpen !== undefined && onAccountModalOpenChange !== undefined;
  const resolvedAccountOpen = isControlled ? accountModalOpen : internalAccountOpen;
  const setAccountOpen = (next: boolean) => {
    if (isControlled) {
      onAccountModalOpenChange(next);
    } else {
      setInternalAccountOpen(next);
    }
  };

  const statusLabel =
    state === 'online'
      ? `API ${data?.latencyMs ?? 0}ms`
      : state === 'checking'
        ? 'Checking API'
        : 'API offline';

  const statusVariant =
    state === 'online' ? 'success' : state === 'checking' ? 'neutral' : 'warning';

  const isSignOutBusy = signOutGuard.isDirectSigningOut || signOutGuard.isBusy;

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
            {NAV_ITEMS.filter((item) => !item.requiresAuth || isAuthenticated).map((item) => (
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
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                end={false}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-surface-subtle text-ink'
                      : 'text-ink-secondary hover:text-ink hover:bg-canvas',
                  )
                }
              >
                Admin
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge variant={statusVariant} mono dot>
            {statusLabel}
          </Badge>

          {isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Open account settings (${user.name})`}
                onClick={() => setAccountOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-canvas px-2 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-surface-subtle cursor-pointer md:px-2.5"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
                <span className="hidden max-w-[120px] truncate md:inline">{user.name}</span>
              </button>
              <Button
                size="sm"
                variant="secondary"
                loading={isSignOutBusy}
                disabled={isSignOutBusy}
                leftIcon={<LogOut className="h-3.5 w-3.5" />}
                onClick={() => void signOutGuard.requestSignOut()}
              >
                Sign out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="hidden sm:inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-white transition-colors hover:bg-primary-hover"
              >
                Get started
              </Link>
            </div>
          )}
        </div>
      </div>

      {isAuthenticated && user && (
        <AccountSettingsModal
          open={resolvedAccountOpen}
          onClose={() => setAccountOpen(false)}
        />
      )}

      <SignOutDraftModal
        open={signOutGuard.isOpen}
        drafts={signOutGuard.drafts}
        phase={signOutGuard.phase}
        activeAction={signOutGuard.activeAction}
        progress={signOutGuard.progress}
        error={signOutGuard.error}
        onSaveAndSignOut={() => void signOutGuard.handleSaveAndSignOut()}
        onDiscardAndSignOut={() => void signOutGuard.handleDiscardAndSignOut()}
        onCancel={signOutGuard.handleCancel}
      />
    </header>
  );
}
