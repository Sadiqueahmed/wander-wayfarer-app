import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Whether the signed-in user has the `admin` role (public.user_roles).
 * UI gating only: the database enforces admin rights through RLS
 * (public.has_role), so a tampered client still can't moderate.
 */
export function useIsAdmin() {
  const { user, loading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
  return {
    isAdmin: query.data === true,
    loading: authLoading || (!!user && query.isLoading),
  };
}
