import { ChevronDown, Loader2, LogOut, Menu, Settings } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AccountSettingsModal } from '../../features/account/AccountSettingsModal';
import { SignOutDraftModal } from '../../features/auth/SignOutDraftModal';
import { useAuth } from '../../features/auth/useAuth';
import { useSignOutWithDraftGuard } from '../../features/auth/useSignOutWithDraftGuard';
import { cn } from '../../lib/cn';
import { NexCvLogo } from '../brand/NexCvLogo';
import { StudioMobileDrawer, getUserInitial } from './StudioMobileDrawer';

export interface StudioHeaderProps {
  accountModalOpen?: boolean;
  onAccountModalOpenChange?: (open: boolean) => void;
}

const navLinkClass = (isActive: boolean) =>
  cn(
    'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors duration-150',
    isActive ? 'bg-accent-soft text-accent' : 'text-ink-secondary hover:bg-surface-subtle/70 hover:text-ink',
  );

const navLinkPropClass = ({ isActive }: { isActive: boolean }) => navLinkClass(isActive);

const MENU_ITEM_CLASS =
  'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent';

export function StudioHeader({
  accountModalOpen,
  onAccountModalOpenChange,
}: StudioHeaderProps = {}) {
  const location = useLocation();
  const { user, isAuthenticated, isLoading } = useAuth();
  const signOutGuard = useSignOutWithDraftGuard();
  const [internalAccountOpen, setInternalAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const accountMenuId = useId();
  const mobileDrawerId = useId();
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const pendingFocusTargetRef = useRef<'first' | 'last' | null>(null);

  const isControlled =
    accountModalOpen !== undefined && onAccountModalOpenChange !== undefined;
  const resolvedAccountOpen = isControlled ? accountModalOpen : internalAccountOpen;
  const setAccountOpen = (next: boolean) => {
    if (isControlled) onAccountModalOpenChange(next);
    else setInternalAccountOpen(next);
  };

  const isSignOutBusy = signOutGuard.isDirectSigningOut || signOutGuard.isBusy;

  const getEnabledMenuItems = (): HTMLButtonElement[] =>
    accountMenuRef.current
      ? Array.from(accountMenuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'))
      : [];

  useEffect(() => {
    if (!isAuthenticated || !user) setMenuOpen(false);
  }, [isAuthenticated, user]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!menuOpen || !pendingFocusTargetRef.current) return;
    const target = pendingFocusTargetRef.current;
    pendingFocusTargetRef.current = null;
    const items = getEnabledMenuItems();
    if (items.length > 0) (target === 'first' ? items[0] : items[items.length - 1])?.focus();
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuContainerRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen]);

  const openMenuAndFocus = (target: 'first' | 'last') => {
    pendingFocusTargetRef.current = target;
    setMenuOpen(true);
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!menuOpen && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openMenuAndFocus('first');
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (menuOpen) getEnabledMenuItems()[0]?.focus();
      else openMenuAndFocus('first');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (menuOpen) getEnabledMenuItems().at(-1)?.focus();
      else openMenuAndFocus('last');
    } else if (event.key === 'Escape' && menuOpen) {
      event.preventDefault();
      setMenuOpen(false);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(false);
      accountTriggerRef.current?.focus();
      return;
    }
    if (event.key === 'Tab') {
      setMenuOpen(false);
      return;
    }
    const items = getEnabledMenuItems();
    if (items.length === 0) return;
    const index = items.findIndex((item) => item === document.activeElement);
    const keyMap: Record<string, number> = {
      ArrowDown: index === -1 ? 0 : (index + 1) % items.length,
      ArrowUp: index <= 0 ? items.length - 1 : index - 1,
      Home: 0,
      End: items.length - 1,
    };
    const nextIdx = keyMap[event.key];
    if (nextIdx !== undefined) {
      event.preventDefault();
      items[nextIdx]?.focus();
    }
  };

  const openAccountSettingsFrom = (
    trigger: HTMLButtonElement | null,
    closeSurface: () => void,
  ) => {
    trigger?.focus();
    closeSurface();
    setAccountOpen(true);
  };

  const signOutFrom = (trigger: HTMLButtonElement | null, closeSurface: () => void) => {
    if (isSignOutBusy) return;
    trigger?.focus();
    closeSurface();
    void signOutGuard.requestSignOut();
  };

  const isHomeHashActive = (hash: string) =>
    location.pathname === '/' && location.hash === hash;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-7">
          <Link
            to="/"
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <NexCvLogo size="sm" />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
            {isLoading ? (
              <NavLink to="/builder" className={navLinkPropClass}>Builder</NavLink>
            ) : isAuthenticated && user ? (
              <>
                <NavLink to="/dashboard" className={navLinkPropClass}>Dashboard</NavLink>
                <NavLink to="/builder" className={navLinkPropClass}>Builder</NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" className={navLinkPropClass}>Admin</NavLink>
                )}
              </>
            ) : (
              <>
                <Link to="/#templates" className={navLinkClass(isHomeHashActive('#templates'))}>Templates</Link>
                <Link to="/#how-it-works" className={navLinkClass(isHomeHashActive('#how-it-works'))}>How it works</Link>
                <Link to="/#faq" className={navLinkClass(isHomeHashActive('#faq'))}>FAQ</Link>
                <NavLink to="/builder" className={navLinkPropClass}>Builder</NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            {isLoading ? (
              <div aria-hidden="true" className="h-8 w-28 rounded-md border border-border bg-surface-subtle animate-pulse" />
            ) : isAuthenticated && user ? (
              <div
                ref={menuContainerRef}
                className="relative"
                onBlur={(event) => {
                  if (!menuOpen || isSignOutBusy) return;
                  if (!menuContainerRef.current?.contains(event.relatedTarget as Node | null)) {
                    setMenuOpen(false);
                  }
                }}
              >
                <button
                  ref={accountTriggerRef}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-controls={menuOpen ? accountMenuId : undefined}
                  aria-label={`Account menu (${user.name})`}
                  onClick={() => {
                    if (signOutGuard.isOpen || isSignOutBusy) return;
                    pendingFocusTargetRef.current = null;
                    setMenuOpen((prev) => !prev);
                  }}
                  onKeyDown={handleTriggerKeyDown}
                  className={cn(
                    'inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border px-1.5 text-xs font-medium text-ink shadow-studio-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:pr-2',
                    menuOpen
                      ? 'border-border-strong bg-surface-subtle'
                      : 'border-border bg-surface hover:border-border-strong hover:bg-canvas',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors',
                      menuOpen ? 'bg-primary text-white' : 'border border-border-strong bg-canvas text-ink',
                    )}
                  >
                    {getUserInitial(user.name)}
                  </span>
                  <span className="hidden max-w-[140px] truncate md:inline">{user.name}</span>
                  <ChevronDown
                    className={cn('h-3.5 w-3.5 shrink-0 text-ink-secondary transition-transform duration-150', menuOpen && 'rotate-180')}
                    aria-hidden="true"
                  />
                </button>

                {menuOpen && (
                  <div
                    ref={accountMenuRef}
                    id={accountMenuId}
                    role="menu"
                    aria-label="Account options"
                    onKeyDown={handleMenuKeyDown}
                    className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-border bg-surface p-1.5 shadow-studio-md"
                  >
                    <div className="mb-1 border-b border-border px-2.5 pb-2 pt-1.5">
                      <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                      <p className="truncate text-[11px] text-ink-secondary">{user.email}</p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => openAccountSettingsFrom(accountTriggerRef.current, () => setMenuOpen(false))}
                      className={cn(MENU_ITEM_CLASS, 'hover:bg-surface-subtle focus-visible:bg-surface-subtle')}
                    >
                      <Settings className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
                      <span>Account settings</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      disabled={isSignOutBusy}
                      onClick={() => signOutFrom(accountTriggerRef.current, () => setMenuOpen(false))}
                      className={cn(
                        MENU_ITEM_CLASS,
                        'hover:bg-danger-soft hover:text-danger focus-visible:bg-danger-soft focus-visible:text-danger disabled:cursor-not-allowed disabled:opacity-60',
                      )}
                    >
                      {isSignOutBusy ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" /> : <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      <span>{isSignOutBusy ? 'Signing out...' : 'Sign out'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login" className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas">
                  Sign in
                </Link>
                <Link to="/register" className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-white transition-colors hover:bg-primary-hover">
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            ref={mobileTriggerRef}
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? mobileDrawerId : undefined}
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-ink shadow-studio-xs transition-colors hover:border-border-strong hover:bg-canvas sm:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <StudioMobileDrawer
        id={mobileDrawerId}
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        triggerRef={mobileTriggerRef}
        user={user}
        isAuthenticated={isAuthenticated}
        isSignOutBusy={isSignOutBusy}
        isAuthLoading={isLoading}
        onOpenAccountSettings={() => openAccountSettingsFrom(mobileTriggerRef.current, () => setMobileMenuOpen(false))}
        onSignOut={() => signOutFrom(mobileTriggerRef.current, () => setMobileMenuOpen(false))}
      />

      {isAuthenticated && user && (
        <AccountSettingsModal open={resolvedAccountOpen} onClose={() => setAccountOpen(false)} />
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
