import { describe, expect, it } from "vitest";
import { HILL_TIME_FACTOR, hoursMinutes, isHillRoute, ridingMinutes, timeFactor } from "@/lib/planner/ridingTime";

describe("riding time", () => {
  it("adds the hill buffer only on hill routes", () => {
    expect(isHillRoute([{ name: "Guwahati" }, { name: "Kigwema, Nagaland" }])).toBe(true);
    expect(isHillRoute([{ name: "Guwahati" }, { name: "Jorhat", address: "Assam" }])).toBe(false);
    expect(timeFactor(true)).toBe(HILL_TIME_FACTOR);
    expect(timeFactor(false)).toBe(1);
  });

  it("gives the same time the trip summary shows (the reported mismatch)", () => {
    // Mapbox said 10h 16m for Guwahati → Kigwema; the summary showed 15h 24m.
    const mapMinutes = 10 * 60 + 16;
    expect(hoursMinutes(ridingMinutes(mapMinutes, true))).toBe("15h 24m");
    expect(hoursMinutes(ridingMinutes(mapMinutes, false))).toBe("10h 16m");
  });

  it("never prints 60 minutes, and rounds to the minute", () => {
    expect(hoursMinutes(659.6)).toBe("11h 0m");
    expect(hoursMinutes(615.4)).toBe("10h 15m");
    expect(hoursMinutes(-3)).toBe("0h 0m");
  });
});
