import { describe, expect, it } from "vitest";
import { readTripDetails, tripDetailsFor } from "../permitFit";
import { permitsByState, type PermitRecord } from "../permitReminder";
import { permitsLink } from "@/data/permits";

describe("tripDetailsFor (P11.8 B5d)", () => {
  it("counts days inclusively from the trip's dates, and keeps riders", () => {
    expect(tripDetailsFor({ startDate: "2026-12-20", endDate: "2026-12-25", travelers: 2 })).toEqual({ from: "2026-12-20", days: 6, riders: 2 });
  });
  it("falls back to the planned riding days when there's no end date", () => {
    expect(tripDetailsFor({ startDate: "2026-12-20", plannedDays: 4 })).toEqual({ from: "2026-12-20", days: 4 });
  });
  it("leaves out what isn't set or doesn't make sense", () => {
    expect(tripDetailsFor({})).toEqual({});
    expect(tripDetailsFor({ startDate: "2026-12-25", endDate: "2026-12-20", travelers: 0 })).toEqual({ from: "2026-12-25" });
    expect(tripDetailsFor({ startDate: "soon" })).toEqual({});
  });
  it("crosses month ends correctly", () => {
    expect(tripDetailsFor({ startDate: "2026-12-30", endDate: "2027-01-02" }).days).toBe(4);
  });
});

describe("permitsLink with a trip", () => {
  it("carries start, days and riders so /permits fits the real trip", () => {
    expect(permitsLink(["Arunachal Pradesh"], undefined, "check", { from: "2026-12-20", days: 6, riders: 2 })).toBe(
      "/permits?states=arunachal-pradesh&from=2026-12-20&days=6&riders=2#check",
    );
  });
  it("is unchanged without one", () => {
    expect(permitsLink(["Arunachal Pradesh"])).toBe("/permits?states=arunachal-pradesh#check");
  });
});

const TRIP = "0b6f9a52-3c1e-4d8f-9a7b-2e5c6d7f8a90";

describe("the trip id on permits (T0.3)", () => {
  it("rides along in the link and reads back", () => {
    const link = permitsLink(["Nagaland"], undefined, "check", tripDetailsFor({ startDate: "2026-12-20", id: TRIP }));
    expect(link).toBe(`/permits?states=nagaland&from=2026-12-20&trip=${TRIP}#check`);
    expect(readTripDetails(new URLSearchParams(link.split("?")[1]!.split("#")[0])).tripId).toBe(TRIP);
  });
  it("drops an id that isn't a trip id", () => {
    expect(tripDetailsFor({ id: "draft" })).toEqual({});
    expect(readTripDetails(new URLSearchParams("trip=../x")).tripId).toBeUndefined();
  });
});

describe("permitsByState", () => {
  const rec = (id: string, state: string, trip_id: string | null): PermitRecord => ({
    id, state, trip_id, status: "not_applied", applied_date: null, received_date: null, expiry_date: null, trip_date: null,
  });
  // Newest first, as the tracker returns them.
  const rows = [rec("other", "Nagaland", "t9"), rec("mine", "Nagaland", TRIP), rec("loose", "Nagaland", null), rec("ap", "Arunachal Pradesh", null)];

  it("prefers the trip's own row, then one tracked without a trip", () => {
    const m = permitsByState(rows, TRIP);
    expect(m.get("Nagaland")?.id).toBe("mine");
    expect(m.get("Arunachal Pradesh")?.id).toBe("ap");
  });
  it("never counts another trip's permit", () => {
    expect(permitsByState([rec("other", "Nagaland", "t9")], TRIP).get("Nagaland")).toBeUndefined();
  });
  it("shows the newest row per state without a trip", () => {
    expect(permitsByState(rows).get("Nagaland")?.id).toBe("other");
  });
});
