import { describe, expect, it } from "vitest";
import { buildTooOld, featureForPath, OPEN_CONFIG, OPEN_ON_OLD_BUILD, parseAppConfig, parseBuild } from "@/lib/appConfig";

describe("parseAppConfig", () => {
  it("fails open on nothing or junk", () => {
    expect(parseAppConfig(null)).toEqual(OPEN_CONFIG);
    expect(parseAppConfig("x")).toEqual(OPEN_CONFIG);
    expect(parseAppConfig({ min_android_build: "5", flags: [] })).toEqual(OPEN_CONFIG);
    expect(parseAppConfig({ min_android_build: -2, flags: null })).toEqual(OPEN_CONFIG);
  });
  it("pauses only known features set to false", () => {
    const c = parseAppConfig({ min_android_build: 3, update_note: "  Group rides changed ", flags: { cafes: false, community: true, sos: false, stays: "no" } });
    expect(c).toEqual({ minAndroidBuild: 3, updateNote: "Group rides changed", paused: ["cafes"] });
  });
});

describe("buildTooOld", () => {
  it("blocks only a known build under a real minimum", () => {
    expect(buildTooOld(1, 2)).toBe(true);
    expect(buildTooOld(2, 2)).toBe(false);
    expect(buildTooOld(1, 0)).toBe(false);
    expect(buildTooOld(null, 9)).toBe(false);
  });
  it("reads Capacitor's build string", () => {
    expect(parseBuild("7")).toBe(7);
    expect(parseBuild(3)).toBe(3);
    expect(parseBuild("")).toBeNull();
    expect(parseBuild("1.0.0")).toBeNull();
    expect(parseBuild(undefined)).toBeNull();
  });
});

describe("paths", () => {
  it("never covers Ride Mode, SOS, road help or a family's watch page", () => {
    for (const p of ["/road", "/road/ride", "/road/sos", "/road/help/add", "/watch/abc"]) expect(OPEN_ON_OLD_BUILD(p)).toBe(true);
    for (const p of ["/", "/roadtrip", "/community"]) expect(OPEN_ON_OLD_BUILD(p)).toBe(false);
  });
  it("maps pages to their feature", () => {
    expect(featureForPath("/community")).toBe("community");
    expect(featureForPath("/community/post/1")).toBe("community");
    expect(featureForPath("/messages")).toBe("messages");
    expect(featureForPath("/convoys/9")).toBe("convoys");
    expect(featureForPath("/stays/x")).toBe("stays");
    expect(featureForPath("/host")).toBe("stays");
    expect(featureForPath("/cafes")).toBe("cafes");
    expect(featureForPath("/stories/write")).toBe("stories");
    expect(featureForPath("/ride/join/AB12")).toBe("live_sharing");
    for (const p of ["/", "/road", "/road/ride", "/plan", "/explore", "/me", "/watch/t"]) expect(featureForPath(p)).toBeNull();
  });
});
