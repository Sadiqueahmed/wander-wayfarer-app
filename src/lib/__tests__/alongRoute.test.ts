import { describe, expect, it } from "vitest";
import { alongSummary, kmIntoRoute, placesAlong, searchCenters, RADAR_SPACING_KM, type AlongKind } from "@/lib/route-intel/along";
import type { HelpPoint } from "@/lib/helpPoints";
import type { FoodPlace, OsmPlace } from "@/lib/osm";
import type { RouteService } from "@/lib/route-intel/scarcity";

// A straight road due east along 26° N, about 100 km long (0.1° lng ≈ 10 km here).
const line = Array.from({ length: 11 }, (_, i) => ({ lat: 26, lng: 91 + i * 0.1 }));
/** A point `km` along the road and `offKm` north of it. */
const at = (km: number, offKm = 0) => ({ lat: 26 + offKm / 110.574, lng: 91 + km / (111.32 * Math.cos((26 * Math.PI) / 180)) });

const osm = (ref: string, kind: OsmPlace["kind"], km: number, offKm = 0, detail: string | null = null): OsmPlace => ({
  ref, kind, name: `OSM ${ref}`, ...at(km, offKm), open24h: false, detail, emergency: null,
});
const help = (id: string, kind: string, km: number, verified = false): HelpPoint =>
  ({ id, kind, name: `Rider ${id}`, ...at(km), verification: verified ? "verified" : "unverified" }) as unknown as HelpPoint;

describe("placesAlong", () => {
  it("keeps places within 2 km of the route, in route order", () => {
    const places = placesAlong(line, {
      osm: [osm("node/3", "fuel", 70), osm("node/1", "fuel", 10, 1.5), osm("node/2", "fuel", 40, 5)],
    });
    expect(places.map((p) => p.key)).toEqual(["osm:node/1", "osm:node/3"]);
    expect(places[0].alongKm).toBeCloseTo(10, 0);
    expect(places[0].offKm).toBeCloseTo(1.5, 1);
  });

  it("groups mechanics, puncture shops, towing and hospitals as help", () => {
    const places = placesAlong(line, {
      osm: [osm("node/1", "mechanic", 10, 0, "Bike mechanic"), osm("node/2", "hospital", 20, 0, "Clinic")],
      helpPoints: [help("a", "puncture", 30), help("b", "towing", 50)],
    });
    expect(places.map((p) => [p.kind, p.detail])).toEqual([
      ["help", "Bike mechanic"],
      ["help", "Clinic"],
      ["help", "Puncture repair"],
      ["help", "Towing"],
    ]);
  });

  it("lists a place found twice once, under the most trusted source", () => {
    const pump = at(25);
    const places = placesAlong(line, {
      osm: [osm("node/9", "fuel", 25)],
      mapbox: [{ id: "x", kind: "fuel", name: "Indian Oil", ...pump, alongKm: 25, offKm: 0, place: null } as RouteService],
      helpPoints: [help("v", "fuel", 25.05, true)],
    });
    expect(places).toHaveLength(1);
    expect(places[0]).toMatchObject({ key: "hp:v", source: "verified", helpPointId: "v" });
  });

  it("keeps a pump and an ATM at the same spot: different kinds", () => {
    const places = placesAlong(line, { osm: [osm("node/1", "fuel", 25), osm("node/2", "atm", 25)] });
    expect(places.map((p) => p.kind).sort()).toEqual(["atm", "fuel"]);
  });

  it("adds food from the dhaba query", () => {
    const food: FoodPlace = { ref: "node/5", name: "Highway Dhaba", ...at(60, 0.2), detail: "Dhaba", open24h: false };
    expect(placesAlong(line, { food: [food] })[0]).toMatchObject({ kind: "food", detail: "Dhaba", source: "osm" });
  });

  it("returns nothing without a route", () => {
    expect(placesAlong([line[0]], { osm: [osm("node/1", "fuel", 0)] })).toEqual([]);
  });
});

