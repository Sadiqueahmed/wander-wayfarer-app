import { describe, expect, it } from "vitest";
import { TAWANG_HELICOPTER, isTawangPlace, telHref, tripReachesTawang } from "@/data/airServices";

describe("Tawang helicopter data (P3.7)", () => {
  it("has a source and a checked date", () => {
    expect(TAWANG_HELICOPTER.source.url).toMatch(/^https:\/\/tawang\.nic\.in\//);
    expect(TAWANG_HELICOPTER.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(TAWANG_HELICOPTER.sourceUpdated).toBe("27.08.2026");
  });

  it("lists only the official desk numbers", () => {
    const phones = TAWANG_HELICOPTER.desks.flatMap((d) => (d.phone ? [d.phone] : []));
    expect(phones).toEqual(["+91 9085738939", "+91 9402217755"]);
  });

  it("states no fares (the official page has none)", () => {
    expect(JSON.stringify(TAWANG_HELICOPTER)).not.toMatch(/₹|rs\.?\s?\d|inr/i);
  });

  it("builds tel links", () => {
    expect(telHref("+91 9085738939")).toBe("tel:+919085738939");
  });
});

describe("isTawangPlace", () => {
  it("matches places in Tawang district", () => {
    expect(isTawangPlace({ name: "Tawang Monastery", location: "Tawang, Arunachal Pradesh" })).toBe(true);
    expect(isTawangPlace({ name: "Zemithang", location: "Tawang, Arunachal Pradesh" })).toBe(true);
  });
  it("ignores other places", () => {
    expect(isTawangPlace({ name: "Dirang", location: "West Kameng, Arunachal Pradesh" })).toBe(false);
    expect(isTawangPlace({ name: null, location: null })).toBe(false);
  });
});

describe("tripReachesTawang", () => {
  const guwahati = { lat: 26.1445, lng: 91.7362 };
  it("is true when a stop is Tawang or close to it", () => {
    expect(tripReachesTawang([guwahati, { lat: 27.5856, lng: 91.8622 }])).toBe(true);
    expect(tripReachesTawang([guwahati, { lat: 27.7107, lng: 91.7301 }])).toBe(true); // Zemithang
  });
  it("is false for Sela Pass, Dirang and trips elsewhere", () => {
    expect(tripReachesTawang([guwahati, { lat: 27.5045, lng: 92.1052 }])).toBe(false); // Sela Pass
    expect(tripReachesTawang([guwahati, { lat: 27.3584, lng: 92.2409 }])).toBe(false); // Dirang
    expect(tripReachesTawang([guwahati, { lat: 25.5788, lng: 91.8933 }])).toBe(false); // Shillong
  });
  it("skips stops without coordinates", () => {
    expect(tripReachesTawang([{}, { lat: NaN, lng: NaN }])).toBe(false);
  });
});
