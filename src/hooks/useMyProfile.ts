import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type MyProfile = { full_name?: string | null; avatar_url?: string | null };

/**
 * The signed-in person's name and photo, for the app's top bar sheet and the
 * "Me" tab. One cached query, so both read the same row once. Null when signed out.
 */
export function useMyProfile(): { user: ReturnType<typeof useAuth>["user"]; profile: MyProfile | null; initial: string } {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["my-profile", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name, avatar_url").eq("user_id", user!.id).maybeSingle();
      return (data ?? null) as MyProfile | null;
    },
  });
  const profile = user ? data ?? null : null;
  const initial = (profile?.full_name || user?.email || "?").charAt(0).toUpperCase();
  return { user, profile, initial };
}
