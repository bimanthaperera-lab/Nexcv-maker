import { LayoutDashboard, Loader2, LogOut } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import { buildAuthPath, BUILDER_RETURN_TO } from '../../auth/authRedirect';
import { SignOutDraftModal } from '../../auth/SignOutDraftModal';
import { useAuth } from '../../auth/useAuth';
import { useSignOutWithDraftGuard } from '../../auth/useSignOutWithDraftGuard';
import { readMeaningfulGuestDrafts } from '../../dashboard/guestDraftStorage';

export function getUserInitial(name?: string | null): string {
  const trimmed = name?.trim() ?? '';
  return Array.from(trimmed)[0]?.toUpperCase() ?? 'U';
}

export function BuilderAccountMenu() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading } = useAuth();
  const signOutGuard = useSignOutWithDraftGuard();
  const [open, setOpen] = useState(false);

  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pendingFocusTargetRef = useRef<'first' | 'last' | null>(null);

  const getEnabledMenuItems = (): HTMLButtonElement[] => {
    if (!menuRef.current) {
      return [];
    }
    return Array.from(
      menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'),
    );
  };

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setOpen(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!open || !pendingFocusTargetRef.current) {
      return;
    }
    const target = pendingFocusTargetRef.current;
    pendingFocusTargetRef.current = null;
    const items = getEnabledMenuItems();
    if (items.length === 0) {
      return;
    }
    if (target === 'first') {
      items[0]?.focus();
    } else {
      items[items.length - 1]?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  if (isLoading) {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-8 w-8 shrink-0 rounded-full border border-border bg-surface-subtle animate-pulse"
      />
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Link
        to={buildAuthPath('/login', BUILDER_RETURN_TO)}
        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md border border-border bg-surface px-2.5 sm:px-3 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Sign in
      </Link>
    );
  }

  const displayName = user.name.trim() || 'Account';
  const initial = getUserInitial(user.name);

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      pendingFocusTargetRef.current = 'first';
      setOpen(true);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (open) {
        const items = getEnabledMenuItems();
        items[0]?.focus();
      } else {
        pendingFocusTargetRef.current = 'first';
        setOpen(true);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (open) {
        const items = getEnabledMenuItems();
        items[items.length - 1]?.focus();
      } else {
        pendingFocusTargetRef.current = 'last';
        setOpen(true);
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }

    const items = getEnabledMenuItems();
    if (items.length === 0) {
      return;
    }

    const currentIndex = items.findIndex((item) => item === document.activeElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
      items[nextIndex]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
      items[prevIndex]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const handleDashboardClick = () => {
    setOpen(false);
    navigate('/dashboard');
  };

  const handleSignOut = async () => {
    if (signOutGuard.isDirectSigningOut || signOutGuard.isBusy) {
      return;
    }

    // Focus trigger before closing menu so Modal captures it for Cancel/Escape focus restoration.
    if (readMeaningfulGuestDrafts().length > 0) {
      triggerRef.current?.focus();
      setOpen(false);
      void signOutGuard.requestSignOut();
      return;
    }

    try {
      await signOutGuard.requestSignOut();
    } finally {
      setOpen(false);
    }
  };

  return (
    <>
      <div
        ref={containerRef}
        className="relative shrink-0"
        onBlur={(event) => {
          if (!open || signOutGuard.isDirectSigningOut || signOutGuard.isBusy) {
            return;
          }
          const nextTarget = event.relatedTarget as Node | null;
          if (!containerRef.current?.contains(nextTarget)) {
            setOpen(false);
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={`Account menu for ${displayName}`}
          onClick={() => {
            if (signOutGuard.isOpen || signOutGuard.isBusy) {
              return;
            }
            pendingFocusTargetRef.current = null;
            setOpen((prev) => !prev);
          }}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            open
              ? 'border-primary bg-primary text-white'
              : 'border-border-strong bg-surface text-ink shadow-studio-xs hover:bg-surface-subtle hover:border-ink/40',
          )}
        >
          {initial}
        </button>

        {open && (
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label="Account options"
            onKeyDown={handleMenuKeyDown}
            className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-border bg-surface p-1.5 shadow-studio-md"
          >
            <div className="mb-1 border-b border-border px-2.5 pb-2 pt-1.5">
              <p className="truncate text-xs font-semibold text-ink">{displayName}</p>
              <p className="truncate text-[11px] text-ink-secondary">{user.email}</p>
            </div>

            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={handleDashboardClick}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={signOutGuard.isDirectSigningOut || signOutGuard.isBusy}
              onClick={() => void handleSignOut()}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-danger-soft hover:text-red-700 focus-visible:bg-danger-soft focus-visible:text-red-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signOutGuard.isDirectSigningOut ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{signOutGuard.isDirectSigningOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        )}
      </div>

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
    </>
  );
}
