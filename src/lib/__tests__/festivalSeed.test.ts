import { describe, expect, it } from "vitest";
import { SEED_EVENTS } from "@/data/northeastEvents";
import { FESTIVAL_PHOTOS } from "@/data/festivalPhotos";
import { festivalCrafts, festivalGallery, festivalPhoto } from "@/lib/events/calendar";
import { NE_STATES } from "@/lib/places";

describe("bundled festival calendar", () => {
  it("has at least one festival in every Northeast state", () => {
    for (const s of NE_STATES) expect(SEED_EVENTS.some((e) => e.state === s.value), s.value).toBe(true);
  });

  it("shows every bundled photo, each with a credit, and a row photo for every festival", () => {
    for (const e of SEED_EVENTS) {
      const photos = FESTIVAL_PHOTOS[e.slug];
      expect(photos, e.slug).toBeDefined();
      const raw = [...(photos.gallery as unknown[]), ...(photos.crafts as unknown[])];
      // festivalImages drops anything without a readable credit, so equal counts mean all are credited.
      expect(festivalGallery(e).length + festivalCrafts(e).length, e.slug).toBe(raw.length);
      expect(festivalPhoto(e)?.src, e.slug).toBe(festivalGallery(e)[0].src);
    }
  });

  it("keeps slugs unique and dates in order", () => {
    expect(new Set(SEED_EVENTS.map((e) => e.slug)).size).toBe(SEED_EVENTS.length);
    for (const e of SEED_EVENTS) expect(e.end_date >= e.start_date, e.slug).toBe(true);
  });
});
