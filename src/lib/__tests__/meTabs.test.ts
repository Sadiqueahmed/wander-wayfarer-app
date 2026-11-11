import { describe, expect, it } from "vitest";
import { meTabParam, resolveMeTab } from "../meTabs";

describe("resolveMeTab", () => {
  it("defaults to trips", () => {
    expect(resolveMeTab(null)).toEqual({ section: "trips", pane: "profile" });
    expect(resolveMeTab("nonsense")).toEqual({ section: "trips", pane: "profile" });
  });

  it("accepts the five sections", () => {
    for (const s of ["trips", "documents", "garage", "saved", "settings"]) {
      expect(resolveMeTab(s).section).toBe(s);
    }
  });

  it("keeps old links working", () => {
    expect(resolveMeTab("expeditions").section).toBe("trips");
    expect(resolveMeTab("rides").section).toBe("trips");
    expect(resolveMeTab("permits").section).toBe("documents");
    expect(resolveMeTab("glovebox").section).toBe("documents");
    expect(resolveMeTab("documents").section).toBe("documents");
    expect(resolveMeTab("friends")).toEqual({ section: "settings", pane: "friends" });
    expect(resolveMeTab("interests")).toEqual({ section: "settings", pane: "interests" });
    expect(resolveMeTab("match")).toEqual({ section: "settings", pane: "interests" });
    expect(resolveMeTab("blocked")).toEqual({ section: "settings", pane: "blocked" });
    expect(resolveMeTab("profile")).toEqual({ section: "settings", pane: "profile" });
  });
});

describe("meTabParam", () => {
  it("round-trips", () => {
    expect(meTabParam({ section: "saved", pane: "profile" })).toBe("saved");
    expect(meTabParam({ section: "settings", pane: "profile" })).toBe("settings");
    expect(meTabParam({ section: "settings", pane: "friends" })).toBe("friends");
    expect(resolveMeTab(meTabParam({ section: "settings", pane: "blocked" }))).toEqual({ section: "settings", pane: "blocked" });
  });
});
