import { describe, expect, it } from "vitest";
import { TAWANG_ROAD, groupByRoad, inStop, riderChecked, shortName } from "../roads";
import type { Stay } from "@/types/stay";

const stay = (id: string, village: string, extra: Partial<Stay> = {}) =>
  ({ id, name: `Stay ${id}`, village, has_bike_parking: null, has_hot_water: null, network_reliability: "unknown", ...extra }) as Stay;

describe("roads", () => {
  it("matches a stop by any part of the village", () => {
    const zemithang = TAWANG_ROAD.stops[3];
    expect(inStop(stay("a", "Muchut, Zemithang"), zemithang)).toBe(true);
    expect(inStop(stay("b", "tawang "), TAWANG_ROAD.stops[2])).toBe(true);
    expect(inStop(stay("c", "Ziro"), zemithang)).toBe(false);
  });

  it("splits each stop into rider-checked and district list, and keeps the rest off the road", () => {
    const { groups, off } = groupByRoad([
      stay("1", "Shergaon", { has_bike_parking: true }),
      stay("2", "Morshing"),
      stay("3", "Dirang", { network_reliability: "good" }),
      stay("4", "Ziro", { has_hot_water: true }),
    ]);
    expect(groups[0].checked.map((s) => s.id)).toEqual(["1"]);
    expect(groups[0].listed.map((s) => s.id)).toEqual(["2"]);
    expect(groups[1].checked.map((s) => s.id)).toEqual(["3"]);
    expect(groups[2].checked.length + groups[2].listed.length).toBe(0);
    expect(off.map((s) => s.id)).toEqual(["4"]);
  });

  it("only counts reported facts as rider-checked", () => {
    expect(riderChecked(stay("x", "Tawang"))).toBe(false);
    expect(riderChecked(stay("x", "Tawang", { has_hot_water: false }))).toBe(true);
  });

  it("drops a host's tagline from the name", () => {
    expect(shortName("Zewa Cottage - Riverside homestay, camp")).toBe("Zewa Cottage");
    expect(shortName("Namfang – Sangti Riverside Homestay")).toBe("Namfang – Sangti Riverside Homestay");
  });
});
