import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SOS_TYPE,
  SOS_TYPES,
  betterFix,
  distanceLabel,
  locateForSos,
  mapsLink,
  roughLocationNote,
  shouldMoveSos,
  sosSmsBody,
  sosSmsHref,
  sosTypeLabel,
} from "@/lib/sos";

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

describe("SOS location", () => {
  type OnFix = (f: { lat: number; lng: number; accuracy: number; t: number }) => void;
  type OnErr = (e: "denied" | "off" | "timeout" | "unavailable" | "unsupported") => void;
  /** A fake watchPosition that hands the test its callbacks. */
  const fakeWatch = () => {
    const h: { fix?: OnFix; err?: OnErr; stopped: boolean } = { stopped: false };
    const watch = ((onFix: OnFix, onErr: OnErr) => {
      h.fix = onFix;
      h.err = onErr;
      return () => {
        h.stopped = true;
      };
    }) as unknown as Parameters<typeof locateForSos>[0];
    return { h, watch };
  };
  const at = (accuracy: number, lat = 27.1, lng = 93.6) => ({ lat, lng, accuracy, t: 0 });

  afterEach(() => vi.useRealTimers());

  it("sends at once on a GPS fix, skipping a rough first reading", async () => {
    const { h, watch } = fakeWatch();
    const p = locateForSos(watch);
    h.fix!(at(18_000, 27.3, 93.9)); // cell tower, ~20 km off
    h.fix!(at(25));
    await expect(p).resolves.toEqual({ lat: 27.1, lng: 93.6, accuracy: 25 });
    expect(h.stopped).toBe(true);
  });

  it("sends the best fix after 10 s when GPS never settles", async () => {
    vi.useFakeTimers();
    const { h, watch } = fakeWatch();
    const p = locateForSos(watch);
    h.fix!(at(5_000));
    h.fix!(at(800));
    h.fix!(at(2_000));
    vi.advanceTimersByTime(10_000);
    await expect(p).resolves.toMatchObject({ accuracy: 800 });
  });

  it("fails fast when location is blocked, and times out with no fix", async () => {
    const a = fakeWatch();
    const blocked = locateForSos(a.watch);
    a.h.err!("denied");
    await expect(blocked).rejects.toBe("denied");

    vi.useFakeTimers();
    const b = fakeWatch();
    const none = locateForSos(b.watch);
    b.h.err!("timeout"); // a timeout alone keeps waiting
    vi.advanceTimersByTime(20_000);
    await expect(none).rejects.toBe("timeout");
  });

  it("picks the more accurate fix", () => {
    expect(betterFix(null, at(50)).accuracy).toBe(50);
    expect(betterFix(at(50), at(400)).accuracy).toBe(50);
    expect(betterFix(at(NaN), at(400)).accuracy).toBe(400);
  });

  it("moves a live SOS only on a clearly better fix or a real move", () => {
    expect(shouldMoveSos(at(5_000), at(40))).toBe(true);
    expect(shouldMoveSos(at(60), at(40))).toBe(false);
    expect(shouldMoveSos({ lat: 27.1, lng: 93.6, accuracy: Infinity }, at(40))).toBe(true);
    expect(shouldMoveSos(at(40), at(40, 27.105, 93.6))).toBe(true); // ~550 m on
    expect(shouldMoveSos(at(40), at(40, 27.1005, 93.6))).toBe(false); // ~55 m
  });

  it("tells responders when a location is rough", () => {
    expect(roughLocationNote(null)).toBeNull();
    expect(roughLocationNote(80)).toBeNull();
    expect(roughLocationNote(740)).toContain("700 m");
    expect(roughLocationNote(18_400)).toContain("18 km");
  });
});

describe("where you are, for the 112 operator (P11.8 B5c)", () => {
  it("gives coordinates to about a metre", async () => {
    const { coordsText } = await import("../sos");
    expect(coordsText(27.505123, 92.103987)).toBe("27.50512, 92.10399");
  });
  it("says how accurate the fix is, and when it's rough", async () => {
    const { accuracyText } = await import("../sos");
    expect(accuracyText(7.6)).toBe("accurate to 8 m");
    expect(accuracyText(0.2)).toBe("accurate to 1 m");
    expect(accuracyText(820)).toBe("rough, within about 800 m");
    expect(accuracyText(1240)).toBe("rough, within about 1.2 km");
    expect(accuracyText(null)).toBeNull();
    expect(accuracyText(Number.NaN)).toBeNull();
  });
});
