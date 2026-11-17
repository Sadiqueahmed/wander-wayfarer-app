import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/ui/spinner';
import { useAuth } from '@/hooks/useAuth';

interface ProtectedRouteProps {
  children: ReactNode;
  /** Where to send unauthenticated users. Defaults to `/auth`. */
  redirectTo?: string;
}

/**
 * Guards routes that require a signed-in user. Unauthenticated visitors are
 * redirected to the auth page with a `redirect` param so they can return
 * after signing in.
 */
export function ProtectedRoute({ children, redirectTo = '/auth' }: ProtectedRouteProps) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader label="Checking your session…" />;
  }

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`${redirectTo}?redirect=${redirect}`} replace />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
