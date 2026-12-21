/**
 * "Tell home" data (P7.6b): the rider's family watch links, check-ins on the
 * live ride, and the public watch page's data (no sign-in, by token).
 */
import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { liveRideErrorMessage } from "@/lib/liveRide";
import { shareWatchLink } from "@/lib/rideShare";
import { parseWatch, type WatchData } from "@/lib/tellHome";

export const homeKeys = {
  links: (userId: string | undefined) => ["live-ride", "watch-links", userId] as const,
  checkins: (rideId: string | null) => ["live-ride", rideId, "checkins"] as const,
  watch: (token: string) => ["live-watch", token] as const,
};

export interface WatchLink {
  id: string;
  token: string;
  label: string;
  created_at: string;
}

export function useWatchLinks(userId: string | undefined) {
  return useQuery({
    queryKey: homeKeys.links(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<WatchLink[]> => {
      const { data, error } = await supabase
        .from("live_watch_links")
        .select("id, token, label, created_at")
        .is("revoked_at", null)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

export function useCreateWatchLink(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (label: string) => {
      const { data, error } = await supabase.rpc("create_watch_link", { p_label: label });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: homeKeys.links(userId) }),
  });
}

/**
 * "Send to family" in one tap: shares the newest family link again, or makes
 * one called "Family" first when there's none. Used by the ride bar and Start
 * my ride, so the link is never only at the bottom of Ride Mode.
 */
export function useSendToFamily(userId: string | undefined, myName: string) {
  const links = useWatchLinks(userId);
  const create = useCreateWatchLink(userId);
  const list = links.data ?? [];
  const newest = list[list.length - 1] ?? null;

  const send = useCallback(() => {
    if (newest) {
      void shareWatchLink(newest.token, newest.label, myName);
      return;
    }
    create.mutate("Family", {
      onSuccess: (token) => void shareWatchLink(token, "Family", myName),
      onError: (e) => toast.error(liveRideErrorMessage(e)),
    });
  }, [newest, create, myName]);

  return { send, count: list.length, loading: links.isLoading, pending: create.isPending };
}

export function useRevokeWatchLink(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("revoke_watch_link", { p_id: id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: homeKeys.links(userId) }),
  });
}

export interface Checkin {
  id: string;
  user_id: string;
  text: string;
  created_at: string;
}

/** The ride's recent check-ins (members only, by RLS). */
export function useLiveCheckins(rideId: string | null) {
  return useQuery({
    queryKey: homeKeys.checkins(rideId),
    enabled: Boolean(rideId),
    queryFn: async (): Promise<Checkin[]> => {
      const { data, error } = await supabase
        .from("live_checkins")
        .select("id, user_id, text, created_at")
        .eq("ride_id", rideId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 2 * 60_000,
  });
}

export function useAddCheckin(rideId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ text, lat, lng }: { text: string; lat?: number; lng?: number }) => {
      const { error } = await supabase.rpc("add_live_checkin", { p_ride: rideId!, p_text: text, p_lat: lat, p_lng: lng });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: homeKeys.checkins(rideId) }),
  });
}

/** The watch page: polled every 30 s while open. Null = unknown or stopped link. */
export function useLiveWatch(token: string) {
  return useQuery({
    queryKey: homeKeys.watch(token),
    queryFn: async (): Promise<WatchData | null> => {
      const { data, error } = await supabase.rpc("get_live_watch", { p_token: token });
      if (error) throw error;
      return parseWatch(data);
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
  });
}
