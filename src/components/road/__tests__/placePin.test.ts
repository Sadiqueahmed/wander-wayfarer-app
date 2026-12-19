import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pinTipHeight, placePinEl } from "../placePin";
import type { RidePlace } from "@/lib/rideStops";

// Just enough of the DOM for placePinEl (the unit suite runs in node).
interface FakeEl {
  tag: string;
  style: { cssText: string };
  children: FakeEl[];
  textContent: string;
  innerHTML: string;
  type?: string;
  setAttribute: (k: string, v: string) => void;
  appendChild: (c: FakeEl) => FakeEl;
  addEventListener: () => void;
}
const fakeDocument = {
  createElement: (tag: string): FakeEl => {
    const el: FakeEl = {
      tag,
      style: { cssText: "" },
      children: [],
      textContent: "",
      innerHTML: "",
      setAttribute: () => {},
      appendChild: (c) => (el.children.push(c), c),
      addEventListener: () => {},
    };
    return el;
  },
};

/** "a:1;b:2" → { a: "1", b: "2" } */
const css = (text: string) =>
  Object.fromEntries(
    text
      .split(";")
      .map((d) => d.split(":").map((s) => s.trim()))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, v.join(":")]),
  );

const pump: RidePlace = { id: "osm:node/1", kind: "fuel", name: "Indian Oil", detail: null, lat: 26.1, lng: 91.8, km: 1.8 };

describe("placePinEl", () => {
  beforeEach(() => vi.stubGlobal("document", fakeDocument));
  afterEach(() => vi.unstubAllGlobals());

  it.each([false, true])("leaves position to the map engine (selected %s)", (selected) => {
    // An inline position beats the engine's .maplibregl-marker { position:absolute } and the pins float (R1.49).
    for (const lastFuel of [false, true]) {
      const el = placePinEl(pump, { number: 1, selected, lastFuel }) as unknown as FakeEl;
      expect(css(el.style.cssText)).not.toHaveProperty("position");
    }
  });

  it.each([false, true])("is exactly as tall as the tip, so anchor bottom is the place (selected %s)", (selected) => {
    const el = placePinEl(pump, { number: 3, selected }) as unknown as FakeEl;
    const size = selected ? 44 : 36;
    expect(css(el.style.cssText).height).toBe(`${pinTipHeight(selected)}px`);
    // A turned square's tip: its centre plus half its diagonal, border included.
    expect(pinTipHeight(selected)).toBe(Math.round(size / 2 + (size * Math.SQRT2) / 2));
    expect(css(el.children[0].style.cssText)["box-sizing"]).toBe("border-box");
  });
});
