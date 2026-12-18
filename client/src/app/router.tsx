import { ArrowLeft, Users } from 'lucide-react';
import { Link, Navigate, createBrowserRouter } from 'react-router-dom';
import { AdminLayout } from '../features/admin/components/AdminLayout';
import { AdminRouteGuard } from '../features/admin/components/AdminRouteGuard';
import { AdminDashboardPage } from '../features/admin/dashboard/AdminDashboardPage';
import { AdminTemplatesPage } from '../features/admin/templates/AdminTemplatesPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { BuilderPage } from '../features/builder/layout/BuilderPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { StudioHomePage } from '../features/landing/StudioHomePage';

function AdminUsersPlaceholder() {
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-ink">User Directory</h1>
          <p className="text-sm text-ink-secondary">
            Account directory, subscription overrides, and suspension controls.
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary">
          Scheduled for Sprint 6
        </span>
      </header>

      <section
        aria-label="User Directory status"
        className="rounded-lg border border-border bg-surface p-6"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-canvas text-ink">
          <Users className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold tracking-[-0.015em] text-ink">
          Directory interface scheduled next
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
          The <code className="font-mono text-xs text-ink">/admin/users</code> UI is scheduled next
          in Sprint 6. Backend governance APIs for listing accounts, updating plans, and managing
          suspensions are already live.
        </p>
        <div className="mt-5">
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-canvas"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
            <span>Back to Overview</span>
          </Link>
        </div>
      </section>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StudioHomePage />,
  },
  {
    path: '/dashboard',
    element: <DashboardPage />,
  },
  {
    path: '/builder',
    element: <BuilderPage />,
  },
  {
    path: '/builder/:id',
    element: <BuilderPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/admin',
    element: <AdminRouteGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: <AdminDashboardPage />,
          },
          {
            path: 'templates',
            element: <AdminTemplatesPage />,
          },
          {
            path: 'users',
            element: <AdminUsersPlaceholder />,
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
