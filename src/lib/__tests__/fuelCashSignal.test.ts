import { describe, expect, it, vi } from "vitest";

// offlineQueue imports the Supabase client, which needs localStorage (absent in CI's Node).
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { overpassQuery, parseOverpass, snapCenter } from "@/lib/osm";
import { latestReports, mergeSupplies, nearest } from "@/lib/fuelCash";
import { agreementText, summarizeCoverage } from "@/lib/network";
import { isRefused } from "@/lib/offlineQueue";
import type { HelpPoint } from "@/lib/helpPoints";

const TEZPUR = { lat: 26.633, lng: 92.8 };

describe("osm", () => {
  it("snaps to a ~5 km grid so nearby riders share a query", () => {
    expect(snapCenter({ lat: 26.6331, lng: 92.7987 })).toEqual({ lat: 26.65, lng: 92.8 });
  });

  it("asks for fuel and ATMs, including banks with an ATM, around the point", () => {
    const q = overpassQuery({ lat: 26.65, lng: 92.8 }, 40);
    expect(q).toContain('node["amenity"="fuel"](around:40000,26.65,92.8);');
    expect(q).toContain('way["amenity"="fuel"]');
    expect(q).toContain('node["amenity"="bank"]["atm"="yes"]');
    expect(q).toContain("out center tags;");
  });

  it("parses nodes and ways, names them, and skips the rest", () => {
    const points = parseOverpass({
      elements: [
        { type: "node", id: 1, lat: 26.6, lon: 92.8, tags: { amenity: "fuel", brand: "Indian Oil", opening_hours: "24/7" } },
        { type: "way", id: 2, center: { lat: 26.7, lon: 92.9 }, tags: { amenity: "fuel" } },
        { type: "node", id: 3, lat: 26.6, lon: 92.81, tags: { amenity: "atm", operator: "SBI" } },
        { type: "node", id: 4, lat: 26.6, lon: 92.82, tags: { amenity: "bank", atm: "yes", name: "Canara Bank" } },
        { type: "node", id: 5, lat: 26.6, lon: 92.83, tags: { amenity: "bank" } },
        { type: "way", id: 6, tags: { amenity: "fuel" } },
        { type: "node", id: 1, lat: 26.6, lon: 92.8, tags: { amenity: "fuel" } },
      ],
    });
    expect(points).toEqual([
      { ref: "node/1", kind: "fuel", name: "Indian Oil", lat: 26.6, lng: 92.8, open24h: true, detail: null, emergency: null },
      { ref: "way/2", kind: "fuel", name: "Fuel station", lat: 26.7, lng: 92.9, open24h: false, detail: null, emergency: null },
      { ref: "node/3", kind: "atm", name: "SBI ATM", lat: 26.6, lng: 92.81, open24h: false, detail: null, emergency: null },
      { ref: "node/4", kind: "atm", name: "Canara Bank ATM", lat: 26.6, lng: 92.82, open24h: false, detail: null, emergency: null },
    ]);
    expect(parseOverpass(null)).toEqual([]);
    expect(parseOverpass({ elements: "nope" })).toEqual([]);
  });
});

const hp = (id: string, kind: string, lat: number, lng: number, verification = "community") =>
  ({ id, kind, name: `HP ${id}`, area: "Tezpur", state: "Assam", lat, lng, open_24h: false, verification }) as unknown as HelpPoint;