describe("searchCenters", () => {
  it("covers start and end and spaces the rest along the road", () => {
    const long = Array.from({ length: 41 }, (_, i) => ({ lat: 26, lng: 91 + i * 0.1 })); // ~400 km
    const c = searchCenters(long, RADAR_SPACING_KM);
    expect(c[0]).toEqual({ lat: 26, lng: 91 });
    expect(c[c.length - 1]).toEqual({ lat: 26, lng: 95 });
    expect(c.length).toBeGreaterThanOrEqual(7);
    expect(c.length).toBeLessThanOrEqual(9);
  });

  it("drops repeats once snapped to the grid", () => {
    expect(searchCenters([{ lat: 26, lng: 91 }, { lat: 26.001, lng: 91.001 }], 1)).toHaveLength(1);
  });
});

describe("text", () => {
  it("summarises the chips that are on", () => {
    const places = placesAlong(line, { osm: [osm("node/1", "fuel", 10), osm("node/2", "fuel", 50), osm("node/3", "atm", 20)] });
    expect(alongSummary(places, new Set<AlongKind>(["fuel"]))).toBe("2 fuel stations within 2 km of your route");
    expect(alongSummary(places, new Set<AlongKind>(["fuel", "atm", "help"]))).toBe(
      "2 fuel stations, 1 ATM and 0 mechanics, puncture shops and hospitals within 2 km of your route",
    );
  });

  it("says how far into the route and how far off the road", () => {
    expect(kmIntoRoute({ alongKm: 42.4, offKm: 0.1 }, line)).toMatch(/^km 42 of 10\d$/);
    expect(kmIntoRoute({ alongKm: 42.4, offKm: 0.62 }, line)).toMatch(/· 600 m off the road$/);
    expect(kmIntoRoute({ alongKm: 42.4, offKm: 1.6 }, line)).toMatch(/· 1\.6 km off the road$/);
  });
});

