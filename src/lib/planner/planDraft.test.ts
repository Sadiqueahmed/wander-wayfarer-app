import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_TRIP_DATA, type Waypoint } from "@/types";
import {
  PLAN_DRAFT_KEY,
  clearPlanDraft,
  draftPickup,
  hasPlan,
  notePlanDraftSaved,
  readPlanDraft,
  writePlanDraft,
  type PlanDraft,
} from "./planDraft";

const wp = (type: Waypoint["type"], name: string, lat = 26): Waypoint => ({ id: type, type, name, address: name, lat, lng: 91 });
const route = [wp("start", "Guwahati"), wp("end", "Kohima", 25.6)];

const draft = (over: Partial<PlanDraft> = {}): Omit<PlanDraft, "savedAt"> => ({
  tripId: null,
  userId: "u1",
  tripData: { ...DEFAULT_TRIP_DATA, startDate: "2027-01-10" },
  waypoints: route,
  dayPlans: [],
  synced: false,
  ...over,
});

// Tests run in node: give them a small in-memory localStorage.
const mem = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
(globalThis as { window?: unknown }).window = { localStorage };

describe("planDraft storage", () => {
  beforeEach(() => localStorage.clear());

  it("keeps and reads back the plan", () => {
    writePlanDraft(draft());
    const d = readPlanDraft("u1");
    expect(d?.waypoints.map((w) => w.name)).toEqual(["Guwahati", "Kohima"]);
    expect(d?.tripData.startDate).toBe("2027-01-10");
    expect(d?.savedAt).toBeTruthy();
  });

  it("ignores another account's plan", () => {
    writePlanDraft(draft({ userId: "someone-else" }));
    expect(readPlanDraft("u1")).toBeNull();
  });

  it("picks up a signed-out plan after signing in", () => {
    writePlanDraft(draft({ userId: null }));
    expect(readPlanDraft("u1")).not.toBeNull();
  });

  it("ignores an empty route and broken JSON", () => {
    writePlanDraft(draft({ waypoints: [wp("start", ""), wp("end", "")] }));
    expect(readPlanDraft("u1")).toBeNull();
    localStorage.setItem(PLAN_DRAFT_KEY, "{not json");
    expect(readPlanDraft("u1")).toBeNull();
  });

  it("marks a saved plan as synced and clears it", () => {
    writePlanDraft(draft());
    notePlanDraftSaved("trip-1", "u1", true);
    expect(readPlanDraft("u1")).toMatchObject({ tripId: "trip-1", synced: true });
    clearPlanDraft();
    expect(readPlanDraft("u1")).toBeNull();
  });

  it("hasPlan needs at least one named end", () => {
    expect(hasPlan([wp("start", " "), wp("end", "")])).toBe(false);
    expect(hasPlan([wp("start", ""), wp("end", "Kohima")])).toBe(true);
  });
});

describe("draftPickup", () => {
  const kept = (over: Partial<PlanDraft> = {}): PlanDraft => ({ ...draft(over), savedAt: "2026-12-21T00:00:00Z" });

  it("opens the saved trip when the copy is in sync", () => {
    expect(draftPickup(kept({ tripId: "t1", synced: true }), undefined, false)).toEqual({ kind: "open", tripId: "t1" });
  });

  it("restores an unsaved copy", () => {
    expect(draftPickup(kept(), undefined, false).kind).toBe("restore");
    expect(draftPickup(kept({ tripId: "t1", synced: false }), undefined, false).kind).toBe("restore");
  });

  it("a place, template or shared link starts fresh", () => {
    expect(draftPickup(kept(), undefined, true)).toEqual({ kind: "none" });
  });

  it("a trip link restores only that trip's unsent edits", () => {
    expect(draftPickup(kept({ tripId: "t1", synced: false }), "t1", true).kind).toBe("restore");
    expect(draftPickup(kept({ tripId: "t1", synced: true }), "t1", true)).toEqual({ kind: "none" });
    expect(draftPickup(kept({ tripId: "t2", synced: false }), "t1", true)).toEqual({ kind: "none" });
  });

  it("nothing kept, nothing to do", () => {
    expect(draftPickup(null, undefined, false)).toEqual({ kind: "none" });
  });
});
