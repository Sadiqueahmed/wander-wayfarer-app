/**
 * Live SOS alerts from all riders, and responding to one. Live updates come
 * from RealtimeProvider (one app-wide channel), with polling as a backup.
 * Sending and closing your own SOS is useMySos (the SOS panel).
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface SosRequest {
  id: string;
  user_id: string;
  lat: number;
  lng: number;
  /** How accurate the phone said the location was, in metres (null on older alerts). */
  accuracy_m?: number | null;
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
      toast.success("You're responding. The rider has been told.");
    },
    onError: (err: any) => toast.error(err.message),
  });

  return { sosQuery, respondToSos };
}