describe("sweep", () => {
  const c = (n: number) => ({ lat: 26, lng: 91 + n });

  it("asks a refused point again once the rest are done", async () => {
    const { sweep } = await import("@/lib/route-intel/sweep");
    const tries = new Map<number, number>();
    const out = await sweep(
      [c(0), c(1), c(2)],
      async (p) => {
        const n = (tries.get(p.lng) ?? 0) + 1;
        tries.set(p.lng, n);
        if (p.lng === 92 && n === 1) throw new Error("502");
        return [p.lng];
      },
      new AbortController().signal,
      0,
    );
    expect(out.items.sort()).toEqual([91, 92, 93]);
    expect(out.failed).toBe(0);
    expect(tries.get(92)).toBe(2);
  });

  it("counts points that still fail, and throws when none answer", async () => {
    const { sweep } = await import("@/lib/route-intel/sweep");
    const some = await sweep([c(0), c(1)], async (p) => { if (p.lng === 92) throw new Error("502"); return [1]; }, new AbortController().signal, 0);
    expect(some.failed).toBe(1);
    await expect(sweep([c(0)], async () => { throw new Error("502"); }, new AbortController().signal, 0)).rejects.toThrow(/isn't answering/);
  });
});

describe("lastFuelPumps", () => {
  it("marks the pump before a long stretch with the km to the next fuel", async () => {
    const { lastFuelPumps } = await import("@/lib/route-intel/along");
    // A 400 km road east: pumps at km 10 and 30, then nothing until km 250, then km 300.
    const long = Array.from({ length: 41 }, (_, i) => ({ lat: 26, lng: 91 + i * 0.1 }));
    const kmLng = (km: number) => 91 + km / (111.32 * Math.cos((26 * Math.PI) / 180));
    const pump = (id: string, km: number) => ({ ...osm(id, "fuel", 0), lng: kmLng(km) });
    const places = placesAlong(long, { osm: [pump("node/1", 10), pump("node/2", 30), pump("node/3", 250), pump("node/4", 300)] });
    const last = lastFuelPumps(places, long);
    expect([...last.keys()]).toEqual(["osm:node/2", "osm:node/4"]);
    expect(last.get("osm:node/2")).toBeCloseTo(220, 0);
    // From km 300 to the end (~400 km) is the second stretch.
    expect(last.get("osm:node/4")!).toBeGreaterThan(80);
  });
});

describe("rideFuelPlan and fuelWarning (Ride Mode)", () => {
  // The same 400 km road: pumps at km 10 and 30 (OSM), km 250 (Mapbox only), then km 300.
  const long = Array.from({ length: 41 }, (_, i) => ({ lat: 26, lng: 91 + i * 0.1 }));
  const kmLng = (km: number) => 91 + km / (111.32 * Math.cos((26 * Math.PI) / 180));
  const pump = (id: string, km: number) => ({ ...osm(id, "fuel", 0), lng: kmLng(km) });
  const mbPump = (id: string, km: number): RouteService => ({ id, kind: "fuel", name: `Mapbox ${id}`, lat: 26, lng: kmLng(km), alongKm: km, offKm: 0, place: null });
  const pack = {
    osm: [pump("node/1", 10), pump("node/2", 30), pump("node/4", 300)],
    helpPoints: [],
    mapbox: [mbPump("bomdila", 250)],
    missedCells: 0,
    truncated: false,
  };

  it("says nothing unless the saved data is complete", async () => {
    const { rideFuelPlan } = await import("@/lib/route-intel/along");
    expect(rideFuelPlan({ ...pack, missedCells: 1 }, long)).toBeNull();
    expect(rideFuelPlan({ ...pack, truncated: true }, long)).toBeNull();
    expect(rideFuelPlan({ ...pack, mapbox: null }, long)).toBeNull();
    expect(rideFuelPlan({ ...pack, mapbox: undefined }, long)).toBeNull();
    expect(rideFuelPlan(pack, null)).toBeNull();
  });

  it("finds the gaps from OSM and Mapbox together", async () => {
    const { rideFuelPlan } = await import("@/lib/route-intel/along");
    const gaps = rideFuelPlan(pack, long)!;
    // km 30 → 250 (Mapbox's pump closes it), then km 300 → the end (~400).
    expect(gaps).toHaveLength(2);
    expect(gaps[0].lengthKm).toBeCloseTo(220, 0);
    expect(gaps[0].next?.name).toBe("Mapbox bomdila");
    expect(gaps[1].next).toBeNull();
    // Without Mapbox's pump the first gap would run to km 300: why OSM alone isn't trusted.
    expect(rideFuelPlan({ ...pack, mapbox: [] }, long)![0].lengthKm).toBeCloseTo(270, 0);
  });

  it("warns at the last pump, then counts down inside the gap", async () => {
    const { rideFuelPlan, fuelWarning } = await import("@/lib/route-intel/along");
    const gaps = rideFuelPlan(pack, long)!;
    const at30 = { lat: 26, lng: kmLng(30) };
    // Next pump ahead is the km 30 one: last fuel for ~220 km.
    const last = fuelWarning(gaps, 20, at30);
    expect(last?.type).toBe("last");
    expect(last?.type === "last" && last.gapKm).toBeCloseTo(220, 0);
    // 30 km past it, no pump in reach: ~190 km to Bomdila.
    const inGap = fuelWarning(gaps, 60, null);
    expect(inGap).toMatchObject({ type: "gap", next: "Mapbox bomdila" });
    expect(inGap?.type === "gap" && inGap.remainingKm).toBeCloseTo(190, 0);
    // Heading for the km 300 pump, the last before the destination.
    expect(fuelWarning(gaps, 270, { lat: 26, lng: kmLng(300) })).toMatchObject({ type: "last" });
    // Between pumps on a short stretch (km 250 → 300): nothing to say.
    expect(fuelWarning(gaps, 260, null)).toBeNull();
    expect(fuelWarning(gaps, 5, { lat: 26, lng: kmLng(10) })).toBeNull();
    expect(fuelWarning(null, 60, null)).toBeNull();
  });
});

describe("reportText", () => {
  it("says what the last rider saw and how long ago", async () => {
    const { reportText } = await import("@/lib/route-intel/along");
    const now = Date.parse("2026-12-19T12:00:00Z");
    expect(reportText("fuel", { status: "available", at: "2026-12-19T09:00:00Z" }, now)).toEqual({ text: "Had fuel · 3 h ago", ok: true });
    expect(reportText("atm", { status: "out", at: "2026-12-19T11:40:00Z" }, now)).toEqual({ text: "Out of cash or not working · 20 min ago", ok: false });
    expect(reportText("help", { status: "out", at: "2026-12-19T11:40:00Z" }, now)).toBeNull();
    expect(reportText("fuel", null, now)).toBeNull();
  });
});
