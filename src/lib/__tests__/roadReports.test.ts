import { describe, expect, it } from "vitest";
import {
  confirmationText,
  isLive,
  reportType,
  shownForLabel,
  sortLive,
  timeAgo,
  type RoadReport,
} from "@/lib/roadReports";

const NOW = Date.parse("2026-11-09T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

const report = (over: Partial<RoadReport>): RoadReport => ({
  id: "r",
  user_id: "u",
  report_type: "landslide",
  route_name: "NH-13",
  location: "Sela",
  description: null,
  severity: "critical",
  lat: null,
  lng: null,
  is_active: true,
  created_at: hoursAgo(1),
  expires_at: hoursAgo(-10),
  still_there_count: 0,
  cleared_count: 0,
  last_confirmed_at: null,
  ...over,
});

describe("road report helpers", () => {
  it("labels known and unknown types", () => {
    expect(reportType("road_closure").label).toBe("Road closed");
    expect(reportType("something-old").label).toBe("Road report");
  });

  it("says how long each type stays up", () => {
    expect(shownForLabel("heavy_fog")).toBe("6 hours");
    expect(shownForLabel("landslide")).toBe("2 days");
    expect(shownForLabel("caution")).toBe("1 day");
    expect(shownForLabel("construction")).toBe("7 days");
  });

  it("treats hidden and expired reports as gone", () => {
    expect(isLive(report({}), NOW)).toBe(true);
    expect(isLive(report({ is_active: false }), NOW)).toBe(false);
    expect(isLive(report({ expires_at: hoursAgo(0.1) }), NOW)).toBe(false);
    expect(isLive(report({ expires_at: null }), NOW)).toBe(true);
  });

  it("writes short ages", () => {
    expect(timeAgo(hoursAgo(0), NOW)).toBe("just now");
    expect(timeAgo(hoursAgo(0.5), NOW)).toBe("30 min ago");
    expect(timeAgo(hoursAgo(3), NOW)).toBe("3 h ago");
    expect(timeAgo(hoursAgo(26), NOW)).toBe("1 day ago");
  });

  it("describes confirmations", () => {
    expect(confirmationText(report({}), NOW)).toBeNull();
    expect(confirmationText(report({ still_there_count: 1, last_confirmed_at: hoursAgo(2) }), NOW)).toBe(
      "Confirmed by 1 rider, last 2 h ago",
    );
    expect(confirmationText(report({ still_there_count: 3 }), NOW)).toBe("Confirmed by 3 riders");
  });

  it("puts road-blocking reports first, then newest, and drops dead ones", () => {
    const fog = report({ id: "fog", report_type: "heavy_fog", created_at: hoursAgo(0.2) });
    const oldSlide = report({ id: "old", created_at: hoursAgo(5) });
    const newSlide = report({ id: "new", created_at: hoursAgo(1) });
    const gone = report({ id: "gone", expires_at: hoursAgo(1) });
    expect(sortLive([fog, oldSlide, gone, newSlide], NOW).map((r) => r.id)).toEqual(["new", "old", "fog"]);
  });
});
