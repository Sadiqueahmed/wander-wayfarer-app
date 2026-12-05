import { describe, expect, it } from "vitest";
import type { Waypoint } from "@/types";
import { movePlace, reverseRoute } from "./movePlace";

const wp = (id: string, type: Waypoint["type"], name: string, lat: number, lng = lat): Waypoint => ({
  id,
  type,
  name,
  address: name,
  lat,
  lng,
});

const route = () => [
  wp("start", "start", "Guwahati", 26),
  wp("s1", "waypoint", "Bomdila", 27),
  wp("s2", "waypoint", "Dirang", 28),
  wp("end", "end", "Tawang", 29),
];

const shape = (w: Waypoint[]) => w.map((x) => `${x.id}:${x.type}:${x.name}`);

describe("movePlace", () => {
  it("a stop dragged to the top becomes the start; slots keep id and type", () => {
    expect(shape(movePlace(route(), 1, 0))).toEqual([
      "start:start:Bomdila",
      "s1:waypoint:Guwahati",
      "s2:waypoint:Dirang",
      "end:end:Tawang",
    ]);
  });

  it("the end dragged into the middle becomes a stop, with its coords", () => {
    const out = movePlace(route(), 3, 1);
    expect(shape(out)).toEqual(["start:start:Guwahati", "s1:waypoint:Tawang", "s2:waypoint:Bomdila", "end:end:Dirang"]);
    expect(out[1]).toMatchObject({ lat: 29, lng: 29, address: "Tawang" });
  });

  it("swaps start and end with no stops, and empty boxes move too", () => {
    const two = [wp("start", "start", "Guwahati", 26), wp("end", "end", "", 0)];
    expect(shape(movePlace(two, 0, 1))).toEqual(["start:start:", "end:end:Guwahati"]);
  });

  it("leaves the list alone for a no-op or out-of-range move", () => {
    const r = route();
    expect(movePlace(r, 2, 2)).toBe(r);
    expect(movePlace(r, 0, 9)).toBe(r);
  });

  it("drops a stale place id rather than carrying the old slot's", () => {
    const r = route();
    r[0].placeId = "gu";
    const out = movePlace(r, 1, 0);
    expect(out[0].placeId).toBeUndefined();
    expect(out[1].placeId).toBe("gu");
  });
});

describe("reverseRoute", () => {
  it("rides it the other way", () => {
    expect(shape(reverseRoute(route()))).toEqual([
      "start:start:Tawang",
      "s1:waypoint:Dirang",
      "s2:waypoint:Bomdila",
      "end:end:Guwahati",
    ]);
  });
});
