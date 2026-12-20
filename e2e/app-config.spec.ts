import { test, expect, signIn } from "./fixtures";
import type { Page } from "@playwright/test";

/** RR1: minimum app version and kill switches (public.app_config). */

const config = (over: Record<string, unknown>) => [{ min_android_build: 0, update_note: null, flags: {}, ...over }];

/** Run as the Android app with a given installed build (Capacitor's App.getInfo). */
async function asAppBuild(page: Page, build: string) {
  await page.addInitScript((b) => {
    const w = window as unknown as Record<string, unknown>;
    w.CapacitorCustomPlatform = { name: "android", plugins: {} };
    // Stand in for the Android bridge: App.getInfo answers natively, the rest stays on the web side.
    w.Capacitor = {
      PluginHeaders: [{ name: "App", methods: [{ name: "getInfo", rtype: "promise" }] }],
      nativePromise: async (plugin: string, method: string) => {
        if (plugin === "App" && method === "getInfo") return { build: b, version: "1.0.0", id: "com.ridgeloom.app", name: "Ridgeloom" };
        throw new Error("not in this test");
      },
    };
  }, build);
}

test.describe("Kill switches", () => {
  test("a paused feature's pages say so and offer a way on", async ({ page, api }) => {
    api.rest("GET", "app_config", () => config({ flags: { community: false } }));
    await page.goto("/community");
    const paused = page.getByTestId("feature-paused");
    await expect(paused.getByRole("heading", { name: "Community is paused for now" })).toBeVisible();
    await expect(paused.getByRole("link", { name: "Ride Mode, SOS and road help" })).toHaveAttribute("href", "/road");
    await paused.getByRole("link", { name: "Back to Home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("feature-paused")).toHaveCount(0);
  });

  test("other features and road help stay on", async ({ page, api }) => {
    api.rest("GET", "app_config", () => config({ flags: { community: false } }));
    await page.goto("/road");
    await expect(page.getByTestId("feature-paused")).toHaveCount(0);
    await page.goto("/stories");
    await expect(page.getByTestId("feature-paused")).toHaveCount(0);
  });

  test("no config at all means everything is on", async ({ page }) => {
    await page.goto("/messages");
    await expect(page.getByTestId("feature-paused")).toHaveCount(0);
  });

  test("pausing ride sharing stops new rides, not Ride Mode", async ({ page, api, context }) => {
    await signIn(context, api);
    api.rest("GET", "app_config", () => config({ flags: { live_sharing: false } }));
    await page.goto("/road/ride");
    await expect(page.getByTestId("sharing-paused")).toBeVisible();
    await expect(page.getByText("SOS, help nearby and what's ahead below all work as usual.")).toBeVisible();
  });
});

test.describe("Minimum app version", () => {
  test("an old build is sent to Update, but never off Ride Mode or road help", async ({ page, api }) => {
    api.rest("GET", "app_config", () => config({ min_android_build: 2, update_note: "Group rides changed." }));
    await asAppBuild(page, "1");
    await page.goto("/explore");
    const gate = page.getByTestId("update-required");
    await expect(gate.getByRole("heading", { name: "Update Ridgeloom" })).toBeVisible();
    await expect(gate.getByText("Group rides changed.")).toBeVisible();
    await expect(gate.getByRole("link", { name: "Update on Google Play" })).toHaveAttribute("href", /id=com\.ridgeloom\.app/);
    await gate.getByRole("link", { name: "Ride Mode, SOS and road help" }).click();
    await expect(page).toHaveURL(/\/road$/);
    await expect(page.getByTestId("update-required")).toHaveCount(0);
  });

  test("a current build is never gated", async ({ page, api }) => {
    api.rest("GET", "app_config", () => config({ min_android_build: 2 }));
    await asAppBuild(page, "2");
    await page.goto("/explore");
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByTestId("update-required")).toHaveCount(0);
  });

  test("the website ignores the Android minimum", async ({ page, api }) => {
    api.rest("GET", "app_config", () => config({ min_android_build: 99 }));
    await page.goto("/explore");
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByTestId("update-required")).toHaveCount(0);
  });
});
