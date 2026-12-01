import { describe, expect, it } from "vitest";
import { SEED_EVENTS } from "@/data/northeastEvents";
import { FESTIVAL_PHOTOS } from "@/data/festivalPhotos";
import { festivalCrafts, festivalGallery, festivalPhoto } from "@/lib/events/calendar";
import { NE_STATES } from "@/lib/places";
import { creditText, isIllustration } from "@/data/placePhotos";

/** Festivals live before their photos; remove a slug once its photos land. */
const PHOTOS_PENDING = new Set(["dong-sunrise-2026"]);

describe("bundled festival calendar", () => {
  it("keeps the photos-pending list short and real", () => {
    for (const slug of PHOTOS_PENDING) {
      expect(SEED_EVENTS.some((e) => e.slug === slug), slug).toBe(true);
      expect(FESTIVAL_PHOTOS[slug], `${slug} has photos now; drop it from PHOTOS_PENDING`).toBeUndefined();
    }
  });

  it("has at least one festival in every Northeast state", () => {
    for (const s of NE_STATES) expect(SEED_EVENTS.some((e) => e.state === s.value), s.value).toBe(true);
  });

  it("shows every bundled photo, each with a credit, and a row photo for every festival (not riders' meets)", () => {
    for (const e of SEED_EVENTS) {
      const photos = FESTIVAL_PHOTOS[e.slug];
      // A riders' meet may have no pictures yet; its page then falls back to contour lines.
      if (e.kind === "riders_meet" && !photos) continue;
      // Shipped text-first while its photos go through a review sheet.
      if (PHOTOS_PENDING.has(e.slug) && !photos) continue;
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

  it("labels NERM's AI illustrations as such, never as photos", () => {
    const nerm = SEED_EVENTS.find((e) => e.slug === "nerm-2026");
    const gallery = festivalGallery(nerm!);
    expect(gallery.length).toBeGreaterThan(0);
    for (const g of gallery) {
      expect(isIllustration(g.credit), g.src).toBe(true);
      expect(g.caption, g.src).toMatch(/^Illustration: /);
      expect(creditText(g.credit)).toBe("AI illustration, not a real photo");
    }
  });
});
