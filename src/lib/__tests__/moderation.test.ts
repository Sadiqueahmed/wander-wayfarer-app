import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AUTO_HIDE_TARGETS,
  PRIVATE_TARGETS,
  REPORT_TARGETS,
  TARGET_LABELS,
  REASON_LABELS,
  REPORT_REASONS,
  blockErrorMessage,
  groupReports,
  reportDraftError,
  reportErrorMessage,
  resolutionLabel,
  suspendedUntilLabel,
  type ReportRowLike,
} from "@/lib/moderation";

const row = (over: Partial<ReportRowLike>): ReportRowLike => ({
  id: Math.random().toString(36).slice(2),
  reporter_id: "r1",
  target_type: "post",
  target_id: "p1",
  target_user_id: "u1",
  reason: "spam",
  details: null,
  excerpt: "buy now",
  target_link: "/community/post/p1",
  status: "open",
  action: null,
  resolution_note: null,
  resolved_at: null,
  created_at: "2026-11-09T10:00:00Z",
  ...over,
});

describe("report draft", () => {
  it("needs a reason", () => {
    expect(reportDraftError({ reason: null, details: "" })).toBe("Choose a reason.");
  });
  it("needs details for 'something else'", () => {
    expect(reportDraftError({ reason: "other", details: "  " })).toBe("Tell us what's wrong.");
    expect(reportDraftError({ reason: "other", details: "fake host asking for advance" })).toBeNull();
  });
  it("details are optional otherwise, but capped", () => {
    expect(reportDraftError({ reason: "spam", details: "" })).toBeNull();
    expect(reportDraftError({ reason: "spam", details: "x".repeat(1001) })).toMatch(/under 1000/);
  });
  it("every reason has a label and hint", () => {
    for (const r of REPORT_REASONS) {
      expect(REASON_LABELS[r].label).toBeTruthy();
      expect(REASON_LABELS[r].hint).toBeTruthy();
    }
  });
});

