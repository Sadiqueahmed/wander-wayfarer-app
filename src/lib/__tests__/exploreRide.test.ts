import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// CI has no Mapbox token; the road-time tests mock fetch, so a fake token is enough.
vi.mock("@/config/mapbox", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/config/mapbox")>()),
  MAPBOX_TOKEN: "pk.test",
  isMapboxConfigured: true,
}));
import { CAFE_HUBS } from "@/lib/cafes";
import { exploreOrigin, nearestFirst, seasonChip } from "@/lib/explore/ride";
import { fetchRoadTimes, hubTable, nearestHubLead, rideLookup, savedTimes, spotKey } from "@/lib/explore/roadTimes";
import hubTimes from "@/data/hubRoadTimes.json";

const GUWAHATI = { lat: 26.1445, lng: 91.7362, name: "Guwahati" };
const place = (slug: string, lngLat: [number, number] | null, images: string[] | null = ["/images/x.webp"]) => ({ slug, lngLat, images });

const KAZIRANGA = place("kaziranga-national-park", [93.3712, 26.5775]);
const TAWANG = place("tawang-monastery", [91.8594, 27.5861]);
const PEAK = place("shillong-peak", [91.88, 25.55]);

describe("road times from a hub town", () => {
  it("knows every hub town (the script's list matches CAFE_HUBS)", () => {
    expect(Object.keys((hubTimes as { hubs: object }).hubs).sort()).toEqual(CAFE_HUBS.map((h) => h.name).sort());
  });

  it("orders by road time, not straight line: Kaziranga before Tawang from Guwahati", () => {
    // In a straight line Tawang is nearer; by road it's ~14 h against ~5 h.
    const list = nearestFirst([TAWANG, KAZIRANGA, PEAK], rideLookup(GUWAHATI, hubTable("Guwahati")));
    expect(list.map((x) => x.place.slug)).toEqual(["shillong-peak", "kaziranga-national-park", "tawang-monastery"]);
    expect(list[1].ride!.minutes).toBeLessThan(6 * 60);
    expect(list[2].ride!.minutes).toBeGreaterThan(10 * 60);
    expect(list[1].ride!.fromName).toBe("Guwahati");
  });

  it("puts photos first, then no-photo places, then places with no location", () => {
    const list = nearestFirst(
      [place("no-spot", null), place("shillong-peak", [91.88, 25.55], ["/placeholder.svg"]), KAZIRANGA],
      rideLookup(GUWAHATI, hubTable("Guwahati")),
    );
    expect(list.map((x) => x.place.slug)).toEqual(["kaziranga-national-park", "shillong-peak", "no-spot"]);
    expect(list[2].ride).toBeNull();
  });

  it("estimates a place the table doesn't have yet", () => {
    const ride = rideLookup(GUWAHATI, hubTable("Guwahati"))(place("added-yesterday", [91.9, 26.2]));
    expect(ride).toMatchObject({ fromName: "Guwahati" });
    expect(ride!.minutes).toBeGreaterThan(0);
  });
});

describe("road times from the rider", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("before Mapbox answers: the nearest town's time plus the hop to it", () => {
    const me = { lat: 26.15, lng: 91.75, name: "you" }; // a few km from Guwahati
    const { table, lead } = nearestHubLead(me);
    const ride = rideLookup(me, table, lead)(KAZIRANGA)!;
    expect(ride.fromName).toBe("you");
    expect(ride.minutes).toBe(hubTable("Guwahati")!["kaziranga-national-park"][1] + lead[1]);
  });

  it("asks Mapbox in chunks of 24, keeps the answer for this spot, and leaves out places with no road", async () => {
    const places = Array.from({ length: 30 }, (_, i) => place(`p${i}`, [92 + i * 0.01, 26]));
    const fetchMock = vi.fn(async (url: string) => {
      const n = url.split("/driving/")[1].split("?")[0].split(";").length - 1;
      const durations = [[0, ...Array.from({ length: n }, (_, j) => (j === 0 ? null : 3600))]];
      const distances = [[0, ...Array.from({ length: n }, (_, j) => (j === 0 ? null : 50_000))]];
      return { json: async () => ({ code: "Ok", durations, distances }) } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
    const me = { lat: 26.1, lng: 91.7 };
    const times = await fetchRoadTimes(me, places);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(times.p1).toEqual([50, 60]);
    expect(times.p0).toBeUndefined(); // first of chunk 1: no road
    expect(times.p24).toBeUndefined(); // first of chunk 2
    // Saved: the same ~5 km spot reads it back without asking, even for the places with no road.
    expect(savedTimes({ lat: 26.11, lng: 91.71 }, places)).toEqual(times);
    expect(spotKey({ lat: 26.11, lng: 91.71 })).toBe(spotKey(me));
    // A place added since then means asking again.
    expect(savedTimes(me, [...places, place("new", [92.5, 26])])).toBeNull();
  });
});

describe("exploreOrigin", () => {
  it("uses the rider when the phone knows where they are", () => {
    expect(exploreOrigin({ lat: 27.1, lng: 93.6 }, [])).toEqual({ lat: 27.1, lng: 93.6, name: "you" });
  });

  it("else the town with most places within 3 hours", () => {
    const sikkim = [place("a", [88.61, 27.34]), place("b", [88.62, 27.33]), place("c", [88.5, 27.3]), place("d", [91.89, 25.57])];
    expect(exploreOrigin(null, sikkim).name).toBe("Gangtok");
  });
});

describe("seasonChip", () => {
  it("says Good now inside the best months, wrapping the new year", () => {
    expect(seasonChip("Nov - Apr", 11)).toEqual({ good: true, label: "Good now" });
    expect(seasonChip("Year-round", 6)).toEqual({ good: true, label: "Good now" });
  });

  it("else shows the best months with a dash", () => {
    expect(seasonChip("Mar-Jun, Oct-Nov", 11)).toEqual({ good: false, label: "Best Mar–Jun, Oct–Nov" });
    expect(seasonChip("Apr - Jun", 0)).toEqual({ good: false, label: "Best Apr–Jun" });
  });

  it("is null when we don't know", () => {
    expect(seasonChip(null, 3)).toBeNull();
    expect(seasonChip("  ", 3)).toBeNull();
  });
});
