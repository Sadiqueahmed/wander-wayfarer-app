import { beforeEach, describe, expect, it, vi } from "vitest";

const getPosition = vi.fn();
const reverseGeocode = vi.fn();
vi.mock("@/lib/native/geo", () => ({ getPosition: (...a: unknown[]) => getPosition(...a) }));
vi.mock("@/lib/mapbox/geocoding", () => ({ reverseGeocode: (...a: unknown[]) => reverseGeocode(...a) }));

import { locate, locateErrorMessage, locateOrWhy, shortAddress } from "@/lib/planner/locate";

beforeEach(() => {
  getPosition.mockReset();
  reverseGeocode.mockReset();
});

describe("locateOrWhy", () => {
  it("names where the rider is", async () => {
    getPosition.mockResolvedValue({ lat: 26.14, lng: 91.73, accuracy: 20, t: 0 });
    reverseGeocode.mockResolvedValue({ address: "Paltan Bazaar, Guwahati, Assam 781008, India" });
    expect(await locateOrWhy()).toEqual({
      ok: true,
      here: { name: "Paltan Bazaar, Guwahati", lat: 26.14, lng: 91.73, address: "Paltan Bazaar, Guwahati, Assam 781008, India" },
    });
  });

  it("still works when the place can't be named", async () => {
    getPosition.mockResolvedValue({ lat: 26.14, lng: 91.73, accuracy: 20, t: 0 });
    reverseGeocode.mockRejectedValue(new Error("offline"));
    const r = await locateOrWhy();
    expect(r).toMatchObject({ ok: true, here: { name: "My location", address: "26.1400, 91.7300" } });
  });

  it("says why when it can't locate", async () => {
    getPosition.mockRejectedValue("denied");
    expect(await locateOrWhy()).toEqual({ ok: false, reason: "denied" });
    getPosition.mockRejectedValue(new Error("weird"));
    expect(await locateOrWhy()).toEqual({ ok: false, reason: "unavailable" });
  });
});

describe("locate (planner links)", () => {
  it("returns null on failure", async () => {
    getPosition.mockRejectedValue("timeout");
    expect(await locate()).toBeNull();
  });
});

describe("messages", () => {
  it("tells the rider what to do for each reason", () => {
    expect(locateErrorMessage("denied")).toMatch(/blocked.*settings/);
    expect(locateErrorMessage("off")).toMatch(/location is off/);
    expect(locateErrorMessage("timeout")).toMatch(/No GPS fix/);
    expect(locateErrorMessage("unsupported")).toMatch(/type where/i);
  });
  it("shortens addresses", () => {
    expect(shortAddress("A, B, C")).toBe("A, B");
  });
  it("never names a place by its pin code", () => {
    expect(shortAddress("781008, Guwahati, Assam, India")).toBe("Guwahati, Assam");
    expect(shortAddress("Laitumkhrah 793003, Shillong, Meghalaya")).toBe("Laitumkhrah, Shillong");
  });
});
