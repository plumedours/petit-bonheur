import { Navigate, Outlet } from 'react-router';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { useLiveCounters } from '@/features/jars/useLiveCounters';
import { usePushInApp } from '@/features/notifications/useNotifications';
import { useAuth } from './authContext';

export function RequireAuth() {
  const auth = useAuth();
  if (auth.status === 'loading') return <LoadingScreen />;
  if (auth.status === 'signedOut') return <Navigate to="/" replace />;
  if (auth.recovery) return <Navigate to="/nouveau-mot-de-passe" replace />;
  return <SignedInArea />;
}

function SignedInArea() {
  useLiveCounters();
  usePushInApp();
  return <Outlet />;
}
