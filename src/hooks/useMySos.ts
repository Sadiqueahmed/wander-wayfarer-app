/**
 * The signed-in rider's own live SOS, if any (P7.1). Used by the SOS panel
 * on every page, so it only runs while the panel is open. Live updates
 * (a responder claiming it) arrive through RealtimeProvider and polling.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { triggerSosPush } from "@/hooks/usePushSubscription";
import type { SosRequest } from "@/hooks/useSosRequests";

export interface MySos extends SosRequest {
  responder?: { full_name: string | null; avatar_url: string | null } | null;
}

const KEY = ["my-sos"] as const;

export function useMySos(userId: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...KEY, userId],
    enabled: Boolean(userId) && enabled,
    refetchInterval: 20_000,
    queryFn: async (): Promise<MySos | null> => {
      const { data, error } = await supabase
        .from("sos_requests")
        .select("*")
        .eq("user_id", userId!)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const sos = data as unknown as SosRequest;
      if (!sos.responder_id) return { ...sos, responder: null };
      const { data: responder } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", sos.responder_id)
        .maybeSingle();
      return { ...sos, responder: responder ?? null };
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: KEY });
    queryClient.invalidateQueries({ queryKey: ["sos-requests"] });
  };

  const send = useMutation({
    mutationFn: async (params: { lat: number; lng: number; sos_type: string; message?: string }) => {
      if (!userId) throw new Error("Sign in to send an SOS.");
      const { data, error } = await supabase
        .from("sos_requests")
        .insert({
          user_id: userId,
          lat: params.lat,
          lng: params.lng,
          sos_type: params.sos_type,
          message: params.message?.trim() || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (sosId) => {
      refresh();
      // Push to riders nearby; failures are logged, never block the SOS.
      void triggerSosPush(sosId);
    },
    onError: () => toast.error("Your SOS didn't send. Call 112, or text your location."),
  });

  const resolve = useMutation({
    mutationFn: async (sosId: string) => {
      const { error } = await supabase
        .from("sos_requests")
        .update({ is_active: false, resolved_at: new Date().toISOString() })
        .eq("id", sosId);
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast.success("Glad you're safe. Your SOS is closed.");
    },
    onError: () => toast.error("Couldn't close your SOS. Try again."),
  });

  return { query, send, resolve };
}
