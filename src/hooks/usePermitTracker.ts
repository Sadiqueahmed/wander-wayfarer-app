import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** A rider's own permit checklist (`permit_status`, rows per state, tied to a trip when tracked from one (T0.3); RLS: owner only). */

export { daysUntil, permitReminder, permitsByState, type PermitRecord, type PermitStatusValue } from "@/lib/permitReminder";
import type { PermitRecord, PermitStatusValue } from "@/lib/permitReminder";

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
        .select("id, state, status, applied_date, received_date, expiry_date, trip_date, trip_id")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PermitRecord[];
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const add = useMutation({
    mutationFn: async ({ state, tripDate, tripId }: { state: string; tripDate?: string; tripId?: string }) => {
      const { error } = await supabase
        .from("permit_status")
        .insert({ user_id: userId!, state, status: "not_applied", trip_date: tripDate || null, trip_id: tripId || null });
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
