import { describe, expect, it } from "vitest";
import { APP_TABS, appTitle, isAppTabRoot } from "@/config/navigation";
import { decideBack, parentOf, type BackState } from "@/lib/native/backButton";

describe("app tabs", () => {
  it("are Home, Explore, Ride, Community, Me, with Ride on /road", () => {
    expect(APP_TABS.map((t) => t.label)).toEqual(["Home", "Explore", "Ride", "Community", "Me"]);
    expect(APP_TABS.find((t) => t.label === "Ride")?.href).toBe("/road");
    expect(isAppTabRoot("/road")).toBe(true);
    expect(isAppTabRoot("/road/help/add")).toBe(false);
  });
});

describe("appTitle", () => {
  it("uses fixed titles for known screens", () => {
    expect(appTitle("/road", "On the road — SOS, road conditions")).toBe("Ride");
    expect(appTitle("/plan/", "")).toBe("Plan a trip");
    expect(appTitle("/", "Ridgeloom — Northeast India by road")).toBe("Ridgeloom");
  });

  it("takes the first part of the page title for other screens", () => {
    expect(appTitle("/explore/dzukou-valley", "Dzukou Valley — Ridgeloom")).toBe("Dzukou Valley");
    expect(appTitle("/stays/abc", "Bamboo Hut Homestay | Ridgeloom")).toBe("Bamboo Hut Homestay");
  });

  it("falls back to the tab name when the title is long or missing", () => {
    expect(appTitle("/explore/x", "A very long place title that will never fit the app bar — Ridgeloom")).toBe("Explore");
    expect(appTitle("/community/c/riders", "")).toBe("Community");
    expect(appTitle("/t/abc", "Ridgeloom")).toBe("Ridgeloom");
  });
});

describe("Android back button", () => {
  const base: BackState = { pathname: "/explore/x", overlayOpen: false, historyIndex: 2, lastHomePressAt: null, now: 10_000 };

  it("closes an open sheet or dialog first", () => {
    expect(decideBack({ ...base, overlayOpen: true })).toEqual({ type: "close-overlay" });
  });

  it("goes back inside the app when there's history", () => {
    expect(decideBack(base)).toEqual({ type: "history-back" });
  });

  it("goes up to the screen's tab when opened from a link", () => {
    expect(decideBack({ ...base, historyIndex: 0 })).toEqual({ type: "navigate", to: "/explore" });
    expect(parentOf("/privacy")).toBe("/");
  });

  it("sends other tabs to Home", () => {
    expect(decideBack({ ...base, pathname: "/road" })).toEqual({ type: "navigate", to: "/" });
  });

  it("on Home, warns once and exits on a second press within 2 seconds", () => {
    const home = { ...base, pathname: "/" };
    expect(decideBack(home)).toEqual({ type: "warn-exit" });
    expect(decideBack({ ...home, lastHomePressAt: 9_000 })).toEqual({ type: "exit" });
    expect(decideBack({ ...home, lastHomePressAt: 7_000 })).toEqual({ type: "warn-exit" });
  });

  it("on the launch screen, exits the same way instead of going back into the app", () => {
    const welcome = { ...base, pathname: "/welcome" };
    expect(decideBack(welcome)).toEqual({ type: "warn-exit" });
    expect(decideBack({ ...welcome, lastHomePressAt: 9_000 })).toEqual({ type: "exit" });
  });
});
