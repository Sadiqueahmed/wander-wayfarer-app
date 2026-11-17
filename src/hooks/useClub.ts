/**
 * One club (P6.2): details, the visitor's membership, members and join
 * requests, events with RSVPs, and every write. The database decides who may
 * do what (20261110120000_clubs_and_events.sql); these hooks only ask.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { clubErrorMessage, type RsvpStatus } from "@/lib/community/clubs";
import { saveConvoyExtras, type ConvoyExtras } from "@/hooks/useConvoys";

type Person = { full_name: string | null; avatar_url: string | null } | null;

export type Club = Tables<"communities"> & { creator: Person };

export type ClubMember = Pick<Tables<"community_members">, "id" | "user_id" | "role" | "status" | "joined_at"> & {
  profile: (Person & { is_verified?: boolean | null }) | null;
};

export type ClubEvent = Tables<"community_events"> & {
  creator: Person;
  rsvps: { user_id: string; status: string }[];
  /** For convoys: the festival it rides to (not always fetched). */
  festival?: { slug: string; name: string } | null;
};

export const clubKeys = {
  list: ["clubs"] as const,
  club: (id: string) => ["club", id] as const,
  membership: (id: string, userId: string) => ["club", id, "membership", userId] as const,
  members: (id: string) => ["club", id, "members"] as const,
  events: (id: string) => ["club", id, "events"] as const,
};

export function useClub(id: string | undefined) {
  return useQuery({
    queryKey: clubKeys.club(id ?? ""),
    enabled: !!id,
    queryFn: async (): Promise<Club | null> => {
      const { data, error } = await supabase
        .from("communities")
        .select("*, creator:profiles!communities_creator_id_fkey(full_name, avatar_url)")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data as Club | null;
    },
  });
}

/** The signed-in visitor's row in this club (approved or pending), or null. */
export function useMyMembership(id: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: clubKeys.membership(id ?? "", userId ?? ""),
    enabled: !!id && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_members")
        .select("id, role, status")
        .eq("community_id", id!)
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Approved members, plus join requests when the visitor is a club admin (the database filters). */
export function useClubMembers(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: clubKeys.members(id ?? ""),
    enabled: !!id && enabled,
    queryFn: async (): Promise<ClubMember[]> => {
      const { data, error } = await supabase
        .from("community_members")
        .select("id, user_id, role, status, joined_at, profile:profiles!community_members_user_id_fkey(full_name, avatar_url, is_verified)")
        .eq("community_id", id!)
        .order("joined_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as ClubMember[];
    },
  });
}

export function useClubEvents(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: clubKeys.events(id ?? ""),
    enabled: !!id && enabled,
    queryFn: async (): Promise<ClubEvent[]> => {
      const { data, error } = await supabase
        .from("community_events")
        .select(
          "*, creator:profiles!community_events_creator_id_fkey(full_name, avatar_url), rsvps:event_rsvps(user_id, status), festival:northeast_events!community_events_festival_id_fkey(slug, name)",
        )
        .eq("community_id", id!)
        .order("event_date", { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as ClubEvent[];
    },
  });
}

/** Everything about a club can change together (counts, roles, events), so refresh it all. */
function useInvalidateClub(id: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["club", id] });
    qc.invalidateQueries({ queryKey: clubKeys.list });
    qc.invalidateQueries({ queryKey: ["home", "club-activity"] });
    // A club convoy also shows on its festival page and in Community → Rides & Trips.
    qc.invalidateQueries({ queryKey: ["convoys"] });
  };
}

type ClubFields = Pick<
  Tables<"communities">,
  "name" | "community_type" | "city" | "description" | "about" | "rules" | "is_private"
>;

/** Starts a club; the database makes the founder its admin. Resolves to the new club's id. */
export function useCreateClub() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fields: ClubFields): Promise<string> => {
      const { data, error } = await supabase.from("communities").insert(fields).select("id").single();
      if (error) throw new Error(clubErrorMessage(error, "Couldn't start the club. Please try again."));
      return data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: clubKeys.list }),
  });
}

export function useUpdateClub(id: string) {
  const invalidate = useInvalidateClub(id);
  return useMutation({
    mutationFn: async (fields: ClubFields) => {
      const { error, count } = await supabase.from("communities").update(fields, { count: "exact" }).eq("id", id);
      if (error || count === 0) throw new Error(clubErrorMessage(error, "Couldn't save the club. Please try again."));
    },
    onSuccess: invalidate,
  });
}

