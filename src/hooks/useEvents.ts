import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type RsvpStatus = "going" | "interested" | "not_going";

export interface CommunityEvent {
  id: string;
  community_id: string | null;
  creator_id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  end_date: string | null;
  location: string | null;
  event_type: string;
  cover_image_url: string | null;
  max_attendees: number | null;
  created_at: string;
  community_name?: string | null;
  creator?: { full_name: string | null; avatar_url: string | null } | null;
  going_count: number;
  interested_count: number;
  my_status: RsvpStatus | null;
  attendees: { user_id: string; full_name: string | null; avatar_url: string | null }[];
}

export const EVENT_TYPES = ["meetup", "ride", "trek", "festival", "workshop", "cleanup"];

export function useEvents(scope: "upcoming" | "past" | "mine" = "upcoming") {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const eventsQuery = useQuery({
    queryKey: ["community-events-all", scope],
    queryFn: async (): Promise<CommunityEvent[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      const nowIso = new Date().toISOString();

      let query = (supabase as any).from("community_events").select("*");
      if (scope === "past") {
        query = query.lt("event_date", nowIso).order("event_date", { ascending: false });
      } else {
        query = query.or(`event_date.gte.${nowIso},event_date.is.null`).order("event_date", { ascending: true });
      }
      const { data: events, error } = await query;
      if (error) throw error;

      let list = events || [];
      const eventIds = list.map((e: any) => e.id);

      const [rsvpRes, commRes, profileRes] = await Promise.all([
        eventIds.length
          ? (supabase as any).from("event_rsvps").select("event_id, user_id, status").in("event_id", eventIds)
          : Promise.resolve({ data: [] }),
        (supabase as any).from("communities").select("id, name"),
        supabase
          .from("profiles")
          .select("user_id, full_name, avatar_url")
          .in("user_id", [...new Set(list.map((e: any) => e.creator_id))] as string[]),
      ]);

      const rsvps = rsvpRes.data || [];
      const attendeeIds = [...new Set(rsvps.filter((r: any) => r.status === "going").map((r: any) => r.user_id))] as string[];
      const { data: attendeeProfiles } = attendeeIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", attendeeIds)
        : { data: [] };
      const attendeeMap = new Map((attendeeProfiles || []).map((p) => [p.user_id, p]));
      const commMap = new Map(((commRes.data || []) as any[]).map((c) => [c.id, c.name]));
      const creatorMap = new Map((profileRes.data || []).map((p) => [p.user_id, p]));

      let mapped: CommunityEvent[] = list.map((e: any) => {
        const mine = rsvps.filter((r: any) => r.event_id === e.id);
        return {
          ...e,
          community_name: e.community_id ? commMap.get(e.community_id) ?? null : null,
          creator: creatorMap.get(e.creator_id) || null,
          going_count: mine.filter((r: any) => r.status === "going").length,
          interested_count: mine.filter((r: any) => r.status === "interested").length,
          my_status: user ? (mine.find((r: any) => r.user_id === user.id)?.status ?? null) : null,
          attendees: mine
            .filter((r: any) => r.status === "going")
            .slice(0, 8)
            .map((r: any) => ({
              user_id: r.user_id,
              full_name: attendeeMap.get(r.user_id)?.full_name ?? null,
              avatar_url: attendeeMap.get(r.user_id)?.avatar_url ?? null,
            })),
        };
      });

      if (scope === "mine" && user) {
        mapped = mapped.filter((e) => e.creator_id === user.id || e.my_status === "going" || e.my_status === "interested");
      }
      return mapped;
    },
  });

  const createEvent = useMutation({
    mutationFn: async (input: {
      title: string;
      description?: string;
      event_date?: string;
      end_date?: string;
      location?: string;
      event_type: string;
      max_attendees?: number | null;
      community_id?: string | null;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to create an event");
      const { data, error } = await (supabase as any)
        .from("community_events")
        .insert({
          creator_id: user.id,
          community_id: input.community_id ?? null,
          title: input.title,
          description: input.description || null,
          event_date: input.event_date ? new Date(input.event_date).toISOString() : null,
          end_date: input.end_date ? new Date(input.end_date).toISOString() : null,
          location: input.location || null,
          event_type: input.event_type,
          max_attendees: input.max_attendees ?? null,
        })
        .select()
        .single();
      if (error) throw error;

      // Organiser is automatically going
      await (supabase as any).from("event_rsvps").insert({ event_id: data.id, user_id: user.id, status: "going" });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-events-all"] });
      queryClient.invalidateQueries({ queryKey: ["community-events"] });
      toast({ title: "Event created!", description: "Invite your travel crew." });
    },
    onError: (err: any) => toast({ title: "Could not create event", description: err.message, variant: "destructive" }),
  });

  const setRsvp = useMutation({
    mutationFn: async ({ eventId, status }: { eventId: string; status: RsvpStatus | null }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to RSVP");
      if (status === null) {
        await (supabase as any).from("event_rsvps").delete().match({ event_id: eventId, user_id: user.id });
        return;
      }
      const { error } = await (supabase as any)
        .from("event_rsvps")
        .upsert({ event_id: eventId, user_id: user.id, status }, { onConflict: "event_id,user_id" });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-events-all"] });
    },
    onError: (err: any) => toast({ title: "RSVP failed", description: err.message, variant: "destructive" }),
  });

  return { eventsQuery, createEvent, setRsvp };
}
