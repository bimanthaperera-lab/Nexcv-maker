import { Loader2 } from 'lucide-react';
import type { JSX, ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './useAuth';

export interface AuthAccessState {
  isLoading: boolean;
  isAuthenticated: boolean;
}

export type AuthAccessDecision =
  | { status: 'loading' }
  | { status: 'redirect'; to: '/login' }
  | { status: 'allow' };

export function resolveAuthAccess(state: AuthAccessState): AuthAccessDecision {
  if (state.isLoading) {
    return { status: 'loading' };
  }
  if (!state.isAuthenticated) {
    return { status: 'redirect', to: '/login' };
  }
  return { status: 'allow' };
}

export interface AuthRouteGuardProps {
  children?: ReactNode;
}

export function AuthRouteGuard({ children }: AuthRouteGuardProps): JSX.Element {
  const { isAuthenticated, isLoading } = useAuth();
  const decision = resolveAuthAccess({ isLoading, isAuthenticated });

  if (decision.status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-dvh items-center justify-center bg-canvas px-5 text-ink"
      >
        <div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-5 py-3.5 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Checking session</span>
        </div>
      </div>
    );
  }

  if (decision.status === 'redirect') {
    return <Navigate to={decision.to} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
