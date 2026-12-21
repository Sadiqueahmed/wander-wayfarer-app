import { test, expect, localDate } from "./fixtures";

/** Festival photos with their credit, and "N convoys riding" on festival rows. */

const day = (n: number) => new Date(Date.now() + n * 86_400_000);
const isoDate = localDate;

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
  gallery: [] as { src: string; caption: string; credit: typeof CREDIT }[],
  crafts: [] as { src: string; caption: string; credit: typeof CREDIT }[],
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

// A CC 3.0 photo keeps its credit on the card (no "credit by link" clause).
const OLD_CREDIT = { ...CREDIT, author: "C. Older", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" };
const ZIRO = festival({
  id: "f0000000-0000-4000-8000-000000000003",
  slug: "ziro-festival-2026",
  name: "Ziro Festival of Music",
  start_date: isoDate(day(25)),
  end_date: isoDate(day(28)),
  state: "Arunachal Pradesh",
  venue: "Ziro",
  plan_destination: "Ziro, Arunachal Pradesh",
  image_url: "/images/places/ziro.webp",
  image_credit: OLD_CREDIT,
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
    api.rest("GET", "northeast_events", () => [HORNBILL, SANGAI, ZIRO]);
    api.rest("GET", "community_events", () => [convoy("c0000000-0000-4000-8000-000000000001"), convoy("c0000000-0000-4000-8000-000000000002")]);
  });

  test("the calendar shows a credited photo and convoys riding", async ({ page }) => {
    await page.goto("/festivals");
    // Hornbill is the soonest, so it's the Next up card (Festivals F1).
    const hornbill = page.getByTestId("next-up-festival");
    await expect(hornbill).toContainText("Hornbill Festival");
    await expect(hornbill.locator("img")).toHaveAttribute("src", HORNBILL.image_url!);
    // CC 4.0: the festival page credits the photo, so the card leaves it off.
    await expect(hornbill.getByText(/Photo:/)).toHaveCount(0);
    const ziro = page.getByRole("article").filter({ hasText: "Ziro Festival of Music" });
    await expect(ziro.getByRole("link", { name: OLD_CREDIT.author })).toHaveAttribute("href", OLD_CREDIT.sourceUrl);
    await expect(hornbill.getByText("2 convoys going")).toBeVisible();

    const sangai = page.getByRole("article").filter({ hasText: "Manipur Sangai Festival" });
    await expect(sangai).toBeVisible();
    await expect(sangai.locator("img")).toHaveCount(0);
    await expect(sangai.getByText(/convoys? riding/)).toHaveCount(0);
  });

  test("the festival page leads with the photo and its credit", async ({ page }) => {
    await page.goto(`/festivals/${HORNBILL.slug}`);
    const figure = page.getByRole("figure").first();
    await expect(figure.getByRole("img", { name: "Hornbill Festival, Nagaland" })).toBeVisible();
    await expect(figure.getByRole("link", { name: CREDIT.license })).toHaveAttribute("href", CREDIT.licenseUrl);
  });
});

test.describe("Festival gallery and crafts", () => {
  const OTHER = { ...CREDIT, author: "B. Shooter", sourceUrl: "https://commons.wikimedia.org/wiki/File:Night.jpg" };
  const WITH_GALLERY = {
    ...HORNBILL,
    gallery: [
      { src: "/images/places/kohima.webp", caption: "Warriors in mid-leap", credit: CREDIT },
      { src: "/images/places/mokokchung.webp", caption: "The night rock show", credit: OTHER },
      // No credit: never shown.
      { src: "/images/places/ziro.webp", caption: "Uncredited", credit: null },
    ],
    crafts: [{ src: "/images/places/dirang.webp", caption: "Naga shawl", credit: OTHER }],
  };

  test.beforeEach(({ api }) => {
    api.rest("GET", "northeast_events", () => [WITH_GALLERY, SANGAI]);
    api.rest("GET", "community_events", () => []);
  });

  test("photos say what they show, carry credits, and open full screen", async ({ page }) => {
    await page.goto(`/festivals/${HORNBILL.slug}`);
    const gallery = page.getByRole("region", { name: "Photos of Hornbill Festival" });
    await expect(gallery.getByRole("img", { name: "Warriors in mid-leap, Nagaland" })).toBeVisible();
    await expect(gallery.getByText("2 photos")).toBeVisible();
    await expect(gallery.getByText("The night rock show")).toBeVisible();
    await expect(gallery.getByRole("link", { name: OTHER.author })).toHaveAttribute("href", OTHER.sourceUrl);
    await expect(gallery.getByText("Uncredited")).toHaveCount(0);

    await gallery.getByRole("button", { name: "View photo: The night rock show" }).click();
    await expect(page.getByRole("dialog").getByText(`The night rock show · Photo: ${OTHER.author} · ${OTHER.license}`)).toBeVisible();
  });

  test("the crafts strip shows what to bring home", async ({ page }) => {
    await page.goto(`/festivals/${HORNBILL.slug}`);
    const crafts = page.locator("#crafts");
    await expect(crafts.getByRole("heading", { name: "What to bring home" })).toBeVisible();
    await expect(crafts.getByText("Naga shawl")).toBeVisible();
    await expect(crafts.getByRole("link", { name: OTHER.author })).toHaveAttribute("href", OTHER.sourceUrl);
  });
});
