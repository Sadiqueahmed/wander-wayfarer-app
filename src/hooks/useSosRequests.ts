import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { triggerSosPush } from "./usePushSubscription";
import { toast } from "sonner";

export interface SosRequest {
  id: string;
  user_id: string;
  lat: number;
  lng: number;
  sos_type: string;
  message: string | null;
  is_active: boolean;
  responder_id: string | null;
  resolved_at: string | null;
  created_at: string;
  profile?: { full_name: string | null; avatar_url: string | null };
}

export function useSosRequests() {
  const queryClient = useQueryClient();

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel("sos-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sos_requests" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["sos-requests"] });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const sosQuery = useQuery({
    queryKey: ["sos-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sos_requests" as any)
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const requests = (data as any[]) || [];
      const userIds = [...new Set(requests.map(r => r.user_id))];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url")
        .in("user_id", userIds);

      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));

      return requests.map(r => ({
        ...r,
        profile: profileMap.get(r.user_id),
      })) as SosRequest[];
    },
    refetchInterval: 30000, // poll every 30s as backup
  });

  const createSos = useMutation({
    mutationFn: async (params: { lat: number; lng: number; sos_type: string; message?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Must be logged in to send SOS");

      const { error } = await supabase.from("sos_requests" as any).insert({
        user_id: user.id,
        lat: params.lat,
        lng: params.lng,
        sos_type: params.sos_type,
        message: params.message || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["sos-requests"] });
      toast.success("⚡ SOS sent! Nearby riders will see your pin.");
      // Trigger push notifications to nearby bikers
      triggerSosPush({
        lat: variables.lat,
        lng: variables.lng,
        sos_type: variables.sos_type,
        message: variables.message,
      });
    },
    onError: (err: any) => toast.error(err.message),
  });

  const respondToSos = useMutation({
    mutationFn: async (sosId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Must be logged in");

      const { error } = await supabase
        .from("sos_requests" as any)
        .update({ responder_id: user.id } as any)
        .eq("id", sosId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sos-requests"] });
      toast.success("🤘 You're responding! The rider has been notified.");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const resolveSos = useMutation({
    mutationFn: async (sosId: string) => {
      const { error } = await supabase
        .from("sos_requests" as any)
        .update({ is_active: false, resolved_at: new Date().toISOString() } as any)
        .eq("id", sosId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sos-requests"] });
      toast.success("SOS resolved! Glad you're safe. 🙏");
    },
    onError: (err: any) => toast.error(err.message),
  });

  return { sosQuery, createSos, respondToSos, resolveSos };
}
