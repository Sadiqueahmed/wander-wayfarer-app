/**
 * The signed-in rider's own live SOS, if any (P7.1). Used by the SOS panel
 * on every page, so it only runs while the panel is open. Live updates
 * (a responder claiming it) arrive through RealtimeProvider and polling.
 */
import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { triggerSosPush } from "@/hooks/usePushSubscription";
import type { SosRequest } from "@/hooks/useSosRequests";
import { shouldMoveSos, type SosFix } from "@/lib/sos";
import { watchPosition } from "@/lib/native/geo";

export interface MySos extends SosRequest {
  responder?: { full_name: string | null; avatar_url: string | null } | null;
}

const KEY = ["my-sos"] as const;

/** PostgREST's "column not in the schema" error: the accuracy migration isn't applied yet. */
const missingColumn = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "PGRST204" || e.code === "42703" || /accuracy_m/.test(e.message ?? ""));

/** Accuracy in whole metres, as stored. */
const accuracyM = (a: number) => (Number.isFinite(a) && a >= 0 ? Math.round(a) : null);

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
    mutationFn: async (params: SosFix & { sos_type: string; message?: string }) => {
      if (!userId) throw new Error("Sign in to send an SOS.");
      const row = {
        user_id: userId,
        lat: params.lat,
        lng: params.lng,
        sos_type: params.sos_type,
        message: params.message?.trim() || null,
      };
      const insert = (r: TablesInsert<"sos_requests">) =>
        supabase.from("sos_requests").insert(r).select("id").single();
      let { data, error } = await insert({ ...row, accuracy_m: accuracyM(params.accuracy) });
      // Before the accuracy migration is applied, send without it: never lose an SOS over a column.
      if (missingColumn(error)) ({ data, error } = await insert(row));
      if (error) throw error;
      return data!.id as string;
    },
    onSuccess: (sosId) => {
      refresh();
      // Push to riders nearby; failures are logged, never block the SOS.
      void triggerSosPush(sosId);
    },
    onError: () => toast.error("Your SOS didn't send. Call 112, or text your location."),
  });

  /** Moves a live SOS to a better fix. Quiet: a failure just leaves the last location. */
  const move = useMutation({
    mutationFn: async (params: SosFix & { sosId: string }) => {
      const update = (r: TablesUpdate<"sos_requests">) =>
        supabase.from("sos_requests").update(r).eq("id", params.sosId);
      const at = { lat: params.lat, lng: params.lng };
      let { error } = await update({ ...at, accuracy_m: accuracyM(params.accuracy) });
      if (missingColumn(error)) ({ error } = await update(at));
      if (error) throw error;
    },
    onSuccess: () => refresh(),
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

  return { query, send, move, resolve };
}

/** At most one location update per this many ms while an SOS is live. */
const MOVE_EVERY_MS = 15_000;

/**
 * While the rider's own SOS is live (and the panel is open), keep following the
 * GPS and move the SOS when a fix is clearly better or the rider has moved, so
 * responders' Directions lead to where they really are.
 */
export function useFollowMySos(
  sos: Pick<SosRequest, "id" | "lat" | "lng" | "accuracy_m"> | null,
  move: (fix: SosFix & { sosId: string }) => void,
) {
  const sosId = sos?.id ?? null;
  const sent = useRef<SosFix | null>(null);
  const lastMove = useRef(0);
  const moveRef = useRef(move);
  moveRef.current = move;

  // What responders see now; the local copy wins once we've moved it ourselves.
  if (sos && !sent.current) sent.current = { lat: sos.lat, lng: sos.lng, accuracy: sos.accuracy_m ?? Infinity };

  useEffect(() => {
    if (!sosId) {
      sent.current = null;
      return;
    }
    return watchPosition(
      (f) => {
        const fix = { lat: f.lat, lng: f.lng, accuracy: f.accuracy };
        if (!sent.current || !shouldMoveSos(sent.current, fix)) return;
        if (Date.now() - lastMove.current < MOVE_EVERY_MS) return;
        lastMove.current = Date.now();
        sent.current = fix;
        moveRef.current({ ...fix, sosId });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
    );
  }, [sosId]);
}
