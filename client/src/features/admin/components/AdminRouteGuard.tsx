import type { UserProfile } from '@nexcv/shared';
import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';

export interface AdminAccessState {
  isLoading: boolean;
  user: Pick<UserProfile, 'role'> | null;
}

export type AdminAccessDecision =
  | { status: 'loading' }
  | { status: 'redirect'; to: '/login' | '/dashboard' }
  | { status: 'allow' };

export function resolveAdminAccess(state: AdminAccessState): AdminAccessDecision {
  if (state.isLoading) {
    return { status: 'loading' };
  }
  if (!state.user) {
    return { status: 'redirect', to: '/login' };
  }
  if (state.user.role !== 'admin') {
    return { status: 'redirect', to: '/dashboard' };
  }
  return { status: 'allow' };
}

export interface AdminRouteGuardProps {
  children?: ReactNode;
}

export function AdminRouteGuard({ children }: AdminRouteGuardProps) {
  const { user, isLoading } = useAuth();
  const decision = resolveAdminAccess({ isLoading, user });

  if (decision.status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-dvh items-center justify-center bg-canvas px-5 text-ink"
      >
        <div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-5 py-3.5 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Verifying administrator session</span>
        </div>
      </div>
    );
  }

  if (decision.status === 'redirect') {
    return <Navigate to={decision.to} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
