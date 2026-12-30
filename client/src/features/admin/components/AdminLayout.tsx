import { ArrowLeft, FileCode2, LayoutGrid, Menu, Plus, Users, X } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { cn } from '../../../lib/cn';
import { useAuth } from '../../auth/useAuth';
import { useAdminStats } from '../api/adminApi';

const COUNT_FORMATTER = new Intl.NumberFormat('en-US');

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  end: boolean;
  countKey?: 'templates' | 'users';
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/admin/templates', label: 'Template Studio', icon: FileCode2, end: false, countKey: 'templates' },
  { to: '/admin/users', label: 'User Directory', icon: Users, end: false, countKey: 'users' },
];

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === '/admin/templates' || pathname.startsWith('/admin/templates/')) {
    return 'Template Studio';
  }
  if (pathname === '/admin/users' || pathname.startsWith('/admin/users/')) {
    return 'User directory';
  }
  return 'Platform overview';
}

function getOperatorMonogram(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || '';
  return source.length > 0 ? source.charAt(0).toUpperCase() : 'A';
}

function DarkRailBrandMark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/admin"
      onClick={onNavigate}
      className="inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-95"
    >
      <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" className="h-7 w-7 shrink-0">
        <circle cx="50" cy="50" r="48" fill="#1E274A" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
        <path
          d="M27 72V35C27 28.5 34.5 25 39.5 29.5L65 55.5C68.5 59 66 72 60.5 72C57.5 72 55 70.5 52.5 68L39 54V72C39 74.5 37 76 34.5 76H31.5C29 76 27 74.5 27 72Z"
          fill="#FFFFFF"
        />
        <path d="M58 26H68.5C71.5 26 73 28 73 30.5V56.5L58 41.5V26Z" fill="#FFFFFF" />
        <path d="M58 27L73 42V58.5L58 43.5V27Z" fill="#7C2AE8" />
      </svg>
      <span className="font-display text-base font-bold leading-none tracking-tight text-white">
        Nex<span className="text-[#B48BFF]">CV</span>
      </span>
    </Link>
  );
}

interface AdminRailContentProps {
  counts: { templates?: number; users?: number };
  operatorName: string;
  operatorEmail: string | null;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
  closeButtonRef?: RefObject<HTMLButtonElement>;
}

function AdminRailContent({
  counts,
  operatorName,
  operatorEmail,
  onNavigate,
  onCloseMobile,
  closeButtonRef,
}: AdminRailContentProps) {
  const monogram = getOperatorMonogram(operatorName, operatorEmail);

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-[18px]">
          <DarkRailBrandMark onNavigate={onNavigate} />
          <div className="flex items-center gap-2">
            <span className="rounded-[5px] border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[11px] font-medium leading-4 text-slate-300">
              Admin
            </span>
            {onCloseMobile && (
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close menu"
                onClick={onCloseMobile}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-2.5 pb-2 text-[11px] font-medium text-slate-400">Console</p>
          <nav aria-label="Admin sections" className="flex flex-col gap-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const rawCount = item.countKey ? counts[item.countKey] : undefined;
              const formattedCount =
                typeof rawCount === 'number' ? COUNT_FORMATTER.format(rawCount) : null;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors duration-150',
                      isActive
                        ? 'bg-[#171E3A] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r bg-accent"
                        />
                      )}
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0 transition-colors duration-150',
                            isActive ? 'text-[#B48BFF]' : 'text-[#8492B0] group-hover:text-slate-200',
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {formattedCount !== null && (
                        <span
                          className={cn(
                            'ml-2 shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums',
                            isActive ? 'bg-accent/30 text-purple-200' : 'bg-white/[0.07] text-slate-400',
                          )}
                        >
                          {formattedCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="shrink-0 space-y-2.5 border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.04] px-2 py-1.5">
          <div
            aria-hidden="true"
            className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-white"
          >
            {monogram}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{operatorName}</p>
            {operatorEmail && <p className="truncate text-[11px] text-slate-400">{operatorEmail}</p>}
          </div>
        </div>

        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Return to Studio</span>
        </Link>
      </div>
    </div>
  );
}

export function AdminLayout() {
  const location = useLocation();
  const { user } = useAuth();
  const { data: stats } = useAdminStats();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const shouldRestoreFocusRef = useRef(false);

  const breadcrumbCurrent = getBreadcrumbLabel(location.pathname);
  const operatorName = user?.name?.trim() || 'Administrator';
  const operatorEmail = user?.email?.trim() || null;
  const counts = { templates: stats?.templates.total, users: stats?.users.total };

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) {
      if (shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false;
        menuButtonRef.current?.focus();
      }
      return;
    }

    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        shouldRestoreFocusRef.current = true;
        setMobileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  const closeMobileDrawer = (restoreFocus: boolean) => {
    shouldRestoreFocusRef.current = restoreFocus;
    setMobileOpen(false);
  };

  return (
    <div className="flex min-h-dvh bg-canvas text-ink">
      <aside
        aria-label="Admin console navigation"
        className="hidden w-[244px] shrink-0 border-r border-white/10 bg-primary text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col"
      >
        <AdminRailContent counts={counts} operatorName={operatorName} operatorEmail={operatorEmail} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            aria-hidden="true"
            data-testid="admin-drawer-backdrop"
            onClick={() => closeMobileDrawer(true)}
            className="fixed inset-0 bg-primary/50 backdrop-blur-[1px]"
          />
          <aside
            id="admin-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Admin console navigation"
            className="relative z-10 flex h-dvh w-[244px] max-w-[82vw] shrink-0 flex-col border-r border-white/10 bg-primary text-white shadow-xl"
          >
            <AdminRailContent
              counts={counts}
              operatorName={operatorName}
              operatorEmail={operatorEmail}
              onNavigate={() => closeMobileDrawer(false)}
              onCloseMobile={() => closeMobileDrawer(true)}
              closeButtonRef={closeButtonRef}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-border bg-surface/90 px-4 backdrop-blur-sm sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              aria-controls="admin-mobile-drawer"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-[var(--shadow-studio-xs)] transition-colors hover:border-border-strong hover:bg-canvas lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px]">
              <span className="shrink-0 text-ink-secondary">Admin console</span>
              <span aria-hidden="true" className="text-border-strong">
                /
              </span>
              <span className="truncate font-semibold text-ink">{breadcrumbCurrent}</span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/admin/templates?create=1"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink shadow-[var(--shadow-studio-xs)] transition-colors hover:border-border-strong hover:bg-canvas"
            >
              <Plus className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
              <span>New template</span>
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1260px] px-4 py-6 sm:px-7 sm:py-7">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
