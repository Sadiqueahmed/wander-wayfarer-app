/**
 * Data for the road conditions board (P7.2): live rider reports and votes,
 * official notices (road-scrape) and highway drive times (road-traffic).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ROAD_REPORT_COLUMNS, unexpiredFilter, type RoadReport, type RoadVote } from "@/lib/roadReports";

/** ["road-reports"] is the key RealtimeProvider patches on road_reports changes. */
export const ROAD_REPORTS_KEY = ["road-reports"] as const;

export function useLiveRoadReports() {
  return useQuery({
    queryKey: ROAD_REPORTS_KEY,
    queryFn: async (): Promise<RoadReport[]> => {
      const { data, error } = await supabase
        .from("road_reports")
        .select(ROAD_REPORT_COLUMNS)
        .eq("is_active", true)
        .or(unexpiredFilter())
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    // Expiry is time-based, so re-check even when nothing changes.
    refetchInterval: 5 * 60_000,
  });
}

export function useMyRoadVotes(userId: string | undefined) {
  return useQuery({
    queryKey: ["road-report-votes", userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<Record<string, RoadVote>> => {
      const { data, error } = await supabase.from("road_report_votes").select("report_id, vote");
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((v) => [v.report_id, v.vote as RoadVote]));
    },
    staleTime: 5 * 60_000,
  });
}

/** Set, change or (same vote again) take back a vote on a report. */
export function useRoadVote(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reportId, vote, current }: { reportId: string; vote: RoadVote; current?: RoadVote }) => {
      if (current === vote) {
        const { error } = await supabase.from("road_report_votes").delete().eq("report_id", reportId);
        if (error) throw error;
        return;
      }
      const { error } = current
        ? await supabase.from("road_report_votes").update({ vote }).eq("report_id", reportId)
        : await supabase.from("road_report_votes").insert({ report_id: reportId, vote });
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["road-report-votes", userId] });
      // A "cleared" can hide the report, and hidden rows don't reach realtime.
      qc.invalidateQueries({ queryKey: ROAD_REPORTS_KEY, exact: true });
    },
  });
}

export interface OfficialNotice {
  id: string;
  name: string;
  location?: string;
  status?: string;
  statusText: string;
  source?: string;
  sourceUrl?: string;
}

/** BRO / NHAI notices, summarised by AI on the server and cached there for 3 hours. */
export function useOfficialNotices() {
  return useQuery({
    queryKey: ["road-official-notices"],
    queryFn: async (): Promise<{ notices: OfficialNotice[]; checkedAt: string | null }> => {
      const { data, error } = await supabase.functions.invoke("road-scrape", { body: {} });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error ?? "No notices");
      const notices = (Array.isArray(data.data) ? data.data : []).filter(
        (n: Partial<OfficialNotice>): n is OfficialNotice => typeof n?.name === "string" && typeof n?.statusText === "string",
      );
      return {
        notices: notices.map((n: OfficialNotice, i: number) => ({ ...n, id: n.id || `notice-${i}` })),
        checkedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
      };
    },
    staleTime: 30 * 60_000,
    retry: false,
  });
}

export interface HighwayDriveTime {
  id: string;
  trafficDuration: string | null;
  distance: string | null;
}

/** Mapbox drive times for the major highways. Costs Mapbox calls, so only on request. */
export function useHighwayDriveTimes(enabled: boolean) {
  return useQuery({
    queryKey: ["road-highway-drive-times"],
    enabled,
    queryFn: async (): Promise<Record<string, HighwayDriveTime>> => {
      const { data, error } = await supabase.functions.invoke("road-traffic", {
        body: { includeHighways: true, routeIds: [] },
      });
      if (error) throw error;
      const rows: HighwayDriveTime[] = Array.isArray(data?.highways) ? data.highways : [];
      return Object.fromEntries(rows.filter((h) => h.trafficDuration).map((h) => [h.id, h]));
    },
    staleTime: 15 * 60_000,
    retry: false,
  });
}
