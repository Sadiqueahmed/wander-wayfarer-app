import { test, expect, signIn, SUPABASE } from "./fixtures";
import type { Page, Route } from "@playwright/test";

const GUIDE_URL = `${SUPABASE}/functions/v1/assistant-chat`;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

const sse = (text: string) =>
  `: connected\n\n` +
  `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n` +
  `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\n` +
  `data: [DONE]\n\n`;

async function ask(page: Page, question: string) {
  await page.goto("/explore");
  await page.getByRole("button", { name: "Open the Ridgeloom guide" }).click();
  const input = page.getByPlaceholder("Ask about the app or your trip…");
  await input.fill(question);
  await input.press("Enter");
}

test.describe("Guide", () => {
  test("a failed answer offers Try again, which asks once more and answers", async ({ page, context, api }) => {
    await signIn(context, api);
    let calls = 0;
    // Registered after the fixture's catch-all, so it wins for this URL.
    await context.route(GUIDE_URL, (route: Route) => {
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      calls += 1;
      if (calls === 1) {
        return route.fulfill({ status: 503, json: { error: "The guide could not answer right now (503)." }, headers: CORS });
      }
      return route.fulfill({ status: 200, body: sse("Get your ILP online before Bhalukpong."), headers: { ...CORS, "content-type": "text/event-stream" } });
    });

    await ask(page, "Do I need an ILP for Tawang?");
    await expect(page.getByText("The guide could not answer right now (503).")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();

    await expect(page.getByText("Get your ILP online before Bhalukpong.")).toBeVisible();
    await expect(page.getByText("The guide could not answer right now (503).")).toHaveCount(0);
    // The question shows once, not twice.
    await expect(page.getByText("Do I need an ILP for Tawang?")).toHaveCount(1);
    expect(calls).toBe(2);
  });

  test("Stop ends a reply that never comes, and the rider can ask again", async ({ page, context, api }) => {
    await signIn(context, api);
    // Never answers: the reply would wait forever.
    await context.route(GUIDE_URL, (route: Route) => {
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      return new Promise<void>(() => {});
    });

    await ask(page, "How does Ride Together work?");
    await expect(page.getByText("Looking it up…")).toBeVisible();
    await page.getByRole("button", { name: "Stop" }).click();

    await expect(page.getByText("Looking it up…")).toHaveCount(0);
    await expect(page.getByText("Stopped.")).toBeVisible();
    await expect(page.getByPlaceholder("Ask about the app or your trip…")).toBeEnabled();
  });
});
