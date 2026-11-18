import { describe, expect, it } from "vitest";
import { festivalCrafts, festivalDays, festivalGallery, festivalIcs, festivalImages, festivalPath, festivalPhoto, groupByMonth, nextEditionOf, planAroundHref } from "@/lib/events/calendar";
import type { NortheastEvent } from "@/types/event";

const ev = (over: Partial<NortheastEvent>): NortheastEvent =>
  ({
    id: over.slug ?? "x",
    slug: "x",
    name: "Festival",
    start_date: "2026-12-01",
    end_date: "2026-12-01",
    date_status: "confirmed",
    state: "Nagaland",
    venue: "Kisama, near Kohima",
    plan_destination: "Kohima, Nagaland",
    summary: "Dances; songs, and food.",
    travel_notes: null,
    latitude: 25.6,
    longitude: 94.1,
    is_published: true,
    ...over,
  }) as NortheastEvent;

describe("links", () => {
  it("builds the festival page and planner links", () => {
    expect(festivalPath({ slug: "hornbill-festival-2026" })).toBe("/festivals/hornbill-festival-2026");
    expect(planAroundHref({ plan_destination: "Kohima, Nagaland" })).toBe("/plan?to=Kohima%2C+Nagaland");
    expect(
      planAroundHref({
        plan_destination: "Kohima, Nagaland",
        name: "Hornbill Festival",
        latitude: 25.611,
        longitude: 94.112,
        start_date: "2026-12-01",
        end_date: "2026-12-10",
      }),
    ).toBe("/plan?to=Kohima%2C+Nagaland&toLat=25.61100&toLng=94.11200&start=2026-12-01&end=2026-12-10&title=Hornbill+Festival+trip");
  });
});

describe("groupByMonth", () => {
  it("groups by start month in date order", () => {
    const months = groupByMonth([
      ev({ slug: "c", start_date: "2027-02-26", end_date: "2027-02-26" }),
      ev({ slug: "a", start_date: "2026-11-30", end_date: "2026-12-02" }),
      ev({ slug: "b", start_date: "2026-11-20", end_date: "2026-11-21" }),
    ]);
    expect(months.map((m) => m.label)).toEqual(["November 2026", "February 2027"]);
    expect(months[0].events.map((e) => e.slug)).toEqual(["b", "a"]);
  });
});

describe("festivalDays / nextEditionOf", () => {
  it("counts both ends", () => {
    expect(festivalDays(ev({ start_date: "2026-12-01", end_date: "2026-12-10" }))).toBe(10);
    expect(festivalDays(ev({}))).toBe(1);
  });
  it("finds a later edition with the same name", () => {
    const old = ev({ slug: "h-2025", name: "Hornbill", start_date: "2025-12-01", end_date: "2025-12-10" });
    const next = ev({ slug: "h-2026", name: "Hornbill", start_date: "2026-12-01", end_date: "2026-12-10" });
    const other = ev({ slug: "s-2026", name: "Sangai" });
    expect(nextEditionOf(old, [other, next])?.slug).toBe("h-2026");
    expect(nextEditionOf(next, [other, next])).toBeNull();
  });
});

describe("festivalIcs", () => {
  const now = new Date("2026-11-08T10:00:00Z");
  it("writes an all-day event that ends the day after the last day", () => {
    const ics = festivalIcs(ev({ slug: "h", start_date: "2026-12-01", end_date: "2026-12-10" }), "https://x.test/festivals/h", now);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261201");
    expect(ics).toContain("DTEND;VALUE=DATE:20261211");
    expect(ics).toContain("DTSTAMP:20261108T100000Z");
    expect(ics).toContain("UID:h@tripweave");
    expect(ics).toContain("LOCATION:Kisama\\, near Kohima\\, Nagaland");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
  it("rolls the end over a month boundary", () => {
    expect(festivalIcs(ev({ end_date: "2026-11-30" }), "u", now)).toContain("DTEND;VALUE=DATE:20261201");
  });
  it("flags dates that aren't confirmed", () => {
    const ics = festivalIcs(ev({ date_status: "expected", name: "Sangai" }), "u", now);
    expect(ics).toContain("SUMMARY:Sangai (usual dates)");
    expect(ics).toContain("haven't been announced");
  });
  it("escapes text and folds long lines", () => {
    const ics = festivalIcs(ev({ summary: "a".repeat(200) }), "u", now);
    for (const line of ics.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
    // Multi-byte text folds by octets, not characters.
    const utf = festivalIcs(ev({ summary: "Dzükou – ".repeat(30) }), "u", now);
    for (const line of utf.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(festivalIcs(ev({}), "u", now)).toContain("Dances\\; songs\\, and food.");
  });
});

describe("festivalPhoto", () => {
  const credit = { author: "A. Rider", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" };

  it("returns the photo with its credit", () => {
    expect(festivalPhoto(ev({ name: "Hornbill Festival", image_url: "https://x/h.webp", image_credit: credit }))).toEqual({
      src: "https://x/h.webp",
      alt: "Hornbill Festival",
      credit,
    });
  });

  it("hides a photo without a readable credit", () => {
    expect(festivalPhoto(ev({ image_url: "https://x/h.webp", image_credit: null }))).toBeNull();
    expect(festivalPhoto(ev({ image_url: "https://x/h.webp", image_credit: { author: "A" } }))).toBeNull();
  });

  it("is null without a photo", () => {
    expect(festivalPhoto(ev({ image_url: null, image_credit: credit }))).toBeNull();
    expect(festivalPhoto(ev({ image_url: "  ", image_credit: credit }))).toBeNull();
  });
});

describe("festival gallery and crafts", () => {
  const credit = { author: "A. Rider", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" };

  it("reads gallery entries with their caption and credit", () => {
    const g = festivalGallery(ev({ name: "Hornbill Festival", gallery: [{ src: "/a.webp", caption: "Warriors mid-leap", credit }] }));
    expect(g).toEqual([{ src: "/a.webp", alt: "Warriors mid-leap", caption: "Warriors mid-leap", credit }]);
  });

  it("drops entries without a source or a credit, and ignores non-arrays", () => {
    expect(festivalImages([{ src: "/a.webp" }, { caption: "x", credit }, null, { src: " ", credit }], "F")).toEqual([]);
    expect(festivalImages({ src: "/a.webp", credit }, "F")).toEqual([]);
  });

  it("falls back to the single festival photo, then to nothing", () => {
    expect(festivalGallery(ev({ name: "F", gallery: [], image_url: "/h.webp", image_credit: credit }))).toEqual([{ src: "/h.webp", alt: "F", caption: "", credit }]);
    expect(festivalGallery(ev({ gallery: [], image_url: null, image_credit: null }))).toEqual([]);
  });

  it("reads crafts the same way, using the festival name when there's no caption", () => {
    expect(festivalCrafts(ev({ name: "Bihu", crafts: [{ src: "/c.webp", credit }] }))).toEqual([{ src: "/c.webp", alt: "Bihu", caption: "", credit }]);
  });
});
