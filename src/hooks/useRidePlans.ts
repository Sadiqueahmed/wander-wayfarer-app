import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface RidePlan {
  id: string;
  creator_id: string;
  title: string;
  route: string;
  description: string | null;
  ride_date: string;
  difficulty: string;
  max_riders: number;
  vehicle_tags: string[];
  is_rain_ready: boolean;
  status: string;
  created_at: string;
  participants?: RideParticipant[];
  creator_profile?: { full_name: string | null; avatar_url: string | null };
}

export interface RideParticipant {
  id: string;
  ride_id: string;
  user_id: string;
  joined_at: string;
  profile?: { full_name: string | null; avatar_url: string | null };
}

export function useRidePlans() {
  const queryClient = useQueryClient();

  // Real-time subscription for participant changes
  useEffect(() => {
    const channel = supabase
      .channel("ride-participants-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ride_participants" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["ride-plans"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const ridesQuery = useQuery({
    queryKey: ["ride-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ride_plans" as any)
        .select("*")
        .order("ride_date", { ascending: true });
      if (error) throw error;

      const rides = (data as any[]) || [];

      // Fetch participants for each ride
      const rideIds = rides.map((r) => r.id);
      const { data: participants } = await supabase
        .from("ride_participants" as any)
        .select("*")
        .in("ride_id", rideIds);

      // Fetch creator profiles
      const creatorIds = [...new Set(rides.map((r) => r.creator_id))];
      const allUserIds = [
        ...new Set([
          ...creatorIds,
          ...((participants as any[]) || []).map((p: any) => p.user_id),
        ]),
      ];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", allUserIds);

      const profileMap = new Map(
        (profiles || []).map((p) => [p.user_id, p])
      );

      return rides.map((ride) => ({
        ...ride,
        vehicle_tags: ride.vehicle_tags || [],
        participants: ((participants as any[]) || [])
          .filter((p: any) => p.ride_id === ride.id)
          .map((p: any) => ({
            ...p,
            profile: profileMap.get(p.user_id),
          })),
        creator_profile: profileMap.get(ride.creator_id),
      })) as RidePlan[];
    },
  });

  const createRide = useMutation({
    mutationFn: async (ride: {
      title: string;
      route: string;
      description?: string;
      ride_date: string;
      difficulty: string;
      max_riders: number;
      vehicle_tags: string[];
      is_rain_ready: boolean;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Must be logged in");

      const { error } = await supabase.from("ride_plans" as any).insert({
        ...ride,
        creator_id: user.id,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ride-plans"] });
      toast.success("Ride created. Others can join now.");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const joinRide = useMutation({
    mutationFn: async (rideId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Must be logged in");

      const { error } = await supabase.from("ride_participants" as any).insert({
        ride_id: rideId,
        user_id: user.id,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ride-plans"] });
      toast.success("You joined the ride");
    },
    onError: (err: any) => {
      if (err.message?.includes("duplicate")) {
        toast.info("You're already in this pack");
      } else {
        toast.error(err.message);
      }
    },
  });

  const leaveRide = useMutation({
    mutationFn: async (rideId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Must be logged in");

      const { error } = await supabase
        .from("ride_participants" as any)
        .delete()
        .eq("ride_id", rideId)
        .eq("user_id", user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ride-plans"] });
      toast.success("Left the pack");
    },
    onError: (err: any) => toast.error(err.message),
  });

  return { ridesQuery, createRide, joinRide, leaveRide };
}
