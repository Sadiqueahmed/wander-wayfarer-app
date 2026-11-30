import { describe, expect, it, vi } from "vitest";
import { INDIA_BORDER } from "@/data/indiaBorder";
import { inRing, loadInIndia, makeInside } from "@/lib/geo/india";
import { mergeSupplies } from "@/lib/fuelCash";
import { countHelpKinds, helpList, type HelpPoint } from "@/lib/helpPoints";
import { fetchOsmPlaces, overpassQuery, parseOverpass, type OsmPlace } from "@/lib/osm";
import { fixedByKind } from "@/lib/sos";

// The osm-overpass edge function isn't reachable here, so the browser race answers.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: async () => ({ data: null, error: new Error("not deployed") }) } },
}));

describe("India border", () => {
  const inIndia = makeInside(INDIA_BORDER);

  it.each([
    ["Tawang District Hospital", 27.589, 91.8646],
    ["Shillong", 25.57, 91.88],
    ["Dawki", 25.188, 92.02],
    ["Jaigaon", 26.8466, 89.3757],
    ["Moreh", 24.2496, 94.3015],
    ["Gangtok", 27.33, 88.61],
    ["Agartala", 23.83, 91.28],
    ["Port Blair", 11.62, 92.73],
  ])("keeps %s", (_, lat, lng) => {
    expect(inIndia({ lat, lng })).toBe(true);
  });

  it.each([
    ["Trashiyangtse, Bhutan", 27.602, 91.497],
    ["Sakteng, Bhutan", 27.403, 91.92],
    ["Tamabil, Bangladesh", 25.175, 92.025],
    ["Tamu, Myanmar", 24.2186, 94.3087],
    ["Akhaura, Bangladesh", 23.87, 91.21],
    ["Birgunj, Nepal", 27.01, 84.88],
  ])("drops %s", (_, lat, lng) => {
    expect(inIndia({ lat, lng })).toBe(false);
  });

  it("ray-casts a simple square", () => {
    const square = [[0, 0], [2, 0], [2, 2], [0, 2]] as const;
    expect(inRing({ lat: 1, lng: 1 }, square)).toBe(true);
    expect(inRing({ lat: 3, lng: 1 }, square)).toBe(false);
  });

  it("loads the border once", async () => {
    expect(await loadInIndia()).toBe(await loadInIndia());
  });
});

describe("OSM help places", () => {
  it("asks for hospitals, clinics and repair shops in the same query", () => {
    const q = overpassQuery({ lat: 27.6, lng: 91.85 }, 40);
    expect(q).toContain('node["amenity"~"^(hospital|clinic)$"](around:40000,27.6,91.85);');
    expect(q).toContain('way["amenity"~"^(hospital|clinic)$"]');
    expect(q).toContain('node["shop"~"^(motorcycle_repair|car_repair|tyres)$"]');
    expect(q).toContain('way["shop"~"^(motorcycle_repair|car_repair|tyres)$"]');
    expect(q).toContain('node["amenity"="fuel"]');
  });

  it("classifies and names them, with the emergency tag and never a phone", () => {
    const places = parseOverpass({
      elements: [
        { type: "node", id: 1, lat: 27.589, lon: 91.865, tags: { amenity: "hospital", name: "District Hospital, Tawang", emergency: "yes", phone: "+91 3794 222222" } },
        { type: "way", id: 2, center: { lat: 27.5, lon: 91.8 }, tags: { amenity: "clinic", operator: "Govt of AP" } },
        { type: "node", id: 3, lat: 27.5, lon: 91.8, tags: { amenity: "hospital", emergency: "no" } },
        { type: "node", id: 4, lat: 25.57, lon: 91.88, tags: { shop: "motorcycle_repair", name: "Kharkongor Bike Works" } },
        { type: "node", id: 5, lat: 25.57, lon: 91.88, tags: { shop: "car_repair" } },
        { type: "way", id: 6, center: { lat: 25.57, lon: 91.88 }, tags: { shop: "tyres", opening_hours: "24/7" } },
        { type: "node", id: 7, lat: 25.57, lon: 91.88, tags: { amenity: "pharmacy" } },
      ],
    });
    expect(places).toEqual([
      { ref: "node/1", kind: "hospital", name: "District Hospital, Tawang", lat: 27.589, lng: 91.865, open24h: false, detail: "Hospital", emergency: true },
      { ref: "way/2", kind: "hospital", name: "Clinic", lat: 27.5, lng: 91.8, open24h: false, detail: "Clinic", emergency: null },
      { ref: "node/3", kind: "hospital", name: "Hospital", lat: 27.5, lng: 91.8, open24h: false, detail: "Hospital", emergency: false },
      { ref: "node/4", kind: "mechanic", name: "Kharkongor Bike Works", lat: 25.57, lng: 91.88, open24h: false, detail: "Bike mechanic", emergency: null },
      { ref: "node/5", kind: "mechanic", name: "Car mechanic", lat: 25.57, lng: 91.88, open24h: false, detail: "Car mechanic", emergency: null },
      { ref: "way/6", kind: "puncture", name: "Tyre shop", lat: 25.57, lng: 91.88, open24h: true, detail: "Tyre shop", emergency: null },
    ]);
    expect(JSON.stringify(places)).not.toContain("3794");
  });

  it("drops places outside India from a live fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        elements: [
          { type: "node", id: 1, lat: 27.589, lon: 91.8646, tags: { amenity: "hospital", name: "District Hospital, Tawang" } },
          { type: "node", id: 2, lat: 27.602, lon: 91.497, tags: { amenity: "hospital", name: "Trashiyangtse Hospital" } },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const places = await fetchOsmPlaces({ lat: 27.6, lng: 91.85 });
      expect(places.map((p) => p.name)).toEqual(["District Hospital, Tawang"]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps hospitals and repair shops out of the fuel and cash radar", () => {
    const osm = [place("node/1", "hospital", 26.6, 92.8), place("node/2", "fuel", 26.6, 92.8)];
    expect(mergeSupplies([], osm).map((p) => p.key)).toEqual(["osm:node/2"]);
  });
});

