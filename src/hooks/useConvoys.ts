/**
 * Ride to the festival, step 1: convoys (events of kind "convoy" tied to a
 * festival), open or run by a club. The database decides who sees, starts,
 * edits and answers one (20261202120000_festival_convoys.sql); a private
 * club's convoys only come back for its members.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { clubErrorMessage, isEventOver, type RsvpStatus } from "@/lib/community/clubs";
import type { ClubEvent } from "@/hooks/useClub";

export type Convoy = ClubEvent & {
  club: { id: string; name: string } | null;
  festival: Pick<Tables<"northeast_events">, "id" | "slug" | "name" | "edition_year" | "start_date" | "end_date"> | null;
};

const CONVOY_COLUMNS =
  "*, creator:profiles!community_events_creator_id_fkey(full_name, avatar_url), rsvps:event_rsvps(user_id, status), " +
  "club:communities(id, name), festival:northeast_events!community_events_festival_id_fkey(id, slug, name, edition_year, start_date, end_date)";

export const convoyKeys = {
  all: ["convoys"] as const,
  festival: (festivalId: string) => ["convoys", "festival", festivalId] as const,
  upcoming: ["convoys", "upcoming"] as const,
};

/** Bundled seed festivals have ids like "seed-hornbill-…"; no convoy can point at those. */
export const isRealFestivalId = (id: string | null | undefined): id is string => !!id && !id.startsWith("seed-");

/** Every convoy riding to one festival (past ones too, so the page can say how many rode). */
export function useFestivalConvoys(festivalId: string | null | undefined) {
  return useQuery({
    queryKey: convoyKeys.festival(festivalId ?? ""),
    enabled: isRealFestivalId(festivalId),
    queryFn: async (): Promise<Convoy[]> => {
      const { data, error } = await supabase
        .from("community_events")
        .select(CONVOY_COLUMNS)
        .eq("festival_id", festivalId!)
        .order("event_date", { ascending: true })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as Convoy[];
    },
  });
}

/** Convoys that haven't finished yet, soonest first, for Community → Rides & Trips. */
export function useUpcomingConvoys(now: Date = new Date()) {
  // Fetch from a day back so multi-day convoys still under way are included; drop finished ones here.
  const since = new Date(now.getTime() - 86_400_000).toISOString();
  return useQuery({
    queryKey: convoyKeys.upcoming,
    queryFn: async (): Promise<Convoy[]> => {
      const { data, error } = await supabase
        .from("community_events")
        .select(CONVOY_COLUMNS)
        .eq("event_type", "convoy")
        .gte("event_date", since)
        .order("event_date", { ascending: true })
        .limit(50);
      if (error) throw error;
      return ((data ?? []) as unknown as Convoy[]).filter((c) => !isEventOver(c));
    },
  });
}

/** A convoy change can show on a festival page, the Community list and a club page. */
function useInvalidateConvoys() {
  const qc = useQueryClient();
  return (clubId?: string | null) => {
    qc.invalidateQueries({ queryKey: convoyKeys.all });
    if (clubId) qc.invalidateQueries({ queryKey: ["club", clubId] });
  };
}

type ConvoyFields = Pick<
  Tables<"community_events">,
  "title" | "event_type" | "event_date" | "end_date" | "location" | "description" | "max_attendees" | "festival_id"
>;

/** Start an open convoy (no club), or edit any convoy you manage. */
export function useSaveConvoy() {
  const invalidate = useInvalidateConvoys();
  return useMutation({
    mutationFn: async ({ convoyId, fields }: { convoyId?: string; fields: ConvoyFields }) => {
      if (convoyId) {
        const { error, count } = await supabase.from("community_events").update(fields, { count: "exact" }).eq("id", convoyId);
        if (error || count === 0) throw new Error(clubErrorMessage(error, "Couldn't save the convoy."));
      } else {
        const { error } = await supabase.from("community_events").insert({ ...fields, event_type: "convoy" });
        if (error) throw new Error(clubErrorMessage(error, "Couldn't start the convoy. Please try again."));
      }
    },
    onSuccess: () => invalidate(),
  });
}

export function useDeleteConvoy() {
  const invalidate = useInvalidateConvoys();
  return useMutation({
    mutationFn: async (convoy: Pick<Convoy, "id" | "community_id">) => {
      const { error, count } = await supabase.from("community_events").delete({ count: "exact" }).eq("id", convoy.id);
      if (error || count === 0) throw new Error("Couldn't delete the convoy.");
    },
    onSuccess: (_d, convoy) => invalidate(convoy.community_id),
  });
}

/** Same rules as a club RSVP (see useSetRsvp): insert and update are separate calls. */
export function useSetConvoyRsvp() {
  const invalidate = useInvalidateConvoys();
  return useMutation({
    mutationFn: async ({
      convoy,
      userId,
      current,
      next,
    }: {
      convoy: Pick<Convoy, "id" | "community_id">;
      userId: string;
      current: RsvpStatus | null;
      next: RsvpStatus | null;
    }) => {
      const mine = () => supabase.from("event_rsvps");
      const { error } =
        next === null
          ? await mine().delete().eq("event_id", convoy.id).eq("user_id", userId)
          : current === null
            ? await mine().insert({ event_id: convoy.id, status: next })
            : await mine().update({ status: next }).eq("event_id", convoy.id).eq("user_id", userId);
      if (error) throw new Error(clubErrorMessage(error, "Couldn't save your RSVP. Please try again."));
    },
    onSettled: (_d, _e, v) => invalidate(v.convoy.community_id),
  });
}
