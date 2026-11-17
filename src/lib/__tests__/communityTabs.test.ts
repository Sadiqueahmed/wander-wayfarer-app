import { describe, expect, it } from "vitest";
import {
  clubMeta,
  communityTabSearch,
  COMMUNITY_TABS,
  isLegacyMatchTab,
  legacyCommunityRedirect,
  memberLabel,
  readCommunityTab,
} from "@/lib/community/tabs";

describe("community tabs", () => {
  it("has three tabs in order", () => {
    expect(COMMUNITY_TABS.map((t) => t.label)).toEqual(["Feed", "Rides", "Clubs"]);
  });

  it("reads ?tab= and falls back to the feed", () => {
    expect(readCommunityTab("clubs")).toBe("clubs");
    expect(readCommunityTab(" Rides ")).toBe("rides");
    expect(readCommunityTab("stories")).toBe("feed");
    expect(readCommunityTab(null)).toBe("feed");
    expect(readCommunityTab("")).toBe("feed");
    expect(readCommunityTab("hearth")).toBe("feed");
    expect(readCommunityTab("toString")).toBe("feed");
  });

  it("sends old tab links to their new homes", () => {
    expect(readCommunityTab("match")).toBe("rides");
    expect(isLegacyMatchTab(" Match ")).toBe(true);
    expect(isLegacyMatchTab("rides")).toBe(false);
    expect(legacyCommunityRedirect("stories")).toBe("/stories");
    expect(legacyCommunityRedirect("match")).toBeNull();
    expect(legacyCommunityRedirect(null)).toBeNull();
  });

  it("keeps other params and drops ?tab for the feed", () => {
    const cur = new URLSearchParams("tab=clubs&x=1");
    expect(communityTabSearch("rides", cur).toString()).toBe("tab=rides&x=1");
    expect(communityTabSearch("feed", cur).toString()).toBe("x=1");
    expect(cur.toString()).toBe("tab=clubs&x=1");
  });
});

describe("club labels", () => {
  it("counts members", () => {
    expect(memberLabel(1)).toBe("1 member");
    expect(memberLabel(0)).toBe("0 members");
    expect(memberLabel(12)).toBe("12 members");
    expect(memberLabel(-3)).toBe("0 members");
  });

  it("builds the meta line, skipping blanks", () => {
    expect(clubMeta({ category: "biking", community_type: "biker_club", city: "Guwahati" })).toBe("Biker club · Guwahati");
    expect(clubMeta({ category: "trekking", community_type: null, city: null })).toBe("Trekking");
    expect(clubMeta({ category: "", community_type: null, city: " Shillong " })).toBe("Shillong");
  });
});
