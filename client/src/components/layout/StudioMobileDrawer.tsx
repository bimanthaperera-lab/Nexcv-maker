import type { UserProfile } from '@nexcv/shared';
import {
  FileText,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Loader2,
  LogOut,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { NexCvLogo } from '../brand/NexCvLogo';

export interface StudioMobileDrawerProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  user: UserProfile | null;
  isAuthenticated: boolean;
  isSignOutBusy: boolean;
  onOpenAccountSettings: () => void;
  onSignOut: () => void;
  isAuthLoading?: boolean;
  id?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function getUserInitial(name?: string | null): string {
  const trimmed = name?.trim() ?? '';
  return Array.from(trimmed)[0]?.toUpperCase() ?? 'U';
}

const DRAWER_ITEM_BASE =
  'flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent';

const drawerNavClass = (isActive: boolean) =>
  cn(
    DRAWER_ITEM_BASE,
    isActive ? 'bg-accent-soft text-accent' : 'text-ink-secondary hover:bg-canvas hover:text-ink',
  );

export function StudioMobileDrawer({
  open,
  onClose,
  triggerRef,
  user,
  isAuthenticated,
  isSignOutBusy,
  onOpenAccountSettings,
  onSignOut,
  isAuthLoading = false,
  id,
}: StudioMobileDrawerProps) {
  const location = useLocation();
  const drawerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const lastRouteKeyRef = useRef(`${location.pathname}${location.hash}`);

  useEffect(() => {
    const nextRouteKey = `${location.pathname}${location.hash}`;
    if (open && lastRouteKeyRef.current !== nextRouteKey) {
      onCloseRef.current();
    }
    lastRouteKeyRef.current = nextRouteKey;
  }, [open, location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return undefined;

    const drawerElement = drawerRef.current;

    const getFocusableElements = (): HTMLElement[] => {
      const container = drawerRef.current;
      if (!container) return [];
      return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.getAttribute('aria-hidden') !== 'true',
      );
    };

    if (!drawerRef.current?.contains(document.activeElement)) {
      const initialFocusable = getFocusableElements()[0] ?? drawerRef.current;
      initialFocusable?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const container = drawerRef.current;
      const focusable = getFocusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        container?.focus();
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;

      if (event.shiftKey) {
        if (!container?.contains(active) || active === first || active === container) {
          event.preventDefault();
          last.focus();
        }
      } else if (!container?.contains(active) || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (!drawerElement?.isConnected) {
        const trigger = triggerRef.current;
        if (trigger?.isConnected) {
          trigger.focus();
        }
      }
    };
  }, [open, triggerRef]);

  if (!open) return null;

  const isHomeHashActive = (hash: string) =>
    location.pathname === '/' && location.hash === hash;

  return createPortal(
    <div className="fixed inset-0 z-50" role="presentation">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-ink/25 backdrop-blur-[2px]"
      />
      <div
        ref={drawerRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        tabIndex={-1}
        className="fixed inset-y-0 right-0 z-10 flex w-full max-w-[300px] flex-col border-l border-border bg-surface shadow-studio-md outline-none"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <Link
            to="/"
            onClick={onClose}
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <NexCvLogo size="sm" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto px-4 py-5">
          {isAuthLoading ? (
            <div className="space-y-4">
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                <NavLink to="/builder" onClick={onClose} className={({ isActive }) => drawerNavClass(isActive)}>
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Builder</span>
                </NavLink>
              </nav>
              <div aria-hidden="true" className="h-10 rounded-lg border border-border bg-surface-subtle animate-pulse" />
            </div>
          ) : isAuthenticated && user ? (
            <>
              <div className="mb-5 flex items-center gap-3 rounded-lg border border-border bg-canvas px-3 py-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-xs font-semibold text-ink shadow-studio-xs"
                >
                  {getUserInitial(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                  <p className="truncate text-xs text-ink-secondary">{user.email}</p>
                </div>
              </div>

              <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                <NavLink to="/dashboard" onClick={onClose} className={({ isActive }) => drawerNavClass(isActive)}>
                  <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Dashboard</span>
                </NavLink>
                <NavLink to="/builder" onClick={onClose} className={({ isActive }) => drawerNavClass(isActive)}>
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Builder</span>
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" onClick={onClose} className={({ isActive }) => drawerNavClass(isActive)}>
                    <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Admin</span>
                  </NavLink>
                )}
              </nav>

              <div className="my-4 border-t border-border" />

              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={onOpenAccountSettings}
                  className={cn(DRAWER_ITEM_BASE, 'w-full cursor-pointer text-left text-ink hover:bg-surface-subtle')}
                >
                  <Settings className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
                  <span>Account settings</span>
                </button>

                <button
                  type="button"
                  disabled={isSignOutBusy}
                  onClick={onSignOut}
                  className={cn(
                    DRAWER_ITEM_BASE,
                    'w-full cursor-pointer text-left text-ink hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-60',
                  )}
                >
                  {isSignOutBusy ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isSignOutBusy ? 'Signing out...' : 'Sign out'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                <Link to="/#templates" onClick={onClose} className={drawerNavClass(isHomeHashActive('#templates'))}>
                  <LayoutTemplate className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Templates</span>
                </Link>
                <Link to="/#how-it-works" onClick={onClose} className={drawerNavClass(isHomeHashActive('#how-it-works'))}>
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>How it works</span>
                </Link>
                <Link to="/#faq" onClick={onClose} className={drawerNavClass(isHomeHashActive('#faq'))}>
                  <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>FAQ</span>
                </Link>
                <NavLink to="/builder" onClick={onClose} className={({ isActive }) => drawerNavClass(isActive)}>
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Builder</span>
                </NavLink>
              </nav>

              <div className="mt-5 flex flex-col gap-2.5 border-t border-border pt-5">
                <Link
                  to="/register"
                  onClick={onClose}
                  className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
                >
                  Get started
                </Link>
                <Link
                  to="/login"
                  onClick={onClose}
                  className="inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas"
                >
                  Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