export function useDeleteClub(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, count } = await supabase.from("communities").delete({ count: "exact" }).eq("id", id);
      if (error || count === 0) throw new Error("Couldn't delete the club.");
    },
    onSuccess: () => {
      qc.removeQueries({ queryKey: ["club", id] });
      qc.invalidateQueries({ queryKey: clubKeys.list });
    },
  });
}

/** Join a public club, or ask to join a private one (the database decides which). */
export function useJoinClub(id: string) {
  const invalidate = useInvalidateClub(id);
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("community_members").insert({ community_id: id });
      if (error && error.code !== "23505") throw new Error(clubErrorMessage(error, "Couldn't join. Please try again."));
    },
    onSuccess: invalidate,
  });
}

/** Leave, cancel a request, decline a request or remove a member: all delete the row. */
export function useRemoveMembership(id: string) {
  const invalidate = useInvalidateClub(id);
  return useMutation({
    mutationFn: async (membershipId: string) => {
      const { error, count } = await supabase.from("community_members").delete({ count: "exact" }).eq("id", membershipId);
      if (error || count === 0) throw new Error(clubErrorMessage(error, "Couldn't update the membership."));
    },
    onSuccess: invalidate,
  });
}

/** Club admins: approve a request or change a member's role. */
export function useUpdateMembership(id: string) {
  const invalidate = useInvalidateClub(id);
  return useMutation({
    mutationFn: async ({ membershipId, ...fields }: { membershipId: string; status?: "approved"; role?: "member" | "moderator" | "admin" }) => {
      const { error, count } = await supabase
        .from("community_members")
        .update(fields, { count: "exact" })
        .eq("id", membershipId);
      if (error || count === 0) throw new Error(clubErrorMessage(error, "Couldn't update the member."));
    },
    onSuccess: invalidate,
  });
}

type EventFields = Pick<
  Tables<"community_events">,
  | "title"
  | "event_type"
  | "event_date"
  | "end_date"
  | "location"
  | "description"
  | "max_attendees"
  | "festival_id"
  | "meeting_lat"
  | "meeting_lng"
  | "night_stop"
  | "vehicles"
  | "pillion_seats"
>;

export function useSaveClubEvent(clubId: string) {
  const invalidate = useInvalidateClub(clubId);
  return useMutation({
    mutationFn: async ({ eventId, fields, extras }: { eventId?: string; fields: EventFields; extras?: ConvoyExtras }) => {
      let id = eventId;
      if (id) {
        const { error, count } = await supabase.from("community_events").update(fields, { count: "exact" }).eq("id", id);
        if (error || count === 0) throw new Error(clubErrorMessage(error, "Couldn't save the event."));
      } else {
        const { data, error } = await supabase
          .from("community_events")
          .insert({ ...fields, community_id: clubId })
          .select("id")
          .single();
        if (error) throw new Error(clubErrorMessage(error, "Couldn't create the event. Please try again."));
        id = data.id;
      }
      // A club convoy carries the same plan extras as an open one.
      if (extras && fields.event_type === "convoy") await saveConvoyExtras(id, extras);
    },
    onSuccess: invalidate,
  });
}

export function useDeleteClubEvent(clubId: string) {
  const invalidate = useInvalidateClub(clubId);
  return useMutation({
    mutationFn: async (eventId: string) => {
      const { error, count } = await supabase.from("community_events").delete({ count: "exact" }).eq("id", eventId);
      if (error || count === 0) throw new Error("Couldn't delete the event.");
    },
    onSuccess: invalidate,
  });
}

/**
 * Set, change or clear (null) the visitor's RSVP. Insert and update are separate
 * calls on purpose: an upsert would need UPDATE on event_id, which isn't granted.
 */
export function useSetRsvp(clubId: string) {
  const invalidate = useInvalidateClub(clubId);
  return useMutation({
    mutationFn: async ({ eventId, userId, current, next }: { eventId: string; userId: string; current: RsvpStatus | null; next: RsvpStatus | null }) => {
      const mine = () => supabase.from("event_rsvps");
      const { error } =
        next === null
          ? await mine().delete().eq("event_id", eventId).eq("user_id", userId)
          : current === null
            ? await mine().insert({ event_id: eventId, status: next })
            : await mine().update({ status: next }).eq("event_id", eventId).eq("user_id", userId);
      if (error) throw new Error(clubErrorMessage(error, "Couldn't save your RSVP. Please try again."));
    },
    onSuccess: invalidate,
    onError: invalidate,
  });
}
