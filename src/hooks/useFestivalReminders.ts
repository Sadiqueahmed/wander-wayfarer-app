import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * The festivals this rider asked to be reminded about (Festivals F2): one
 * push two weeks before, sent by the server's morning job. Signed out, there
 * are none and the bell asks them to sign in.
 */
export function useFestivalReminders() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["festival-reminders", user?.id ?? ""];

  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.from("festival_reminders").select("event_id").eq("user_id", user!.id);
      // Table not there yet (migration pending): no reminders, nothing broken.
      if (error) return [];
      return (data ?? []).map((r) => r.event_id);
    },
  });

  const toggle = useMutation({
    mutationFn: async ({ eventId, on }: { eventId: string; on: boolean }) => {
      if (!user) throw new Error("Sign in to set a reminder.");
      const { error } = on
        ? await supabase.from("festival_reminders").insert({ user_id: user.id, event_id: eventId })
        : await supabase.from("festival_reminders").delete().eq("user_id", user.id).eq("event_id", eventId);
      if (error && error.code !== "23505") throw new Error("Couldn't save the reminder. Try again.");
    },
    onMutate: async ({ eventId, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<string[]>(key) ?? [];
      qc.setQueryData<string[]>(key, on ? [...new Set([...before, eventId])] : before.filter((id) => id !== eventId));
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx) qc.setQueryData(key, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  return { ids: new Set(query.data ?? []), toggle, signedIn: !!user };
}
