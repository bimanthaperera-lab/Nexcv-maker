import { Navigate, createBrowserRouter } from 'react-router-dom';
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
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
