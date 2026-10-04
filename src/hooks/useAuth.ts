import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '@/contexts/auth-context';

/** Access the current auth state. Must be used inside `<AuthProvider>`. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return ctx;
}

export default useAuth;
