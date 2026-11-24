import { test, expect, localDate } from "./fixtures";

/** NERM: the riders' meet band in season, /nerm and its page. */

const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return localDate(d);
};

const nerm = (startIn: number) => ({
  id: "f0000000-0000-4000-8000-0000000000aa",
  slug: "nerm-2026",
  name: "North East Riders Meet",
  edition_year: 2026,
  start_date: day(startIn),
  end_date: day(startIn + 2),
  date_status: "confirmed",
  source_url: "https://www.nerm.online/About",
  state: "Sikkim",
  venue: "Lingkhim Tar, Namchi",
  plan_destination: "Namchi, Sikkim",
  latitude: 27.1662,
  longitude: 88.3639,
  match_radius_km: 30,
  community: null,
  summary: "The 16th North East Riders Meet.",
  travel_notes: null,
  ticket_url: "https://nerm.online/",
  image_url: null,
  image_credit: null,
  gallery: [],
  crafts: [],
  kind: "riders_meet",
  is_published: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

test.describe("NERM", () => {
  test("in season: the band on Home leads to the NERM page", async ({ page, api }) => {
    api.rest("GET", "northeast_events", () => [nerm(3)]);
    api.rest("GET", "community_events", () => []);
    await page.goto("/");
    const band = page.getByRole("region", { name: "North East Riders Meet 2026" });
    await expect(band.getByText("16th North East Riders Meet")).toBeVisible();
    await expect(band.getByText(/Starts in \d+ days/)).toBeVisible();
    await expect(band.getByRole("link", { name: "Ride there together" })).toHaveAttribute("href", "/festivals/nerm-2026?convoy=start#convoys");

    await band.getByRole("link", { name: "See NERM" }).click();
    await expect(page).toHaveURL(/\/festivals\/nerm-2026$/);
    await expect(page.getByRole("heading", { level: 1, name: "NERM 2026" })).toBeVisible();
    await expect(page.getByRole("timer")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before you ride" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "16 editions of NERM" })).toBeVisible();
    await expect(page.getByText("Ridgeloom isn't the organiser of NERM.", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: /Official site/ }).first()).toHaveAttribute("href", "https://nerm.online/");
  });

  test("out of season: no band, and /nerm still finds the meet", async ({ page, api }) => {
    api.rest("GET", "northeast_events", () => [nerm(100)]);
    api.rest("GET", "community_events", () => []);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Ride the Northeast|Plan|Northeast/ }).first()).toBeVisible();
    await expect(page.getByRole("region", { name: "North East Riders Meet 2026" })).toHaveCount(0);

    await page.goto("/nerm");
    await expect(page).toHaveURL(/\/festivals\/nerm-2026$/);
    await expect(page.getByRole("heading", { level: 1, name: "NERM 2026" })).toBeVisible();
  });

  test("live: the band says which day it is", async ({ page, api }) => {
    api.rest("GET", "northeast_events", () => [nerm(-1)]);
    api.rest("GET", "community_events", () => []);
    await page.goto("/festivals");
    const band = page.getByRole("region", { name: "North East Riders Meet 2026" });
    await expect(band.getByText(/Live now · Day [12] of 3/)).toBeVisible();
    await expect(band.getByRole("link", { name: "Share your NERM" })).toBeVisible();
    await expect(page.getByText("Riders' meet").first()).toBeVisible();
  });

  test("AI illustrations are labelled everywhere, and a real photo takes over the hero", async ({ page, api }) => {
    const ai = { author: "Ridgeloom", license: "AI illustration", licenseUrl: "", sourceUrl: "" };
    const gallery = [
      { src: "/images/festivals/nerm-2026/a1.webp", caption: "Illustration: riders on a Sikkim hill road", credit: ai },
      { src: "/images/festivals/nerm-2026/a2.webp", caption: "Illustration: the morning setup", credit: ai },
      { src: "/images/festivals/nerm-2026/a3.webp", caption: "Illustration: a convoy on the bend", credit: ai },
    ];
    let rows = [{ ...nerm(3), gallery, image_url: gallery[0].src, image_credit: ai }];
    api.rest("GET", "northeast_events", () => rows);
    api.rest("GET", "community_events", () => []);

    await page.goto("/festivals/nerm-2026");
    const hero = page.getByRole("region", { name: "NERM 2026" });
    await expect(hero.getByText("AI illustration", { exact: true })).toBeVisible();
    const moments = page.getByRole("list", { name: "NERM moments" });
    await expect(moments.getByRole("listitem")).toHaveCount(2);
    await expect(moments.getByText("AI illustration", { exact: true })).toHaveCount(2);
    await expect(moments.getByText("AI illustration, not a real photo")).toHaveCount(2);
    await moments.getByRole("button", { name: /the morning setup/ }).click();
    await expect(page.getByRole("dialog").getByText("Illustration: the morning setup · AI illustration, not a real photo")).toBeVisible();
    await page.keyboard.press("Escape");

    // A real, credited photo first: the hero carries no label.
    const real = { author: "A Rider", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", sourceUrl: "https://example.org/p" };
    rows = [{ ...rows[0], gallery: [{ src: "/images/festivals/nerm-2026/a1.webp", caption: "Riders arrive, 2026", credit: real }, ...gallery] }];
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "NERM 2026" })).toBeVisible();
    await expect(hero.getByText("AI illustration", { exact: true })).toHaveCount(0);
  });
});
