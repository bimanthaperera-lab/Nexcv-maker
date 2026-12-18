import { ArrowLeft, FileCode2, LayoutGrid, Users } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { StudioHeader } from '../../../components/layout/StudioHeader';
import { cn } from '../../../lib/cn';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/admin/templates', label: 'Template Studio', icon: FileCode2, end: false },
  { to: '/admin/users', label: 'User Directory', icon: Users, end: false },
] as const;

export function AdminLayout() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StudioHeader />

      {/* Mobile horizontal navigation strip */}
      <div className="border-b border-border bg-surface lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 overflow-x-auto px-5 sm:px-8">
          <nav aria-label="Admin sections" className="flex items-center gap-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors duration-150',
                      isActive
                        ? 'border-accent text-ink'
                        : 'border-transparent text-ink-secondary hover:text-ink',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <Link
            to="/dashboard"
            className="inline-flex shrink-0 items-center gap-1.5 py-3 pl-3 text-xs font-medium text-ink-secondary transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return to Studio</span>
          </Link>
        </div>
      </div>

      {/* Desktop split shell: fixed left rail + editorial workspace */}
      <div className="flex min-h-[calc(100dvh-3.5rem)]">
        <aside
          aria-label="Admin console navigation"
          className="hidden w-56 shrink-0 flex-col justify-between border-r border-border bg-surface lg:flex"
        >
          <div className="py-5">
            <div className="px-5 pb-3">
              <p className="text-xs font-medium text-ink-secondary">Admin console</p>
            </div>

            <nav aria-label="Admin sections" className="flex flex-col">
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 border-l-2 px-5 py-2.5 text-sm font-medium transition-colors duration-150',
                        isActive
                          ? 'border-accent bg-accent-soft/60 text-ink'
                          : 'border-transparent text-ink-secondary hover:bg-canvas hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-accent' : 'text-ink-muted',
                          )}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-border p-4">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-canvas hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Return to Studio</span>
            </Link>
          </div>
        </aside>

        <main className="min-w-0 flex-1 bg-canvas">
          <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
