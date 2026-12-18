/**
 * Ride to the festival, step 1: convoys (events of kind "convoy" tied to a
 * festival), open or run by a club. The database decides who sees, starts,
 * edits and answers one (20261202120000_festival_convoys.sql); a private
 * club's convoys only come back for its members.
 */
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { ROUTE_KEEP, ROUTE_NONE, clubErrorMessage, isEventOver, type EventDraft, type RsvpStatus } from "@/lib/community/clubs";
import type { ClubEvent } from "@/hooks/useClub";
import { convoyCountsByFestival, readConvoyLive, ridePhotos, type ConvoyLive } from "@/lib/community/convoys";
import { uploadPostImages } from "@/hooks/useCommunityPosts";
import { track } from "@/lib/telemetry/analytics";
import { ensureTripRoadLine } from "@/lib/routeRepair";
import { isUuid } from "@/lib/places";

/** An RSVP with the rider's name and picture (for the faces next to "N going"). */
export type ConvoyRsvp = { user_id: string; status: string; profile: { full_name: string | null; avatar_url: string | null } | null };

export type Convoy = Omit<ClubEvent, "rsvps"> & {
  rsvps: ConvoyRsvp[];
  club: { id: string; name: string } | null;
  festival: Pick<Tables<"northeast_events">, "id" | "slug" | "name" | "edition_year" | "start_date" | "end_date"> | null;
  /** The cafe a cafe ride goes to (R1.45f). */
  cafe: ConvoyCafe | null;
};

export type ConvoyCafe = Pick<Tables<"destinations">, "id" | "slug" | "name">;

const CAFE_COLUMNS = "cafe:destinations!community_events_destination_id_fkey(id, slug, name)";

const CONVOY_COLUMNS =
  "*, creator:profiles!community_events_creator_id_fkey(full_name, avatar_url), rsvps:event_rsvps(user_id, status, profile:profiles!event_rsvps_user_id_fkey(full_name, avatar_url)), " +
  "club:communities(id, name), festival:northeast_events!community_events_festival_id_fkey(id, slug, name, edition_year, start_date, end_date), " +
  CAFE_COLUMNS;

export const convoyKeys = {
  all: ["convoys"] as const,
  one: (id: string) => ["convoys", "one", id] as const,
  link: (id: string, userId: string) => ["convoys", "link", id, userId] as const,
  chat: (id: string, userId: string) => ["convoys", "chat", id, userId] as const,
  festival: (festivalId: string) => ["convoys", "festival", festivalId] as const,
  cafe: (cafeId: string) => ["convoys", "cafe", cafeId] as const,
  upcoming: ["convoys", "upcoming"] as const,
  live: (id: string, userId: string) => ["convoys", "live", id, userId] as const,
  ridePosts: (id: string) => ["convoys", "ride-posts", id] as const,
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

/**
 * Cafe rides going to one cafe (R1.45f), soonest first, finished ones left out.
 * Sample cafes (localhost only) have no real id, so they ask nothing.
 */
export function useCafeConvoys(cafeId: string | null | undefined, now: Date = new Date()) {
  const since = new Date(now.getTime() - 86_400_000).toISOString();
  return useQuery({
    queryKey: convoyKeys.cafe(cafeId ?? ""),
    enabled: isUuid(cafeId),
    queryFn: async (): Promise<Convoy[]> => {
      const { data, error } = await supabase
        .from("community_events")
        .select(CONVOY_COLUMNS)
        .eq("destination_id", cafeId!)
        .gte("event_date", since)
        .order("event_date", { ascending: true })
        .limit(20);
      if (error) throw error;
      return ((data ?? []) as unknown as Convoy[]).filter((c) => !isEventOver(c));
    },
  });
}

/** One convoy with who's going (names for the riders list). Null when it doesn't exist or isn't visible. */
export type ConvoyDetail = Omit<Convoy, "festival"> & {
  festival:
    | (NonNullable<Convoy["festival"]> & Pick<Tables<"northeast_events">, "state" | "plan_destination">)
    | null;
};

export function useConvoy(id: string | undefined) {
  return useQuery({
    queryKey: convoyKeys.one(id ?? ""),
    enabled: !!id,
    queryFn: async (): Promise<ConvoyDetail | null> => {
      const { data, error } = await supabase
        .from("community_events")
        .select(
          "*, creator:profiles!community_events_creator_id_fkey(full_name, avatar_url), rsvps:event_rsvps(user_id, status, profile:profiles!event_rsvps_user_id_fkey(full_name, avatar_url)), club:communities(id, name), festival:northeast_events!community_events_festival_id_fkey(id, slug, name, edition_year, start_date, end_date, state, plan_destination), " +
            CAFE_COLUMNS,
        )
        .eq("id", id!)
        .eq("event_type", "convoy")
        .maybeSingle();
      if (error) throw error;
      return data as unknown as ConvoyDetail | null;
    },
  });
}

/**
 * The convoy's WhatsApp group link, or null. The database only returns it to
 * the people managing the convoy and to riders who are going.
 */
export function useConvoyLink(id: string | undefined, userId: string | null | undefined) {
  return useQuery({
    queryKey: convoyKeys.link(id ?? "", userId ?? ""),
    enabled: !!id && !!userId,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.from("convoy_links").select("whatsapp_url").eq("event_id", id!).maybeSingle();
      if (error) throw error;
      return data?.whatsapp_url ?? null;
    },
  });
}