function place(ref: string, kind: OsmPlace["kind"], lat: number, lng: number): OsmPlace {
  return { ref, kind, name: ref, lat, lng, open24h: false, detail: null, emergency: null };
}

const hp = (id: string, kind: string, lat: number, lng: number, created = "2026-11-01T00:00:00Z") =>
  ({ id, kind, name: `HP ${id}`, lat, lng, verification: "community", created_at: created }) as unknown as HelpPoint;

describe("help list with OSM places", () => {
  const SHILLONG = { lat: 25.57, lng: 91.88 };
  const riders = [hp("m", "mechanic", 25.57, 91.88), hp("f", "fuel", 25.6, 91.88)];
  const osm = [
    place("node/1", "mechanic", 25.5705, 91.8805), // ~70 m from rider "m": same place
    place("node/2", "puncture", 25.5705, 91.8805), // same spot, other kind: kept
    place("node/3", "hospital", 25.58, 91.88),
    place("node/4", "fuel", 25.571, 91.88), // fuel lives in the radar, not here
  ];

  it("drops OSM copies of rider points of the same kind and sorts everything by distance", () => {
    const list = helpList(riders, osm, SHILLONG);
    expect(list.map((i) => i.key)).toEqual(["hp:m", "osm:node/2", "osm:node/3", "hp:f"]);
  });

  it("filters by kind", () => {
    expect(helpList(riders, osm, SHILLONG, "hospital").map((i) => i.key)).toEqual(["osm:node/3"]);
    expect(helpList(riders, osm, SHILLONG, "mechanic").map((i) => i.key)).toEqual(["hp:m"]);
  });

  it("counts kinds across both sources", () => {
    expect(countHelpKinds(helpList(riders, osm, SHILLONG))).toEqual({ mechanic: 1, puncture: 1, hospital: 1, fuel: 1 });
  });

  it("without a location keeps riders' order (newest first)", () => {
    const list = helpList([hp("a", "mechanic", 25, 91, "2026-11-01T00:00:00Z"), hp("b", "mechanic", 26, 92, "2026-11-05T00:00:00Z")], [], null);
    expect(list.map((i) => i.key)).toEqual(["hp:b", "hp:a"]);
  });
});

describe("who fixed it", () => {
  it("asks after a breakdown or flat tyre only", () => {
    expect(fixedByKind("breakdown")).toBe("mechanic");
    expect(fixedByKind("flat_tire")).toBe("puncture");
    expect(fixedByKind("medical")).toBeNull();
    expect(fixedByKind("other")).toBeNull();
  });
});
