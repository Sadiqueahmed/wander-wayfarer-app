import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthContext, type AuthContextValue } from '@/contexts/auth-context';

/**
 * Ensures a `profiles` row exists for the signed-in user. OAuth sign-ups
 * don't go through our signup form, so the profile may be missing.
 */
async function ensureProfile(user: User): Promise<void> {
  try {
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) return;

    const meta = user.user_metadata ?? {};
    await supabase.from('profiles').insert({
      user_id: user.id,
      full_name: meta.full_name || meta.name || user.email?.split('@')[0] || 'Traveller',
      avatar_url: meta.avatar_url || null,
    });
  } catch (err) {
    console.error('[auth] Failed to ensure profile', err);
  }
}

/**
 * Single source of truth for authentication state.
 * Subscribes to Supabase auth once for the whole app — components should
 * use `useAuth()` instead of calling `supabase.auth.*` directly.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const profileCheckedFor = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    // Subscribe first so no auth event is missed between getSession and subscribe.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoading(false);

      if (event === 'SIGNED_IN' && nextSession?.user && profileCheckedFor.current !== nextSession.user.id) {
        profileCheckedFor.current = nextSession.user.id;
        // Defer DB work out of the auth callback to avoid Supabase client deadlocks.
        setTimeout(() => void ensureProfile(nextSession.user), 0);
      }
      if (event === 'SIGNED_OUT') profileCheckedFor.current = null;
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isAuthenticated: !!session?.user,
      signOut,
    }),
    [session, loading, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
