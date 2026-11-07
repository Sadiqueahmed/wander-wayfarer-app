import { describe, expect, it } from "vitest";
import {
  COMMUNITIES,
  communitiesForPlace,
  communitiesInState,
  communityBySlug,
  communityForEvent,
  communityPath,
} from "@/data/communities";
import { STATE_GUIDES } from "@/data/stateGuides";
import { SEED_EVENTS } from "@/data/northeastEvents";

const STATES = new Set(STATE_GUIDES.map((g) => g.state));

describe("COMMUNITIES", () => {
  it("has the five pilot pages with unique slugs", () => {
    expect(COMMUNITIES.map((c) => c.slug)).toEqual(["apatani", "khasi", "angami", "mizo", "lepcha"]);
  });

  it.each(COMMUNITIES)("$name page is complete and sourced", (c) => {
    expect(c.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    for (const s of c.states) expect(STATES.has(s)).toBe(true);
    expect(c.about.length).toBeGreaterThan(0);
    expect(c.festivals.length).toBeGreaterThan(0);
    expect(c.guestNotes.length).toBeGreaterThanOrEqual(2);
    expect(c.places.length).toBeGreaterThan(0);
    expect(c.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Content must be sourced, and phrases only with their own source.
    expect(c.sources.length).toBeGreaterThanOrEqual(2);
    const urls = [...c.sources, ...(c.phrases ? [c.phrases.source] : [])].map((s) => s.url);
    for (const url of urls) expect(url).toMatch(/^https:\/\//);
    if (c.phrases) expect(c.phrases.items.length).toBeGreaterThan(0);
  });

  it("looks pages up by slug, state, place and festival community", () => {
    const khasi = communityBySlug("khasi");
    expect(khasi?.name).toBe("Khasi");
    expect(communityPath(khasi!)).toBe("/cultures/khasi");
    expect(communityBySlug("nope")).toBeUndefined();
    expect(communitiesInState("Meghalaya")).toEqual([khasi]);
    expect(communitiesInState("Tripura")).toEqual([]);
    expect(communitiesForPlace("ziro-valley").map((c) => c.slug)).toEqual(["apatani"]);
    expect(communitiesForPlace(null)).toEqual([]);
    expect(communityForEvent("Apatani")?.slug).toBe("apatani");
    expect(communityForEvent("All Naga tribes")).toBeUndefined();
  });

  it("matches festival rows that exist in the calendar seed", () => {
    const seeded = new Set(SEED_EVENTS.map((e) => e.community).filter(Boolean));
    expect(seeded.has("Apatani")).toBe(true);
    expect(seeded.has("All Naga tribes")).toBe(true);
  });
});
