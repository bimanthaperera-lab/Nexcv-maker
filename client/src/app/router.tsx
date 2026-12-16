import { Navigate, createBrowserRouter } from 'react-router-dom';
import { BuilderPage } from '../features/builder/layout/BuilderPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { StudioHomePage } from '../features/landing/StudioHomePage';
import { PhaseShellPage } from '../features/placeholders/PhaseShellPage';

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
    element: (
      <PhaseShellPage
        phase="Phase 2"
        routePath="/login"
        title="Studio account access"
        summary="Cookie-backed JWT authentication and MongoDB workspace syncing are scheduled for Phase 2."
        deliverables={[
          'HttpOnly JWT session cookies paired with rotating refresh tokens.',
          'Email registration, sign-in, and secure token-version revocation.',
          'Strict per-user document ownership enforcement across every resume endpoint.',
        ]}
      />
    ),
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
