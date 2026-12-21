import { describe, expect, it } from "vitest";
import { estimateTolls, tollClassOf, tollSummary, TOLL_REVISION_FACTOR, type TollFeeFile } from "./tolls";
import { tollPointsOf } from "@/lib/mapbox/directions";
import realFees from "@/data/tollFees.json";
import { buildFees } from "../../../scripts/tolls/build-fees.mjs";

const fees: TollFeeFile = {
  source: "test",
  feesYear: 2020,
  plazas: [
    ["Jorabat", 26.1, 91.8, 100, 160, 330],
    ["Byrnihat", 26.0, 91.85, 50, 80, 170],
    ["Far away", 20, 80, 1000, 1000, 1000],
  ],
};

describe("tollClassOf", () => {
  it("bikes are free, buses pay bus, cars SUVs 4x4s and unset pay car", () => {
    expect(tollClassOf("bike")).toBe("free");
    expect(tollClassOf("bus")).toBe("bus");
    expect(tollClassOf("suv")).toBe("car");
    expect(tollClassOf("4x4")).toBe("car");
    expect(tollClassOf("")).toBe("car");
  });
});

describe("estimateTolls", () => {
  const onRoute = [
    { lat: 26.1001, lng: 91.8001 }, // Jorabat, ~15 m off
    { lat: 26.0, lng: 91.85, name: "Byrnihat Toll Plaza" },
    { lat: 25.5, lng: 91.9 }, // no known plaza near
  ];

  it("charges a bike nothing but still lists the plazas", () => {
    const e = estimateTolls(onRoute, "bike", fees);
    expect(e).toMatchObject({ cls: "free", count: 3, total: 0 });
    expect(tollSummary(e)).toBe("No toll on a bike · 3 plazas on this route");
  });

  it("uses a known plaza's own fee, raised and rounded to ₹5, and a typical fee otherwise", () => {
    const e = estimateTolls(onRoute, "car", fees);
    const jorabat = Math.round((100 * TOLL_REVISION_FACTOR) / 5) * 5;
    const byrnihat = Math.round((50 * TOLL_REVISION_FACTOR) / 5) * 5;
    const typical = Math.round((100 * TOLL_REVISION_FACTOR) / 5) * 5; // median of 50, 100, 1000
    expect(e.plazas).toEqual([
      { name: "Jorabat", fee: jorabat, known: true },
      { name: "Byrnihat Toll Plaza", fee: byrnihat, known: true },
      { name: "Toll plaza 3", fee: typical, known: false },
    ]);
    expect(e.total).toBe(jorabat + byrnihat + typical);
    expect(tollSummary(e)).toMatch(/^≈ ₹[\d,]+ · 3 plazas · FASTag$/);
  });

  it("doesn't match a plaza more than 300 m away", () => {
    const e = estimateTolls([{ lat: 26.105, lng: 91.8 }], "car", fees); // ~550 m from Jorabat
    expect(e.plazas[0].known).toBe(false);
  });

  it("buses pay the bus fee; no tolls is zero", () => {
    expect(estimateTolls([{ lat: 26.1, lng: 91.8 }], "bus", fees).total).toBe(Math.round((330 * TOLL_REVISION_FACTOR) / 5) * 5);
    expect(estimateTolls([], "car", fees)).toMatchObject({ count: 0, total: 0 });
    expect(estimateTolls(undefined, "car", fees)).toMatchObject({ count: 0, total: 0 });
  });

  it("prices real booths on Kolkata → Guwahati from the shipped fee file", () => {
    const booths = [
      [88.1863, 24.1506], [88.0197, 24.5632], [87.9668, 24.8225], [87.5907, 25.8048], [87.8431, 25.9335],
      [88.2753, 26.5691], [88.5227, 26.574], [88.9193, 26.5604], [89.7566, 26.4767], [89.9427, 26.4441],
      [90.2382, 26.5651], [90.7121, 26.4763], [91.7163, 26.309],
    ].map(([lng, lat]) => ({ lat, lng }));
    const e = estimateTolls(booths, "car", realFees as TollFeeFile);
    expect(e.count).toBe(13);
    expect(e.plazas.filter((p) => p.known).length).toBeGreaterThanOrEqual(9);
    expect(e.total).toBeGreaterThan(500);
    expect(e.total).toBeLessThan(2500);
  });
});

describe("tollPointsOf", () => {
  it("keeps toll booths in route order and merges ones within 300 m", () => {
    const route = {
      legs: [
        {
          steps: [
            {
              intersections: [
                { location: [91.8, 26.1] as [number, number], toll_collection: { type: "toll_booth", name: "Jorabat" } },
                { location: [91.8005, 26.1005] as [number, number], toll_collection: { type: "toll_booth" } },
                { location: [91.82, 26.05] as [number, number] },
              ],
            },
            { intersections: [{ location: [91.85, 26.0] as [number, number], toll_collection: { type: "toll_booth" } }] },
            {},
          ],
        },
      ],
    } as unknown as Parameters<typeof tollPointsOf>[0];
    expect(tollPointsOf(route)).toEqual([
      { lat: 26.1, lng: 91.8, name: "Jorabat" },
      { lat: 26.0, lng: 91.85 },
    ]);
  });
});

describe("build-fees", () => {
  it("swaps reversed coordinates, drops rows outside India, and turns the bus return fee into a single", () => {
    const csv = [
      "Tollname,Latitude,Longitude,Projecttype,Car Rate Single,Lcvrate Single,Busrate Multi",
      "Good,26.1,91.8,BOT,100,160,495",
      "Swapped,91.8,26.1,BOT,100,160,495",
      "Nowhere,1,1,BOT,100,160,495",
      "No fee,26.2,91.7,BOT,0,0,0",
    ].join("\n");
    const { rows, problems } = buildFees(csv);
    expect(rows).toEqual([
      ["Good", 26.1, 91.8, 100, 160, 330],
      ["Swapped", 26.1, 91.8, 100, 160, 330],
    ]);
    expect(problems).toHaveLength(2);
  });
});
