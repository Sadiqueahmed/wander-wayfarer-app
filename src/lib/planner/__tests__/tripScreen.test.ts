import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/types";
import { dayCards, tripMeta } from "../tripScreen";

const day = (items: DayPlan["items"], summary = { distanceKm: 0, durationMin: 0, estimatedCost: 0 }, date?: string): DayPlan => ({
  id: `d-${Math.random()}`,
  date,
  items,
  summary,
});

describe("tripMeta (11-trip)", () => {
  it("joins dates, distance and riders", () => {
    expect(
      tripMeta({ start_date: "2026-12-20", end_date: "2026-12-25", total_distance: 1010, travelers: 2, start_location: "Guwahati", end_location: "Tawang" }),
    ).toBe("20–25 Dec · 1,010 km · 2 riders");
  });
  it("says loop when the trip ends where it starts", () => {
    expect(tripMeta({ total_distance: 1010, start_location: "Guwahati, Assam", end_location: "Guwahati" })).toBe("1,010 km loop");
  });
  it("leaves out one rider and unset values", () => {
    expect(tripMeta({ travelers: 1 })).toBeNull();
    expect(tripMeta({ travelers: 0, total_distance: 0 })).toBeNull();
  });
});

describe("dayCards (11-trip)", () => {
  it("reads the leg, sights and stay the rider saved; the trip start dates the day, not a stale stamp", () => {
    const [c] = dayCards(
      [
        day(
          [
            { id: "l", type: "leg", title: "Bhalukpong to Dirang", distanceKm: 140, durationMin: 355 },
            { id: "a", type: "poi", title: "Tenga valley" },
            { id: "b", type: "photo", title: "Bomdila monastery" },
            { id: "s", type: "lodging", title: "Riverside homestay, Dirang" },
          ],
          { distanceKm: 140, durationMin: 355, estimatedCost: 0 },
          "2026-12-21",
        ),
      ],
      "2026-12-20",
    );
    expect(c).toMatchObject({
      n: 1,
      title: "Bhalukpong → Dirang",
      sub: "Sun 20 Dec · 140 km · about 6 h",
      sights: ["Tenga valley", "Bomdila monastery"],
      stay: "Riverside homestay, Dirang",
      stayOpen: false,
    });
  });

  it("counts dates on from the trip's start when a day has none", () => {
    const cards = dayCards([day([]), day([])], "2026-12-20");
    expect(cards[1].sub).toBe("Mon 21 Dec");
    expect(cards[1].title).toBe("Day 2");
  });

  it("hides the planner's filler: Explore X and Find accommodation", () => {
    const [c] = dayCards([
      day([
        { id: "l", type: "leg", title: "Guwahati to Bhalukpong" },
        { id: "e", type: "poi", title: "Explore Bhalukpong" },
        { id: "s", type: "lodging", title: "Find accommodation" },
      ]),
    ]);
    expect(c.sights).toEqual([]);
    expect(c.stay).toBeNull();
    expect(c.stayOpen).toBe(true);
    expect(c.sub).toBeNull();
  });

  it("is empty with no saved days", () => {
    expect(dayCards(undefined)).toEqual([]);
    expect(dayCards([])).toEqual([]);
  });
});