/**
 * R3.2: the convoy's own chat. `ready` is false until the convoy chats
 * migration is applied (the page then shows only the WhatsApp link, as
 * before). `id` is the chat when you're in it, i.e. going; null otherwise,
 * since only the chat's members can see it.
 */
export function useConvoyChat(id: string | undefined, userId: string | null | undefined) {
  return useQuery({
    queryKey: convoyKeys.chat(id ?? "", userId ?? ""),
    enabled: !!id && !!userId,
    queryFn: async (): Promise<{ ready: boolean; id: string | null }> => {
      const { data, error } = await (supabase as any)
        .from("conversations")
        .select("id")
        .eq("event_id", id!)
        .maybeSingle();
      // No event_id column yet (42703 from Postgres, PGRST204 from PostgREST's cache).
      if (error && (error.code === "42703" || error.code === "PGRST204")) return { ready: false, id: null };
      if (error) throw error;
      return { ready: true, id: (data?.id as string | undefined) ?? null };
    },
  });
}

/** What a convoy save needs beyond the row: the route choice and the group link, and what they were before. */
export interface ConvoyExtras {
  route_trip: EventDraft["route_trip"];
  whatsapp_url: string;
  hadRoute: boolean;
  previousWhatsapp: string;
}

/** The extras from a submitted form, given what the convoy had before (nothing, for a new one). */
export function convoyExtras(
  draft: Pick<EventDraft, "route_trip" | "whatsapp_url">,
  before?: { route?: unknown; whatsapp?: string | null },
): ConvoyExtras {
  return {
    route_trip: draft.route_trip,
    whatsapp_url: draft.whatsapp_url,
    hadRoute: !!before?.route,
    previousWhatsapp: before?.whatsapp ?? "",
  };
}

/** Route snapshot (server-side copy of a saved trip) and WhatsApp link, after the event row is saved. */
export async function saveConvoyExtras(eventId: string, x: ConvoyExtras) {
  if (x.route_trip !== ROUTE_KEEP && (x.route_trip !== ROUTE_NONE || x.hadRoute)) {
    // An old trip saved as start → end only is re-planned along the road first (R2.3).
    if (x.route_trip && x.route_trip !== ROUTE_NONE) await ensureTripRoadLine(x.route_trip);
    const { error } = await supabase.rpc("set_convoy_route", { p_event_id: eventId, p_trip_id: x.route_trip || null });
    if (error) throw new Error(clubErrorMessage(error, "The convoy is saved, but its route couldn't be copied. Try again from Edit."));
  }
  const url = x.whatsapp_url.trim();
  if (url === x.previousWhatsapp.trim()) return;
  const links = () => supabase.from("convoy_links");
  if (!url) {
    const { error } = await links().delete().eq("event_id", eventId);
    if (error) throw new Error("The convoy is saved, but the group link couldn't be removed.");
    return;
  }
  // Update first; insert when there was none (an upsert would need UPDATE on event_id).
  const { error: upErr, count } = await links().update({ whatsapp_url: url }, { count: "exact" }).eq("event_id", eventId);
  if (upErr) throw new Error(clubErrorMessage(upErr, "The convoy is saved, but the group link couldn't be saved."));
  if (count === 0) {
    const { error } = await links().insert({ event_id: eventId, whatsapp_url: url });
    if (error) throw new Error(clubErrorMessage(error, "The convoy is saved, but the group link couldn't be saved."));
  }
}

/**
 * How many convoys are riding to this festival right now (not finished yet),
 * for "N convoys riding" on festival rows. Every row shares the one
 * upcoming-convoys query, so a calendar page makes a single request.
 */
