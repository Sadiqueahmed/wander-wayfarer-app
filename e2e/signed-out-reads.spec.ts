import { test, expect, type Call } from "./fixtures";

/**
 * Signed out, the database refuses profiles.last_seen_at, preferences,
 * hide_from_search and `*`, and hides who follows whom
 * (migration 20261225120000_anon_read_limits.sql). Pages that work signed
 * out must ask only for what they may read.
 */

const TENZIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const HIDDEN = /(^|,)\s*(\*|last_seen_at|preferences|hide_from_search)\s*(,|$)/;

const profile = {
  id: TENZIN,
  user_id: TENZIN,
  full_name: "Tenzin Dorjee",
  avatar_url: null,
  banner_url: null,
  bio: "Rides the Sela road every winter.",
  location: "Tawang",
  is_verified: false,
  created_at: "2026-01-01T00:00:00Z",
};

/** Answers like PostgREST under the anon grant: a hidden column fails the whole request. */
const profilesAsAnon = ({ url }: Call) =>
  HIDDEN.test(url.searchParams.get("select") ?? "*")
    ? { status: 401, json: { code: "42501", message: "permission denied for table profiles" } }
    : [profile];

test.describe("Signed out", () => {
  test("a rider's page loads with follower counts, without hidden columns", async ({ page, api }) => {
    api.rest("GET", "profiles", profilesAsAnon);
    api.rpc("follow_counts", () => [{ followers: 3, following: 5 }]);

    await page.goto(`/user/${TENZIN}`);
    await expect(page.getByRole("heading", { level: 1, name: "Tenzin Dorjee" })).toBeVisible();
    await expect(page.getByText("Followers")).toBeVisible();
    await expect(page.getByText("3", { exact: true })).toBeVisible();

    for (const c of api.sent("GET", "profiles")) expect(c.url.searchParams.get("select")).not.toMatch(HIDDEN);
    expect(api.sent("GET", "user_follows")).toHaveLength(0);
  });

  test("the feed shows authors without asking for last_seen_at", async ({ page, api }) => {
    api.rest("GET", "profiles", profilesAsAnon);
    api.rest("GET", "community_posts", () => [
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        user_id: TENZIN,
        content: "Sela Pass is clear this morning.",
        tags: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        post_images: [],
        post_likes: [],
        post_comments: [],
      },
    ]);

    await page.goto("/community");
    await expect(page.getByText("Sela Pass is clear this morning.")).toBeVisible();
    await expect(page.getByText("Tenzin Dorjee").first()).toBeVisible();

    const reads = api.sent("GET", "profiles");
    expect(reads.length).toBeGreaterThan(0);
    for (const c of reads) expect(c.url.searchParams.get("select")).not.toMatch(HIDDEN);
  });
});
