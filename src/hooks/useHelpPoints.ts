/** Data for help points (P7.3): the list, approved numbers, confirmations and adding. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { HelpKind, HelpPoint, Serves } from "@/lib/helpPoints";

export const helpKeys = {
  all: ["help-points"] as const,
  list: ["help-points", "list"] as const,
  phones: (userId: string | undefined) => ["help-points", "phones", userId ?? "anon"] as const,
  confirmations: (userId: string | undefined) => ["help-points", "confirmations", userId] as const,
};

export function useHelpPoints() {
  return useQuery({
    queryKey: helpKeys.list,
    queryFn: async (): Promise<HelpPoint[]> => {
      const { data, error } = await supabase
        .from("help_points")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

export interface HelpPhone {
  phone: string;
  status: "pending" | "approved" | "rejected";
}

/** Approved numbers, plus the signed-in rider's own numbers in any state (RLS decides). */
export function useHelpPhones(userId: string | undefined) {
  return useQuery({
    queryKey: helpKeys.phones(userId),
    queryFn: async (): Promise<Record<string, HelpPhone>> => {
      const { data, error } = await supabase.from("help_point_phones").select("help_point_id, phone, status");
      if (error) throw error;
      return Object.fromEntries(
        (data ?? []).map((r) => [r.help_point_id, { phone: r.phone, status: r.status as HelpPhone["status"] }]),
      );
    },
    staleTime: 5 * 60_000,
  });
}

export function useMyHelpConfirmations(userId: string | undefined) {
  return useQuery({
    queryKey: helpKeys.confirmations(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase.from("help_point_confirmations").select("help_point_id").eq("user_id", userId!);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.help_point_id));
    },
  });
}

/** "I've been here, it's real", or take it back. */
export function useToggleHelpConfirmation(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pointId, confirmed }: { pointId: string; confirmed: boolean }) => {
      const { error } = confirmed
        ? await supabase.from("help_point_confirmations").delete().eq("help_point_id", pointId).eq("user_id", userId!)
        : await supabase.from("help_point_confirmations").insert({ help_point_id: pointId });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: helpKeys.all }),
  });
}

export interface NewHelpPoint {
  kind: HelpKind;
  name: string;
  state: string;
  area: string;
  notes: string;
  lngLat: [number, number];
  open24h: boolean;
  serves: Serves | null;
  phone: string;
}

/** Adds the point, then its number (held for review). Resolves with the new id and whether the number saved. */
export function useAddHelpPoint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: NewHelpPoint): Promise<{ id: string; phoneSaved: boolean | null }> => {
      const { data, error } = await supabase
        .from("help_points")
        .insert({
          kind: p.kind,
          name: p.name.trim(),
          state: p.state,
          area: p.area.trim() || null,
          notes: p.notes.trim() || null,
          lng: p.lngLat[0],
          lat: p.lngLat[1],
          open_24h: p.open24h,
          serves: p.kind === "mechanic" ? p.serves : null,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (!p.phone.trim()) return { id: data.id, phoneSaved: null };
      const { error: phoneError } = await supabase
        .from("help_point_phones")
        .insert({ help_point_id: data.id, phone: p.phone.trim() });
      return { id: data.id, phoneSaved: !phoneError };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: helpKeys.all }),
  });
}
