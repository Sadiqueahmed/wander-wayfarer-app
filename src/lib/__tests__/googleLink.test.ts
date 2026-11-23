import { describe, expect, it } from "vitest";
import { googleMapsLink, googleMapsNearbyLink, googleMapsSearchLink } from "@/lib/maps/googleLink";

describe("googleMapsLink", () => {
  it("links to the exact coordinates", () => {
    expect(googleMapsLink(25.1867, 92.0206)).toBe("https://www.google.com/maps/search/?api=1&query=25.186700,92.020600");
  });
  it("rejects impossible coordinates", () => {
    expect(googleMapsLink(Number.NaN, 92)).toBeNull();
    expect(googleMapsLink(95, 92)).toBeNull();
    expect(googleMapsLink(25, 200)).toBeNull();
  });
});

describe("googleMapsSearchLink", () => {
  it("encodes the name and place", () => {
    expect(googleMapsSearchLink("Lama's homestay, Shergaon")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Lama's%20homestay%2C%20Shergaon",
    );
  });
  it("is null for an empty query", () => expect(googleMapsSearchLink("  ")).toBeNull());
});

describe("googleMapsNearbyLink (R2.2)", () => {
  it("centres the search on the rider's fix", () => {
    expect(googleMapsNearbyLink("petrol pump", { lat: 27.5860123, lng: 91.859 })).toBe(
      "https://www.google.com/maps/search/petrol+pump/@27.58601,91.85900,14z",
    );
  });

  it("falls back to 'near me' with no fix or a bad one", () => {
    expect(googleMapsNearbyLink("dhaba")).toBe("https://www.google.com/maps/search/?api=1&query=dhaba+near+me");
    expect(googleMapsNearbyLink("dhaba", { lat: NaN, lng: 91 })).toBe("https://www.google.com/maps/search/?api=1&query=dhaba+near+me");
  });
});
