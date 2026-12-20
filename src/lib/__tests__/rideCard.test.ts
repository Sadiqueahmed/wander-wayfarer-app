import { describe, expect, it } from "vitest";
import { fuelLine, kmText, rideCard, sameCard, type RideCardInput } from "@/lib/rideCard";

const base: RideCardInput = {
  rideTitle: "Guwahati → Tawang",
  riders: 4,
  kmLeft: 212.4,
  totalKm: 500,
  nextStop: null,
  alerts: [],
  fuel: null,
};

describe("rideCard", () => {
  it("leads with km to go and riders", () => {
    const c = rideCard(base);
    expect(c.title).toBe("Guwahati → Tawang");
    expect(c.text).toBe("212 km to go · 4 riders");
    expect(c.lines).toEqual(["212 km to go · 4 riders"]);
    expect(c.chip).toBe("212 km");
    expect(c.progress).toEqual({ max: 5000, value: 2876 });
    expect(c.urgent).toBe(false);
  });

  it("adds the next regroup point and next fuel when expanded", () => {
    const c = rideCard({
      ...base,
      riders: 1,
      nextStop: { name: "Bomdila", km: 8.24 },
      fuel: { type: "next", name: "IOCL Rupa", km: 3.5, lastForKm: null },
    });
    expect(c.text).toBe("212 km to go · 1 rider");
    expect(c.lines).toEqual(["212 km to go · 1 rider", "Regroup at Bomdila in 8.2 km", "Next fuel 3.5 km · IOCL Rupa"]);
  });

  it("puts a last-fuel or no-fuel warning on the collapsed line", () => {
    const last = rideCard({ ...base, fuel: { type: "next", name: "HP Dirang", km: 0.42, lastForKm: 81 } });
    expect(last.text).toBe("Last fuel for 81 km: HP Dirang, 400 m");
    expect(last.lines[1]).toBe("212 km to go · 4 riders");
    const gap = rideCard({ ...base, fuel: { type: "gap", remainingKm: 38.6 } });
    expect(gap.text).toBe("No fuel for about 39 km");
  });

  it("a danger alert takes the title and the chip", () => {
    const c = rideCard({
      ...base,
      alerts: [
        { key: "gap:a", tone: "danger", text: "Asha is 7 km behind" },
        { key: "stopped:b", tone: "warning", text: "Ben stopped 12 min ago" },
      ],
    });
    expect(c.title).toBe("Asha is 7 km behind");
    expect(c.urgent).toBe(true);
    expect(c.chip).toBe("Alert");
    expect(c.lines).toEqual(["212 km to go · 4 riders", "Ben stopped 12 min ago", "Guwahati → Tawang"]);
  });

  it("a warning alone doesn't take the title", () => {
    const c = rideCard({ ...base, alerts: [{ key: "signal:b", tone: "warning", text: "Ben: no signal for 20 min" }] });
    expect(c.title).toBe("Guwahati → Tawang");
    expect(c.lines).toContain("Ben: no signal for 20 min");
  });

  it("without a route: no km to go, no progress; chip falls back to the regroup point", () => {
    const c = rideCard({ ...base, kmLeft: null, totalKm: null, nextStop: { name: "Sela", km: 0.3 } });
    expect(c.text).toBe("4 riders");
    expect(c.progress).toBeNull();
    expect(c.chip).toBe("<1 km");
    expect(rideCard({ ...base, kmLeft: null, totalKm: null }).chip).toBeNull();
  });

  it("says almost there in the last km", () => {
    expect(rideCard({ ...base, kmLeft: 0.6 }).text).toBe("Almost there · 4 riders");
  });
});

describe("helpers", () => {
  it("kmText rounds like Ride Mode", () => {
    expect(kmText(0.04)).toBe("100 m");
    expect(kmText(0.66)).toBe("700 m");
    expect(kmText(4.25)).toBe("4.3 km");
    expect(kmText(41.6)).toBe("42 km");
  });
  it("fuelLine", () => {
    expect(fuelLine({ type: "next", name: "X", km: 12, lastForKm: null })).toBe("Next fuel 12 km · X");
  });
  it("sameCard compares the words", () => {
    const a = rideCard(base);
    expect(sameCard(null, a)).toBe(false);
    expect(sameCard(a, rideCard({ ...base }))).toBe(true);
    expect(sameCard(a, rideCard({ ...base, kmLeft: 150 }))).toBe(false);
  });
});
