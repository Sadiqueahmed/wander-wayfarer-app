/** Explorer Match (P6.4): my travel windows, my matches, and the bits the panel needs. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { isoDay, type TravelWindow, type WindowDraft } from "@/lib/community/match";

export const matchKeys = {
  all: ["explorer-match"] as const,
  windows: (uid: string | undefined) => ["explorer-match", "windows", uid] as const,
  matches: (uid: string | undefined) => ["explorer-match", "matches", uid] as const,
  me: (uid: string | undefined) => ["explorer-match", "me", uid] as const,
};

/** My upcoming travel windows, soonest first. */
export function useMyWindows() {
  const { user } = useAuth();
  return useQuery({
    queryKey: matchKeys.windows(user?.id),
    enabled: !!user,
    queryFn: async (): Promise<TravelWindow[]> => {
      const { data, error } = await supabase
        .from("travel_windows")
        .select("id, states, start_date, end_date, travel_mode, note")
        .gte("end_date", isoDay(new Date()))
        .order("start_date", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export type ExplorerMatch = {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  location: string | null;
  is_verified: boolean;
  window_id: string;
  my_window_id: string;
  states: string[];
  shared_states: string[];
  start_date: string;
  end_date: string;
  travel_mode: string;
  note: string | null;
  overlap_start: string;
  overlap_end: string;
  overlap_days: number;
  shared_interests: string[];
  friendship: "friends" | "sent" | "received" | null;
  score: number;
};

/** People whose windows overlap mine (empty until I have one). */
export function useMatches(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: matchKeys.matches(user?.id),
    enabled: !!user && enabled,
    queryFn: async (): Promise<ExplorerMatch[]> => {
      const { data, error } = await supabase.rpc("explorer_matches");
      if (error) throw error;
      return (data ?? []) as ExplorerMatch[];
    },
  });
}

/** My interest tags, and my own upcoming dated trips (to fill a window's dates). */
export function useMatchMe() {
  const { user } = useAuth();
  return useQuery({
    queryKey: matchKeys.me(user?.id),
    enabled: !!user,
    queryFn: async () => {
      const [profile, trips] = await Promise.all([
        supabase.from("profiles").select("interest_tags").eq("user_id", user!.id).maybeSingle(),
        supabase
          .from("trips")
          .select("id, title, start_date, end_date")
          .eq("user_id", user!.id)
          .not("start_date", "is", null)
          .gte("end_date", isoDay(new Date()))
          .order("start_date", { ascending: true })
          .limit(10),
      ]);
      return {
        interests: (profile.data?.interest_tags ?? []) as string[],
        trips: (trips.data ?? []).filter((t) => t.start_date && t.end_date) as Array<{
          id: string;
          title: string;
          start_date: string;
          end_date: string;
        }>,
      };
    },
  });
}

export function useSaveWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: WindowDraft }) => {
      const row = {
        states: [...new Set(draft.states)].sort(), // same order the database stores
        start_date: draft.start,
        end_date: draft.end,
        travel_mode: draft.mode,
        note: draft.note.trim() || null,
      };
      const { error } = id
        ? await supabase.from("travel_windows").update(row).eq("id", id)
        : await supabase.from("travel_windows").insert(row);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: matchKeys.all }),
  });
}

export function useDeleteWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("travel_windows").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: matchKeys.all }),
  });
}

/** A friend request with a note, from a match card. */
export function useSayHi() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, message }: { userId: string; message: string }) => {
      const { error } = await supabase
        .from("friend_requests")
        .insert({ sender_id: user!.id, receiver_id: userId, message: message.slice(0, 500) });
      if (error) throw error;
      supabase.functions.invoke("send-friend-push", { body: { target_user_id: userId, type: "friend-request" } }).catch(() => {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: matchKeys.all });
      qc.invalidateQueries({ queryKey: ["friendship-status"] });
    },
  });
}
