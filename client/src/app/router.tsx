import { Navigate, createBrowserRouter } from 'react-router-dom';
import { AdminLayout } from '../features/admin/components/AdminLayout';
import { AdminRouteGuard } from '../features/admin/components/AdminRouteGuard';
import { AdminDashboardPage } from '../features/admin/dashboard/AdminDashboardPage';
import { AdminTemplatesPage } from '../features/admin/templates/AdminTemplatesPage';
import { AdminUsersPage } from '../features/admin/users/AdminUsersPage';
import { AuthRouteGuard } from '../features/auth/AuthRouteGuard';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { BuilderPage } from '../features/builder/layout/BuilderPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { StudioHomePage } from '../features/landing/StudioHomePage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StudioHomePage />,
  },
  {
    path: '/dashboard',
    element: (
      <AuthRouteGuard>
        <DashboardPage />
      </AuthRouteGuard>
    ),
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
            element: <AdminUsersPage />,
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
