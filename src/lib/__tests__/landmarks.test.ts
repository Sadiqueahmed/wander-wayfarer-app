import { describe, expect, it } from "vitest";
import { sampleLine, type ProfilePoint } from "@/lib/route-intel/elevation";
import { elevationAt, pickLabels, rideLandmarks, shortName, type Landmark } from "@/lib/route-intel/landmarks";
import type { ScarcityGap } from "@/lib/route-intel/scarcity";
import { NORTHEAST_GAZETTEER } from "@/lib/mapbox/northeast-gazetteer";

const at = (name: string) => {
  const g = NORTHEAST_GAZETTEER.find((x) => x.name === name)!;
  return { lat: g.lat, lng: g.lng };
};

// A straight-segment stand-in for Guwahati → Tawang that passes through the real points.
const guwahati = { lat: 26.1445, lng: 91.7362 };
const bhalukpongGate = { lat: 27.0109, lng: 92.64622 };
const line = [guwahati, bhalukpongGate, at("Bomdila"), at("Dirang"), at("Sela Pass"), at("Tawang")];
const profile: ProfilePoint[] = sampleLine(line, 100).map((p, i) => ({ ...p, elevM: i * 40 }));

describe("rideLandmarks", () => {
  const r = rideLandmarks({ profile, line });

  it("names the pass and the towns on the way, in route order", () => {
    const names = r.landmarks.map((l) => l.name);
    expect(names).toContain("Sela Pass");
    expect(names).toContain("Bomdila");
    expect(names).toContain("Dirang");
    expect(r.landmarks.find((l) => l.name === "Sela Pass")!.kind).toBe("pass");
    const kms = r.landmarks.map((l) => l.alongKm);
    expect(kms).toEqual([...kms].sort((a, b) => a - b));
  });

  it("leaves out the ends (Tawang is the destination)", () => {
    expect(r.landmarks.map((l) => l.name)).not.toContain("Tawang");
  });

  it("reads heights from the profile, not the gazetteer", () => {
    const sela = r.landmarks.find((l) => l.name === "Sela Pass")!;
    expect(sela.elevM).toBeCloseTo(elevationAt(profile, sela.alongKm), 5);
  });

  it("finds the Bhalukpong ILP gate", () => {
    expect(r.gates.map((g) => g.name)).toContain("Bhalukpong");
  });

  it("keeps the rider's own stop over a gazetteer town at the same place", () => {
    const withStop = rideLandmarks({ profile, line, stops: [{ ...at("Dirang"), name: "Night halt: Dirang, West Kameng" }] });
    const dirang = withStop.landmarks.filter((l) => /dirang/i.test(l.name));
    expect(dirang).toHaveLength(1);
    expect(dirang[0]).toMatchObject({ kind: "stop", name: "Dirang" });
  });

  it("draws only fuel gaps, not cash gaps", () => {
    const gap = (kind: "fuel" | "atm"): ScarcityGap => ({ kind, fromKm: 300, toKm: 420, lengthKm: 120, before: null, after: null, tone: "warning" });
    const withGaps = rideLandmarks({ profile, line, gaps: [gap("fuel"), gap("atm")] });
    expect(withGaps.noFuel).toEqual([{ fromKm: 300, toKm: 420, lengthKm: 120, tone: "warning" }]);
  });

  it("is empty for a route far from any landmark", () => {
    const shillong = [{ lat: 25.5788, lng: 91.8933 }, { lat: 25.6, lng: 91.95 }];
    const p = sampleLine(shillong, 10).map((x) => ({ ...x, elevM: 1500 }));
    expect(rideLandmarks({ profile: p, line: shillong })).toEqual({ landmarks: [], gates: [], noFuel: [] });
  });
});

describe("elevationAt", () => {
  const p = [
    { lat: 0, lng: 0, alongKm: 0, elevM: 100 },
    { lat: 0, lng: 0, alongKm: 10, elevM: 300 },
  ];
  it("interpolates and clamps", () => {
    expect(elevationAt(p, 5)).toBe(200);
    expect(elevationAt(p, -1)).toBe(100);
    expect(elevationAt(p, 99)).toBe(300);
  });
});

describe("pickLabels", () => {
  const l = (kind: Landmark["kind"], name: string, alongKm: number, elevM = 0): Landmark => ({ kind, name, alongKm, elevM });
  it("keeps a pass over a town that would overlap it", () => {
    const picked = pickLabels([l("town", "Senge", 100), l("pass", "Sela Pass", 102, 4000)], 1);
    expect(picked.map((x) => x.name)).toEqual(["Sela Pass"]);
  });
  it("keeps both when there's room", () => {
    const picked = pickLabels([l("town", "Bomdila", 100), l("pass", "Sela Pass", 300)], 1);
    expect(picked.map((x) => x.name)).toEqual(["Bomdila", "Sela Pass"]);
  });
});

describe("shortName", () => {
  it("drops the night-halt prefix and the address", () => {
    expect(shortName("Night halt: Dirang")).toBe("Dirang");
    expect(shortName("Dirang, West Kameng, Arunachal Pradesh")).toBe("Dirang");
  });
});

describe("pickLabels with heights", () => {
  const l = (kind: Landmark["kind"], name: string, alongKm: number): Landmark => ({ kind, name, alongKm, elevM: 0 });
  it("keeps both when they sit at clearly different heights", () => {
    const tops: Record<string, number> = { "Sela Pass": 5, Bomdila: 70 };
    const picked = pickLabels([l("town", "Bomdila", 100), l("pass", "Sela Pass", 102)], 1, (x) => tops[x.name]);
    expect(picked.map((x) => x.name)).toEqual(["Bomdila", "Sela Pass"]);
  });
});

describe("Nagaland gates", () => {
  // Dimapur → Kohima along NH-29 / NH-2, through the real gate points.
  const line = [
    { lat: 25.9091, lng: 93.7276 }, // Dimapur station (start)
    { lat: 25.9163, lng: 93.7486 }, // Khatkhati Gate
    { lat: 25.8839, lng: 93.7711 }, // near the airport
    { lat: 25.7614, lng: 93.8331 }, // Chumoukedima
    { lat: 25.6747, lng: 94.1086 }, // Kohima entry
  ];
  const profile = sampleLine(line, 50).map((p) => ({ ...p, elevM: 500 }));
  const { gates } = rideLandmarks({ profile, line });

  it("leaves out the railway and airport counters", () => {
    expect(gates.map((g) => g.name).join(" ")).not.toMatch(/railway|airport/i);
  });
  it("shows each road gate once, with a short name", () => {
    expect(gates.map((g) => g.name)).toEqual(["Khatkhati Gate", "Chumoukedima Checkpost", "Kohima Entry Checkpost"]);
  });
});
