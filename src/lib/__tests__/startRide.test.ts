import { describe, expect, it } from "vitest";
import { arriveByFor, arriveByFrom, packForTrip, rideTitleFor, ridingForText, toTimeInput, tripChoices } from "../startRide";

const trip = (id: string, title: string, from = "Guwahati, Assam", to = "Tawang, Arunachal Pradesh", duration: number | null = null) => ({
  id,
  title,
  start_location: from,
  end_location: to,
  duration,
});
const pack = (id: string, title: string, from = "Guwahati", to = "Tawang", durationMin = 0) => ({ id, title, from, to, durationMin });

describe("packForTrip", () => {
  it("matches by title first", () => {
    expect(packForTrip(trip("t1", "Tawang loop"), [pack("p0", "Other"), pack("p1", "Tawang loop", "X", "Y")])?.id).toBe("p1");
  });
  it("falls back to start and end for an untitled trip", () => {
    expect(packForTrip(trip("t1", " "), [pack("p1", "Guwahati to Tawang")])?.id).toBe("p1");
  });
  it("finds nothing when neither matches", () => {
    expect(packForTrip(trip("t1", "Ziro", "Itanagar", "Ziro"), [pack("p1", "Tawang loop")])).toBeUndefined();
  });
  it("matches the trip's own pack by id first (T0.3)", () => {
    const own = { ...pack("p2", "Renamed later", "A", "B"), tripId: "t1" };
    expect(packForTrip(trip("t1", "Tawang loop"), [pack("p1", "Tawang loop"), own])?.id).toBe("p2");
  });
  it("never takes another trip's pack, even with the same title", () => {
    expect(packForTrip(trip("t1", "Tawang loop"), [{ ...pack("p1", "Tawang loop"), tripId: "t9" }])).toBeUndefined();
  });
});

describe("tripChoices", () => {
  it("joins a trip saved both ways into one row, and keeps phone-only trips after", () => {
    const rows = tripChoices(
      [trip("t1", "Tawang loop", undefined, undefined, 600), trip("t2", "Ziro", "Itanagar", "Ziro")],
      [pack("p1", "Tawang loop", "Guwahati", "Tawang", 540), pack("p2", "Majuli day", "Jorhat", "Majuli", 120)],
    );
    expect(rows.map((r) => [r.key, r.serverTripId, r.packId, r.durationMin])).toEqual([
      ["trip:t1", "t1", "p1", 600],
      ["trip:t2", "t2", null, null],
      ["pack:p2", null, "p2", 120],
    ]);
    expect(rows[0].route).toBe("Guwahati → Tawang");
  });
  it("never gives one pack to two trips", () => {
    const rows = tripChoices([trip("t1", "Same"), trip("t2", "Same")], [pack("p1", "Same")]);
    expect(rows.filter((r) => r.packId === "p1")).toHaveLength(1);
  });
  it("names an untitled trip from its ends", () => {
    expect(tripChoices([trip("t1", "")], [])[0].title).toBe("Guwahati → Tawang");
  });
});

describe("arrive by", () => {
  const now = new Date(2026, 11, 19, 9, 7);
  it("suggests the riding time plus a fifth, rounded up to the quarter hour", () => {
    // 300 min × 1.2 = 6 h → 15:07 → 15:15
    expect(toTimeInput(arriveByFor(300, now)!)).toBe("15:15");
    expect(arriveByFor(null, now)).toBeNull();
    expect(arriveByFor(0, now)).toBeNull();
  });
  it("reads a time as today, or tomorrow once it has passed", () => {
    expect(arriveByFrom("17:30", now)!.getDate()).toBe(19);
    expect(arriveByFrom("08:00", now)!.getDate()).toBe(20);
    // A few minutes' grace for a slow tap: still today.
    expect(arriveByFrom("09:05", now)!.getDate()).toBe(19);
  });
  it("refuses a bad value", () => {
    expect(arriveByFrom("", now)).toBeNull();
    expect(arriveByFrom("25:00", now)).toBeNull();
    expect(arriveByFrom("soon", now)).toBeNull();
  });
});

describe("labels", () => {
  it("names the ride from the trip, the destination, or neither", () => {
    expect(rideTitleFor(tripChoices([trip("t1", "Tawang loop")], [])[0], null)).toBe("Tawang loop");
    expect(rideTitleFor(null, "Shillong, Meghalaya")).toBe("Riding to Shillong");
    expect(rideTitleFor(null, null)).toBe("My ride");
  });
  it("says how long the ride has been going", () => {
    const start = "2026-12-19T03:00:00.000Z";
    expect(ridingForText(start, Date.parse(start) + 8 * 60_000)).toBe("8 min");
    expect(ridingForText(start, Date.parse(start) + 72 * 60_000)).toBe("1h 12m");
    expect(ridingForText(start, Date.parse(start) - 60_000)).toBe("0 min");
  });
});
