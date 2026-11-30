import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchOsmFood, fetchOsmPlaces, OSM_ENDPOINTS, OSM_HEDGE_MS } from "@/lib/osm";

// R1.23: the osm-overpass edge function is asked first; the browser race is the fallback.
const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));
beforeEach(() => {
  invoke.mockReset();
  invoke.mockResolvedValue({ data: null, error: new Error("not deployed") });
});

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

describe("osm-overpass edge function", () => {
  it("uses the function's answer without asking the servers from the browser", async () => {
    invoke.mockResolvedValue({
      data: { elements: [{ type: "node", id: 7, lat: 27.589, lon: 91.8646, tags: { amenity: "fuel", name: "Proxy Fuel" } }] },
      error: null,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const places = await fetchOsmPlaces(at);
    expect(places.map((p) => p.name)).toEqual(["Proxy Fuel"]);
    expect(invoke).toHaveBeenCalledWith("osm-overpass", { body: { kind: "radar", lat: 27.6, lng: 91.85 } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for food with kind 'food'", async () => {
    invoke.mockResolvedValue({ data: { elements: [] }, error: null });
    vi.stubGlobal("fetch", vi.fn());
    await fetchOsmFood(at);
    expect(invoke.mock.calls[0][1]).toEqual({ body: { kind: "food", lat: 27.6, lng: 91.85 } });
  });

  it("falls back to the browser race when the function's answer is malformed", async () => {
    invoke.mockResolvedValue({ data: { error: "nope" }, error: null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok("Direct Dhaba")));
    expect((await fetchOsmFood(at)).map((p) => p.name)).toEqual(["Direct Dhaba"]);
  });

  it("doesn't fall back when the caller cancels during the function call", async () => {
    invoke.mockReturnValue(new Promise(() => {}));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const ctrl = new AbortController();
    const pending = fetchOsmFood(at, ctrl.signal);
    await Promise.resolve();
    ctrl.abort();
    await expect(pending).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
