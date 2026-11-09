/**
 * Road reports (P7.2): one place for what a report type means, how long it
 * stays up and whether it's still live. /road, the planner's trip tools and the
 * home page's road alerts all use these, so they agree on what's current.
 *
 * The server sets expires_at from the same periods (road_report_ttl() in
 * supabase/migrations/20261115120000_road_report_votes.sql); keep them in step.
 */
import type { Tables } from "@/integrations/supabase/types";

export type RoadReport = Pick<
  Tables<"road_reports">,
  | "id"
  | "user_id"
  | "report_type"
  | "route_name"
  | "location"
  | "description"
  | "severity"
  | "lat"
  | "lng"
  | "is_active"
  | "created_at"
  | "expires_at"
  | "still_there_count"
  | "cleared_count"
  | "last_confirmed_at"
>;

export const ROAD_REPORT_COLUMNS =
  "id, user_id, report_type, route_name, location, description, severity, lat, lng, is_active, created_at, expires_at, still_there_count, cleared_count, last_confirmed_at";

export type RoadVote = "still_there" | "cleared";

/** "danger" blocks the road, "warning" slows you down, "info" is good news. */
export type ReportTone = "danger" | "warning" | "info";

interface ReportType {
  label: string;
  tone: ReportTone;
  /** How long a report stays up without a "still there". */
  hours: number;
}

export const REPORT_TYPES: Record<string, ReportType> = {
  landslide: { label: "Landslide", tone: "danger", hours: 48 },
  road_closure: { label: "Road closed", tone: "danger", hours: 48 },
  heavy_fog: { label: "Heavy fog", tone: "warning", hours: 6 },
  construction: { label: "Road work", tone: "warning", hours: 7 * 24 },
  caution: { label: "Hazard", tone: "warning", hours: 24 },
  clear: { label: "Road clear", tone: "info", hours: 12 },
};

const FALLBACK: ReportType = { label: "Road report", tone: "warning", hours: 24 };

export const reportType = (type: string): ReportType => REPORT_TYPES[type] ?? FALLBACK;

/** "6 hours" / "2 days" / "7 days". */
export function shownForLabel(type: string): string {
  const { hours } = reportType(type);
  return hours % 24 === 0 ? `${hours / 24} day${hours === 24 ? "" : "s"}` : `${hours} hours`;
}

/** Still up: not hidden and not past its expiry. */
export function isLive(r: Pick<RoadReport, "is_active" | "expires_at">, now = Date.now()): boolean {
  return r.is_active && (!r.expires_at || Date.parse(r.expires_at) > now);
}

/** PostgREST `or` filter for unexpired reports (combine with is_active = true). */
export const unexpiredFilter = (now = new Date()) => `expires_at.is.null,expires_at.gt.${now.toISOString()}`;

/** "just now" / "12 min ago" / "3 h ago" / "2 days ago". */
export function timeAgo(iso: string, now = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** "Confirmed by 2 riders, last 40 min ago" — or null if nobody has confirmed it. */
export function confirmationText(r: Pick<RoadReport, "still_there_count" | "last_confirmed_at">, now = Date.now()): string | null {
  if (!r.still_there_count) return null;
  const who = r.still_there_count === 1 ? "1 rider" : `${r.still_there_count} riders`;
  return r.last_confirmed_at ? `Confirmed by ${who}, last ${timeAgo(r.last_confirmed_at, now)}` : `Confirmed by ${who}`;
}

const TONE_ORDER: Record<ReportTone, number> = { danger: 0, warning: 1, info: 2 };

/** Live reports only: road-blocking ones first, then newest. */
export function sortLive<T extends RoadReport>(reports: T[], now = Date.now()): T[] {
  return reports
    .filter((r) => isLive(r, now))
    .sort(
      (a, b) =>
        TONE_ORDER[reportType(a.report_type).tone] - TONE_ORDER[reportType(b.report_type).tone] ||
        Date.parse(b.created_at) - Date.parse(a.created_at),
    );
}