describe("fuel and cash radar", () => {
  const osm = [
    { ref: "node/1", kind: "fuel" as const, name: "OSM copy", lat: 26.6331, lng: 92.8001, open24h: false, detail: null, emergency: null },
    { ref: "node/2", kind: "fuel" as const, name: "OSM far", lat: 26.9, lng: 92.8, open24h: false, detail: null, emergency: null },
    { ref: "node/3", kind: "atm" as const, name: "OSM ATM", lat: 26.633, lng: 92.8005, open24h: false, detail: null, emergency: null },
  ];

  it("drops OSM copies of rider-added places of the same kind only", () => {
    const merged = mergeSupplies([hp("a", "fuel", 26.633, 92.8), hp("m", "mechanic", 26.633, 92.8)], osm);
    expect(merged.map((p) => p.key)).toEqual(["hp:a", "osm:node/2", "osm:node/3"]);
    expect(merged[0]).toMatchObject({ source: "community", area: "Tezpur, Assam", helpPointId: "a", osmRef: null });
  });

  it("adds Mapbox pumps from a saved trip, without copies of rider or OSM ones", () => {
    const mapbox = [
      { id: "mb1", kind: "fuel" as const, name: "Indian Oil", lat: 26.6331, lng: 92.8002, alongKm: 0, offKm: 0, place: "Tezpur" },
      { id: "mb2", kind: "fuel" as const, name: "HPCL", lat: 26.9, lng: 92.8003, alongKm: 0, offKm: 0, place: null },
      { id: "mb3", kind: "fuel" as const, name: "Only on Mapbox", lat: 27.1, lng: 92.8, alongKm: 0, offKm: 0, place: null },
    ];
    const merged = mergeSupplies([hp("a", "fuel", 26.633, 92.8)], osm, mapbox);
    // mb1 is the rider's pump; mb2 is OSM's node/2 (Mapbox kept, ranked above OSM).
    expect(merged.map((p) => p.key)).toEqual(["hp:a", "mb:mb2", "mb:mb3", "osm:node/3"]);
    expect(merged[1]).toMatchObject({ source: "mapbox", helpPointId: null, osmRef: null });
  });

  it("sorts by whole km, then trust, and stops at 60 km", () => {
    const points = mergeSupplies(
      [hp("v", "fuel", 26.64, 92.8, "verified"), hp("c", "fuel", 26.6331, 92.81)],
      [
        { ref: "node/9", kind: "fuel", name: "Closest", lat: 26.6331, lng: 92.8, open24h: false, detail: null, emergency: null },
        { ref: "node/10", kind: "fuel", name: "Too far", lat: 27.4, lng: 92.8, open24h: false, detail: null, emergency: null },
      ],
    );
    const hits = nearest(points, TEZPUR, "fuel", new Map(), 5);
    // OSM (~0 km), verified (~0.8 km) and community (~1 km) all fall in the 0–1 km bucket, so trust decides.
    expect(hits.map((h) => h.key)).toEqual(["hp:v", "hp:c", "osm:node/9"]);
    expect(hits.every((h) => h.km < 60)).toBe(true);
  });

  it("keeps the newest report per place from the last 24 hours", () => {
    const now = Date.parse("2026-11-09T12:00:00Z");
    const latest = latestReports(
      [
        { help_point_id: "a", osm_ref: null, kind: "fuel", status: "available", observed_at: "2026-11-09T08:00:00Z" },
        { help_point_id: "a", osm_ref: null, kind: "fuel", status: "out", observed_at: "2026-11-09T10:00:00Z" },
        { help_point_id: null, osm_ref: "node/3", kind: "atm", status: "out", observed_at: "2026-11-08T10:00:00Z" },
      ],
      now,
    );
    expect(latest.get("hp:a")).toEqual({ status: "out", at: "2026-11-09T10:00:00Z" });
    expect(latest.has("osm:node/3")).toBe(false);
  });
});

describe("network coverage", () => {
  const now = Date.parse("2026-11-09T12:00:00Z");
  const r = (id: string, carrier: string, signal: string, lat: number, observed_at: string) => ({
    id,
    carrier,
    signal,
    lat,
    lng: 92.8,
    observed_at,
  });

  it("summarises each carrier from nearby, recent reports", () => {
    const rows = summarizeCoverage(
      [
        r("1", "jio", "data", 26.633, "2026-11-08T12:00:00Z"),
        r("2", "jio", "calls", 26.634, "2026-11-01T12:00:00Z"),
        r("3", "jio", "data", 26.635, "2026-10-01T12:00:00Z"),
        r("4", "bsnl", "none", 26.7, "2026-11-08T12:00:00Z"), // ~7 km away
        r("5", "airtel", "none", 26.633, "2026-01-01T12:00:00Z"), // too old
      ],
      TEZPUR,
      now,
    );
    const jio = rows.find((x) => x.carrier === "jio")!;
    expect(jio.count).toBe(3);
    expect(jio.latest?.signal).toBe("data");
    expect(agreementText(jio)).toBe("2 of 3 reports say this");
    expect(rows.find((x) => x.carrier === "bsnl")!.latest).toBeNull();
    expect(rows.find((x) => x.carrier === "airtel")!.count).toBe(0);
    expect(rows.map((x) => x.carrier)).toEqual(["jio", "airtel", "bsnl", "vi"]);
  });
});

describe("offline queue", () => {
  it("drops inserts the server refused, keeps auth and network failures", () => {
    expect(isRefused({ code: "22023" })).toBe(true);
    expect(isRefused({ code: "23505" })).toBe(true);
    expect(isRefused({ code: "54000" })).toBe(true);
    expect(isRefused({ code: "P0001" })).toBe(true);
    expect(isRefused({ code: "42501" })).toBe(false);
    expect(isRefused({ code: "PGRST301" })).toBe(false);
    expect(isRefused({ code: "" })).toBe(false);
    expect(isRefused(null)).toBe(false);
  });
});
