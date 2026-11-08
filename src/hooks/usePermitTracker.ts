import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** A rider's own permit checklist (`permit_status`, one row per state, RLS: owner only). */

export type PermitStatusValue = "not_applied" | "applied" | "received" | "expired";

export interface PermitRecord {
  id: string;
  state: string;
  status: PermitStatusValue;
  applied_date: string | null;
  received_date: string | null;
  expiry_date: string | null;
  trip_date: string | null;
}

const today = () => new Date().toISOString().slice(0, 10);

export function usePermitTracker(userId: string | undefined) {
  const qc = useQueryClient();
  const key = ["permit-status", userId];

  const query = useQuery({
    queryKey: key,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("permit_status")
        .select("id, state, status, applied_date, received_date, expiry_date, trip_date")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PermitRecord[];
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const add = useMutation({
    mutationFn: async ({ state, tripDate }: { state: string; tripDate?: string }) => {
      const { error } = await supabase.from("permit_status").insert({ user_id: userId!, state, status: "not_applied", trip_date: tripDate || null });
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status, expiry }: { id: string; status: PermitStatusValue; expiry?: string }) => {
      const changes: Partial<PermitRecord> & { status: PermitStatusValue; updated_at: string } = { status, updated_at: new Date().toISOString() };
      if (status === "applied") changes.applied_date = today();
      if (status === "received") {
        changes.received_date = today();
        changes.expiry_date = expiry || null;
      }
      if (status === "not_applied") Object.assign(changes, { applied_date: null, received_date: null, expiry_date: null });
      const { error } = await supabase.from("permit_status").update(changes).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("permit_status").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  return { permits: query.data ?? [], loading: query.isLoading, add, setStatus, remove };
}

/** Days from today to an ISO date (negative when past). */
export const daysUntil = (iso: string, now = new Date()) => {
  const start = new Date(now.toISOString().slice(0, 10));
  return Math.round((new Date(iso).getTime() - start.getTime()) / 86_400_000);
};

/** The one thing to tell the rider about a permit right now, if anything. */
export function permitReminder(p: PermitRecord, now = new Date()): { tone: "warn" | "bad"; text: string } | null {
  if (p.status === "received" && p.expiry_date) {
    const d = daysUntil(p.expiry_date, now);
    if (d < 0) return { tone: "bad", text: "This permit has expired." };
    if (d <= 3) return { tone: "warn", text: d === 0 ? "Expires today." : `Expires in ${d} day${d === 1 ? "" : "s"}.` };
  }
  if (p.status === "expired") return { tone: "bad", text: "This permit has expired. Apply again if you still need it." };
  if (p.status !== "received" && p.trip_date) {
    const d = daysUntil(p.trip_date, now);
    if (d >= 0 && d <= 7) {
      const when = d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`;
      return { tone: "warn", text: p.status === "not_applied" ? `Your trip starts ${when} and you haven't applied yet.` : `Your trip starts ${when}; the permit hasn't come through yet.` };
    }
  }
  return null;
}
