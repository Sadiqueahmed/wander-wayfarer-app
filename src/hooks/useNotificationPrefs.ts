/**
 * N1: the signed-in rider's notification settings (public.notification_prefs).
 * No row = everything on, no quiet hours. Saving upserts the whole row.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_PREFS, type NotificationPrefs } from "../../supabase/functions/_shared/notificationPrefs";

export type { NotificationPrefs };
export { DEFAULT_PREFS };

const key = (userId: string) => ["notification-prefs", userId] as const;

export function useNotificationPrefs(userId: string) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: key(userId),
    queryFn: async (): Promise<NotificationPrefs> => {
      const { data, error } = await (supabase as any)
        .from("notification_prefs")
        .select("rides, community, listings, ride_ideas, quiet_start, quiet_end")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return { ...DEFAULT_PREFS, ...(data ?? {}) };
    },
  });

  const save = useMutation({
    mutationFn: async (next: NotificationPrefs) => {
      const { error } = await (supabase as any)
        .from("notification_prefs")
        .upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (error) throw error;
    },
    // Switches flip at once; a failed save puts them back.
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: key(userId) });
      const before = qc.getQueryData<NotificationPrefs>(key(userId));
      qc.setQueryData(key(userId), next);
      return { before };
    },
    onError: (_e, _next, ctx) => {
      if (ctx?.before) qc.setQueryData(key(userId), ctx.before);
    },
  });

  return { prefs: query.data ?? DEFAULT_PREFS, isLoading: query.isLoading, isError: query.isError, save };
}