export function useFestivalConvoyCount(festivalId: string): number {
  const { data } = useUpcomingConvoys();
  const counts = useMemo(() => convoyCountsByFestival(data ?? []), [data]);
  return isRealFestivalId(festivalId) ? (counts.get(festivalId) ?? 0) : 0;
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
  | "title"
  | "event_type"
  | "event_date"
  | "end_date"
  | "location"
  | "description"
  | "max_attendees"
  | "festival_id"
  | "destination_id"
  | "pace"
  | "meeting_lat"
  | "meeting_lng"
  | "night_stop"
  | "vehicles"
  | "pillion_seats"
>;

/** Start an open convoy (no club), or edit any convoy you manage. */
export function useSaveConvoy() {
  const invalidate = useInvalidateConvoys();
  return useMutation({
    mutationFn: async ({ convoyId, fields, extras }: { convoyId?: string; fields: ConvoyFields; extras: ConvoyExtras }) => {
      let id = convoyId;
      if (id) {
        const { error, count } = await supabase.from("community_events").update(fields, { count: "exact" }).eq("id", id);
        if (error || count === 0) throw new Error(clubErrorMessage(error, "Couldn't save the convoy."));
      } else {
        const { data, error } = await supabase
          .from("community_events")
          .insert({ ...fields, event_type: "convoy" })
          .select("id")
          .single();
        if (error) throw new Error(clubErrorMessage(error, "Couldn't start the convoy. Please try again."));
        id = data.id;
      }
      await saveConvoyExtras(id, extras);
      return id;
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

/**
 * Step 3: the convoy's Ride Together ride, if one is on. Only organisers and
 * going riders get an answer (convoy_live_ride); everyone else gets null.
 * Polls while the page is open, so "On the road now" appears without a reload.
 */
export function useConvoyLive(id: string | undefined, userId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: convoyKeys.live(id ?? "", userId ?? ""),
    enabled: !!id && !!userId && enabled,
    queryFn: async (): Promise<ConvoyLive | null> => {
      const { data, error } = await supabase.rpc("convoy_live_ride", { p_event_id: id! });
      if (error) throw error;
      return readConvoyLive(data);
    },
    refetchInterval: 60_000,
    staleTime: 20_000,
  });
}

function useRefreshConvoyRide() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["convoys", "live"] });
    void qc.invalidateQueries({ queryKey: ["live-ride"] });
    void qc.invalidateQueries({ queryKey: ["live-ride-positions"] });
  };
}

/** An organiser starts the convoy's ride; going riders are told (in the app, and by push on phones). */
export function useStartConvoyRide() {
  const refresh = useRefreshConvoyRide();
  return useMutation({
    mutationFn: async (convoyId: string) => {
      const { data, error } = await supabase.rpc("start_convoy_ride", { p_event_id: convoyId });
      if (error) throw error;
      const r = data as { id: string; join_code: string; started: boolean };
      track("ride_started", { role: "leader" });
      if (r.started) {
        // Fire and forget: the in-app notice is already written; the push is extra.
        void supabase.functions
          .invoke("send-ride-alert", { body: { ride_id: r.id, kind: "convoy_start", subject: convoyId } })
          .catch(() => {});
      }
      return r;
    },
    onSuccess: refresh,
  });
}

/** A going rider joins the convoy's ride with one tap (no code). */
export function useJoinConvoyRide() {
  const refresh = useRefreshConvoyRide();
  return useMutation({
    mutationFn: async (convoyId: string) => {
      const { data, error } = await supabase.rpc("join_convoy_ride", { p_event_id: convoyId });
      if (error) throw error;
      track("ride_started", { role: "member" });
      return data as string;
    },
    onSuccess: refresh,
  });
}

/* ─── Step 4: after the ride ─── */

export interface RidePost {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  profile: { full_name: string | null; avatar_url: string | null } | null;
  post_images: { image_url: string; display_order: number | null }[];
}

/** Posts from a convoy's ride, newest first. Only what you may see comes back (a private club's convoy stays in the club). */
export function useConvoyRidePosts(id: string | undefined) {
  return useQuery({
    queryKey: convoyKeys.ridePosts(id ?? ""),
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_posts")
        .select("id, user_id, content, created_at, post_images(image_url, display_order)")
        .eq("event_id", id!)
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      const rows = (data ?? []) as unknown as Omit<RidePost, "profile">[];
      const ids = [...new Set(rows.map((r) => r.user_id))];
      const { data: people } = ids.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", ids)
        : { data: [] as { user_id: string; full_name: string | null; avatar_url: string | null }[] };
      const byId = new Map((people ?? []).map((p) => [p.user_id, p]));
      const posts: RidePost[] = rows.map((r) => ({ ...r, profile: byId.get(r.user_id) ?? null }));
      return { posts, photos: ridePhotos(posts) };
    },
  });
}

/** Turns the server's refusal into words a rider can act on. */
export function ridePostErrorMessage(error: { message?: string; hint?: string; code?: string } | null | undefined): string {
  if (error?.message?.includes("ride_post_not_allowed")) return error.hint || "You can't share from this ride.";
  return clubErrorMessage(error, "Couldn't share that. Please try again.");
}

/** A going rider (or organiser) shares a few words and photos from the ride. It shows on the convoy page and in the feed. */
export function useShareFromRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ convoyId, userId, content, files }: { convoyId: string; userId: string; content: string; files: File[] }) => {
      const { data, error } = await supabase
        .from("community_posts")
        .insert({ user_id: userId, content: content.trim(), event_id: convoyId, tags: [] })
        .select("id")
        .single();
      if (error) throw new Error(ridePostErrorMessage(error));
      if (files.length) await uploadPostImages(userId, data.id, files);
      track("post_published", { club: false, road: false, ride: true });
      return data.id;
    },
    onSuccess: (_id, v) => {
      void qc.invalidateQueries({ queryKey: convoyKeys.ridePosts(v.convoyId) });
      void qc.invalidateQueries({ queryKey: ["community-posts"] });
    },
  });
}