describe("error wording", () => {
  it("maps database errors from reporting", () => {
    expect(reportErrorMessage({ code: "23505", message: "duplicate key" })).toMatch(/already reported/);
    expect(reportErrorMessage({ code: "P0002", message: "We couldn't find that. It may already be gone." })).toMatch(/couldn't find/);
    expect(reportErrorMessage({ code: "P0001", message: "You can't report your own." })).toBe("You can't report your own.");
    expect(reportErrorMessage({ code: "P0001", message: "You've sent a lot of reports today. Try again tomorrow." })).toMatch(/tomorrow/);
    expect(reportErrorMessage({ code: "42501", message: "permission denied" })).toBe("Sign in to report.");
    expect(reportErrorMessage(new Error("network"))).toMatch(/try again/);
    expect(reportErrorMessage(null)).toMatch(/try again/);
  });
  it("maps database errors from blocking", () => {
    expect(blockErrorMessage({ code: "23505" })).toMatch(/already blocked/);
    expect(blockErrorMessage({ code: "23514" })).toMatch(/yourself/);
    expect(blockErrorMessage({})).toMatch(/try again/);
  });
});

describe("groupReports", () => {
  it("makes one group per reported thing, reasons tallied, most reported first", () => {
    const groups = groupReports([
      row({ target_id: "p1", reason: "spam", reporter_id: "a", created_at: "2026-11-09T10:00:00Z" }),
      row({ target_id: "p1", reason: "scam", reporter_id: "b", created_at: "2026-11-09T11:00:00Z" }),
      row({ target_id: "p1", reason: "spam", reporter_id: "c", created_at: "2026-11-09T09:00:00Z" }),
      row({ target_type: "comment", target_id: "c1", reason: "hate", created_at: "2026-11-09T12:00:00Z" }),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["post:p1", "comment:c1"]);
    const p = groups[0];
    expect(p.reports).toHaveLength(3);
    expect(p.reasons).toEqual([
      { reason: "spam", count: 2 },
      { reason: "scam", count: 1 },
    ]);
    expect(p.firstAt).toBe("2026-11-09T09:00:00Z");
    expect(p.lastAt).toBe("2026-11-09T11:00:00Z");
    expect(p.reports[0].reporter_id).toBe("b");
  });
  it("same id under different types stays apart", () => {
    const groups = groupReports([row({ target_type: "post", target_id: "x" }), row({ target_type: "user", target_id: "x" })]);
    expect(groups).toHaveLength(2);
  });
  it("ties on count go to the most recent", () => {
    const groups = groupReports([
      row({ target_id: "old", created_at: "2026-11-01T00:00:00Z" }),
      row({ target_id: "new", created_at: "2026-11-08T00:00:00Z" }),
    ]);
    expect(groups.map((g) => g.targetId)).toEqual(["new", "old"]);
  });
  it("keeps the newest saved copy", () => {
    const [g] = groupReports([
      row({ excerpt: "first version", created_at: "2026-11-09T10:00:00Z" }),
      row({ excerpt: "edited version", created_at: "2026-11-09T12:00:00Z" }),
    ]);
    expect(g.excerpt).toBe("edited version");
  });
  it("skips unknown target types", () => {
    expect(groupReports([row({ target_type: "trip" })])).toEqual([]);
  });
});

describe("labels", () => {
  it("resolution", () => {
    expect(resolutionLabel("removed")).toBe("Removed");
    expect(resolutionLabel("suspended")).toBe("Account suspended");
    expect(resolutionLabel("dismissed")).toBe("Dismissed");
    expect(resolutionLabel(null)).toBe("Open");
  });
  it("suspended until", () => {
    const now = new Date("2026-11-09T00:00:00Z");
    expect(suspendedUntilLabel("2126-11-09T00:00:00Z", now)).toBe("permanently");
    expect(suspendedUntilLabel("2026-11-16T12:00:00Z", now)).toMatch(/^until 16 Nov 2026$/);
  });
});

describe("moderation gaps (20261201120000)", () => {
  const sql = readFileSync("supabase/migrations/20261201120000_moderation_gaps.sql", "utf8");
  const listIn = (re: RegExp) =>
    [...(sql.match(re)?.[1] ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();

  it("the report targets match the database check", () => {
    expect(listIn(/content_reports_target_type_check\s+CHECK \(target_type IN \(([^)]*)\)/)).toEqual([...REPORT_TARGETS].sort());
  });
  it("auto-hide covers exactly what the holds table allows", () => {
    expect(listIn(/moderation_holds \([\s\S]*?target_type IN \(([^)]*)\)/)).toEqual([...AUTO_HIDE_TARGETS].sort());
    for (const t of AUTO_HIDE_TARGETS) expect(REPORT_TARGETS).toContain(t);
  });
  it("chats and people are never auto-hidden", () => {
    for (const t of [...PRIVATE_TARGETS, "user", "club", "event", "place"] as const) expect(AUTO_HIDE_TARGETS).not.toContain(t);
  });
  it("every target has a label", () => {
    for (const t of REPORT_TARGETS) expect(TARGET_LABELS[t]).toBeTruthy();
    expect(TARGET_LABELS.moment).toBe("moment");
    expect(TARGET_LABELS.trip_message).toBe("message");
  });
  it("a moment's saved photo carries into its card, newest first", () => {
    const [g] = groupReports([
      row({ target_type: "moment", target_id: "m1", media_url: null, created_at: "2026-11-09T09:00:00Z" }),
      row({ target_type: "moment", target_id: "m1", media_url: "https://x/m.jpg", created_at: "2026-11-09T10:00:00Z" }),
    ]);
    expect(g.targetType).toBe("moment");
    expect(g.media).toBe("https://x/m.jpg");
    const [p] = groupReports([row({})]);
    expect(p.media).toBeNull();
  });
});
