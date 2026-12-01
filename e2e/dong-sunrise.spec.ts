import { test, expect } from "./fixtures";

/** The Sunrise Festival at Dong: a New Year range; text first, then area photos captioned for what they are. */

const DONG = {
  id: "f0000000-0000-4000-8000-0000000000d0",
  slug: "dong-sunrise-2026",
  name: "Sunrise Festival, Dong",
  edition_year: 2026,
  start_date: "2026-12-30",
  end_date: "2027-01-01",
  date_status: "confirmed",
  source_url: "https://sunrisefestival.in/",
  state: "Arunachal Pradesh",
  venue: "Dong Valley, about 7 km from Walong, Anjaw district",
  plan_destination: "Walong, Arunachal Pradesh",
  latitude: 28.172,
  longitude: 97.037,
  match_radius_km: 15,
  community: "Meyor and Mishmi",
  summary: "New Year at Dong, where India sees its first sunrise.",
  travel_notes: "Indian visitors need an Arunachal ILP. Ridgeloom isn't the organiser.",
  ticket_url: "https://sunrisefestival.in/tickets/",
  image_url: null,
  image_credit: null,
  gallery: [],
  crafts: [],
  kind: "festival",
  is_published: true,
  created_at: "2026-12-02T00:00:00Z",
  updated_at: "2026-12-02T00:00:00Z",
};

test.describe("Sunrise Festival, Dong", () => {
  test.beforeEach(({ api }) => {
    api.rest("GET", "northeast_events", () => [DONG]);
    api.rest("GET", "community_events", () => []);
  });

  test("shows both years, the notes and the official ticket link, with no empty gallery", async ({ page }) => {
    await page.goto(`/festivals/${DONG.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: DONG.name })).toBeVisible();
    await expect(page.getByText("Dec 30, 2026 – Jan 1, 2027").first()).toBeVisible();
    await expect(page.getByText("Ridgeloom isn't the organiser.", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Official site" })).toHaveAttribute("href", DONG.ticket_url);
    await expect(page.getByRole("region", { name: `Photos of ${DONG.name}` })).toHaveCount(0);
  });

  test("area photos say what they show, with credits, never as the festival", async ({ api, page }) => {
    const credit = {
      author: "Kanishk2811",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:The_Lohit_river,_Arunachal_Pradesh.jpg",
    };
    const src = "/images/festivals/dong-sunrise-2026/g1.webp";
    api.rest("GET", "northeast_events", () => [
      { ...DONG, image_url: src, image_credit: credit, gallery: [{ src, caption: "The Lohit river, which the road to Walong follows", credit }] },
    ]);
    await page.goto(`/festivals/${DONG.slug}`);
    const gallery = page.getByRole("region", { name: `Photos of ${DONG.name}` });
    await expect(gallery).toBeVisible();
    await expect(gallery.getByText("The Lohit river, which the road to Walong follows").first()).toBeVisible();
    await expect(gallery.getByText(/Kanishk2811/).first()).toBeVisible();
  });
});
