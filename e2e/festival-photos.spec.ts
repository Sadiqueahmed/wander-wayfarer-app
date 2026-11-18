import { test, expect } from "./fixtures";

/** Festival photos with their credit, and "N convoys riding" on festival rows. */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const CREDIT = {
  author: "A. Photographer",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:Hornbill.jpg",
};

const festival = <T extends Record<string, unknown>>(over: T) => ({
  edition_year: 2026,
  date_status: "confirmed",
  source_url: "https://en.wikipedia.org/wiki/Hornbill_Festival",
  latitude: 25.611,
  longitude: 94.112,
  match_radius_km: 15,
  community: null,
  summary: "A festival.",
  travel_notes: null,
  ticket_url: null,
  image_url: null as string | null,
  image_credit: null as typeof CREDIT | null,
  is_published: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...over,
});

const HORNBILL = festival({
  id: "f0000000-0000-4000-8000-000000000001",
  slug: "hornbill-festival-2026",
  name: "Hornbill Festival",
  start_date: isoDate(day(14)),
  end_date: isoDate(day(23)),
  state: "Nagaland",
  venue: "Kisama Heritage Village, near Kohima",
  plan_destination: "Kohima, Nagaland",
  image_url: "/images/places/kohima.webp",
  image_credit: CREDIT,
});

// A photo with no credit must not show.
const SANGAI = festival({
  id: "f0000000-0000-4000-8000-000000000002",
  slug: "manipur-sangai-festival-2026",
  name: "Manipur Sangai Festival",
  start_date: isoDate(day(20)),
  end_date: isoDate(day(29)),
  state: "Manipur",
  venue: "Imphal",
  plan_destination: "Imphal, Manipur",
  image_url: "/images/places/kohima.webp",
});

const convoy = (id: string) => ({
  id,
  community_id: null,
  creator_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  title: "Guwahati to Kohima",
  description: null,
  event_date: day(12).toISOString(),
  end_date: null,
  location: "Guwahati",
  event_type: "convoy",
  festival_id: HORNBILL.id,
  max_attendees: null,
  cover_image_url: null,
  created_at: "2026-11-17T10:00:00Z",
  updated_at: "2026-11-17T10:00:00Z",
  creator: { full_name: "Other Rider", avatar_url: null },
  rsvps: [],
  club: null,
  festival: { id: HORNBILL.id, slug: HORNBILL.slug, name: HORNBILL.name, edition_year: 2026, start_date: HORNBILL.start_date, end_date: HORNBILL.end_date },
});

test.describe("Festival photos", () => {
  test.beforeEach(({ api }) => {
    api.rest("GET", "northeast_events", () => [HORNBILL, SANGAI]);
    api.rest("GET", "community_events", () => [convoy("c0000000-0000-4000-8000-000000000001"), convoy("c0000000-0000-4000-8000-000000000002")]);
  });

  test("the calendar shows a credited photo and convoys riding", async ({ page }) => {
    await page.goto("/festivals");
    const hornbill = page.getByRole("article").filter({ hasText: "Hornbill Festival" });
    await expect(hornbill.locator("img")).toHaveAttribute("src", HORNBILL.image_url!);
    await expect(hornbill.getByRole("link", { name: CREDIT.author })).toHaveAttribute("href", CREDIT.sourceUrl);
    await expect(hornbill.getByText("2 convoys riding")).toBeVisible();

    const sangai = page.getByRole("article").filter({ hasText: "Manipur Sangai Festival" });
    await expect(sangai).toBeVisible();
    await expect(sangai.locator("img")).toHaveCount(0);
    await expect(sangai.getByText(/convoys? riding/)).toHaveCount(0);
  });

  test("the festival page leads with the photo and its credit", async ({ page }) => {
    await page.goto(`/festivals/${HORNBILL.slug}`);
    const figure = page.getByRole("figure");
    await expect(figure.getByRole("img", { name: "Hornbill Festival, Nagaland" })).toBeVisible();
    await expect(figure.getByRole("link", { name: CREDIT.license })).toHaveAttribute("href", CREDIT.licenseUrl);
  });
});
