import { describe, expect, it } from "vitest";
import { DEFAULT_SOS_TYPE, SOS_TYPES, distanceLabel, mapsLink, sosSmsBody, sosSmsHref, sosTypeLabel } from "@/lib/sos";

describe("sos helpers", () => {
  it("defaults to a type that needs no choice", () => {
    expect(SOS_TYPES[0].value).toBe(DEFAULT_SOS_TYPE);
  });

  it("labels known and unknown types", () => {
    expect(sosTypeLabel("flat_tire")).toBe("Flat tyre");
    expect(sosTypeLabel("medical")).toBe("Medical");
    expect(sosTypeLabel("something-old")).toBe("Need help");
  });

  it("builds a maps link rounded to ~1 m", () => {
    expect(mapsLink(25.5787654321, 91.8932111)).toBe("https://maps.google.com/?q=25.57877,91.89321");
  });

  it("writes an SMS that works without data", () => {
    expect(sosSmsBody(25.5, 91.9)).toBe("SOS: I need help. My location: https://maps.google.com/?q=25.5,91.9");
    expect(sosSmsBody(25.5, 91.9, "accident")).toContain("I need help (accident)");
    const href = sosSmsHref(25.5, 91.9);
    expect(href.startsWith("sms:?&body=")).toBe(true);
    expect(decodeURIComponent(href.slice("sms:?&body=".length))).toBe(sosSmsBody(25.5, 91.9));
  });

  it("formats distances for riders", () => {
    const shillong = { lat: 25.5788, lng: 91.8933 };
    expect(distanceLabel(shillong, shillong)).toBe("10 m");
    expect(distanceLabel(shillong, { lat: 25.5818, lng: 91.8933 })).toBe("330 m");
    expect(distanceLabel(shillong, { lat: 25.6188, lng: 91.8933 })).toBe("4.4 km");
    expect(distanceLabel(shillong, { lat: 26.1445, lng: 91.7362 })).toBe("65 km");
  });
});
