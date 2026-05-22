import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Streak {
  current_streak: number;
  longest_streak: number;
  last_check_in: string | null;
  total_check_ins: number;
}

export function useStreak() {
  const queryClient = useQueryClient();

  const streakQuery = useQuery({
    queryKey: ["my-streak"],
    queryFn: async (): Promise<Streak | null> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await (supabase as any)
        .from("user_streaks")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
  });

  const checkin = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as any).rpc("checkin_streak");
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["my-streak"] }),
  });

  // Auto-checkin once per session on mount
  useEffect(() => {
    const key = "tw_streak_checkin_" + new Date().toISOString().slice(0, 10);
    if (sessionStorage.getItem(key)) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      sessionStorage.setItem(key, "1");
      checkin.mutate();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { streakQuery, checkin };
}
