import { beforeEach, describe, expect, it, vi } from "vitest";
import { LOWS_FRESH_MS, LOWS_KEY, LOWS_MAX_AGE_MS, ageText, isFresh, lowsUrl, parseLows, readLows, saveLows } from "../roadLows";
import { profileScale } from "../roadView";
import { TAWANG_ROAD } from "@/data/roads";

const NOW = Date.parse("2026-12-21T18:00:00Z");

describe("road lows", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it("keeps lows per road and drops ones too old to mean tonight", () => {
    saveLows({ road: "tawang", lows: [1, 5, -5, null], savedAt: NOW - 60_000 });
    expect(readLows("tawang", NOW)?.lows).toEqual([1, 5, -5, null]);
    expect(readLows("ziro", NOW)).toBeNull();
    expect(readLows("tawang", NOW + LOWS_MAX_AGE_MS)).toBeNull();
    localStorage.setItem(LOWS_KEY, "not json");
    expect(readLows("tawang", NOW)).toBeNull();
  });

  it("is fresh for 3 hours", () => {
    const v = { road: "tawang", lows: [1], savedAt: NOW };
    expect(isFresh(v, NOW + LOWS_FRESH_MS - 1)).toBe(true);
    expect(isFresh(v, NOW + LOWS_FRESH_MS)).toBe(false);
    expect(isFresh(null, NOW)).toBe(false);
  });

  it("says how old a saved value is", () => {
    expect(ageText(NOW - 30_000, NOW)).toBe("just now");
    expect(ageText(NOW - 40 * 60_000, NOW)).toBe("40 min ago");
    expect(ageText(NOW - 2 * 3_600_000, NOW)).toBe("2 h ago");
  });

  it("reads one place or several from Open-Meteo, rounding and skipping gaps", () => {
    expect(parseLows({ daily: { temperature_2m_min: [2.6] } }, 1)).toEqual([3]);
    expect(parseLows([{ daily: { temperature_2m_min: [-4.5] } }, { daily: {} }], 3)).toEqual([-4, null, null]);
    expect(lowsUrl([{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }])).toContain("latitude=1,3&longitude=2,4");
  });
});

describe("altitude profile", () => {
  it("puts the start on the left, the road's end on the right and the pass at the top", () => {
    const { x, y } = profileScale(TAWANG_ROAD, 360, 84);
    expect(x(0)).toBe(8);
    expect(x(TAWANG_ROAD.km)).toBe(352);
    expect(y(TAWANG_ROAD.pass.altM)).toBe(16);
    expect(y(0)).toBe(70);
  });
});
