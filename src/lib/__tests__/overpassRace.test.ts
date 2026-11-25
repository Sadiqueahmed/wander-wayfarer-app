import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOsmFood, OSM_ENDPOINTS, OSM_HEDGE_MS } from "@/lib/osm";

// R1.21c: the Overpass servers are asked in a staggered race, not one by one.
const ok = (name: string) => ({
  ok: true,
  json: async () => ({ elements: [{ type: "node", id: 1, lat: 27.589, lon: 91.8646, tags: { amenity: "restaurant", name } }] }),
});
const hang = (_url: string, init: RequestInit) =>
  new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))));
const at = { lat: 27.6, lng: 91.85 };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Overpass race", () => {
  it("asks the mirror straight away when the main server fails fast", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 502 })
      .mockResolvedValueOnce(ok("Mirror Dhaba"));
    vi.stubGlobal("fetch", fetchMock);
    const places = await fetchOsmFood(at);
    expect(places.map((p) => p.name)).toEqual(["Mirror Dhaba"]);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(OSM_ENDPOINTS);
  });

  it("asks the mirror after a short head start when the main server hangs, and cancels the main one", async () => {
    vi.useFakeTimers();
    let mainSignal: AbortSignal | undefined;
    const fetchMock = vi.fn((url: string, init: RequestInit) => {
      if (url === OSM_ENDPOINTS[0]) {
        mainSignal = init.signal ?? undefined;
        return hang(url, init);
      }
      return Promise.resolve(ok("Mirror Dhaba"));
    });
    vi.stubGlobal("fetch", fetchMock);
    const pending = fetchOsmFood(at);
    await vi.advanceTimersByTimeAsync(OSM_HEDGE_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending).map((p) => p.name)).toEqual(["Mirror Dhaba"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mainSignal?.aborted).toBe(true);
  });

  it("keeps the main server's answer when it comes in first", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok("Main Dhaba"));
    vi.stubGlobal("fetch", fetchMock);
    expect((await fetchOsmFood(at)).map((p) => p.name)).toEqual(["Main Dhaba"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails once every server has failed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 504 }));
    await expect(fetchOsmFood(at)).rejects.toThrow("Overpass 504");
  });

  it("stops when the caller cancels", async () => {
    vi.stubGlobal("fetch", vi.fn(hang));
    const ctrl = new AbortController();
    const pending = fetchOsmFood(at, ctrl.signal);
    ctrl.abort();
    await expect(pending).rejects.toThrow();
  });
});
