# Smoke tests (P10.4)

Playwright tests for the five flows that must never break: **sign up, plan and save a trip, contact a stay, publish a post, SOS**. They run in headless Chromium at phone width (384 px, like the Galaxy A55) and desktop width (1280 px).

## Running them

```sh
npm run test:e2e                      # all of them, both widths
npx playwright test sos               # one file
npx playwright test --project=phone   # one width
npx playwright show-report            # the last run's report, with screenshots of failures
```

The first run needs Chromium: `npx playwright install chromium`.

Locally, each run builds the app into `.e2e-dist/` with placeholder keys and serves it with `vite preview` on port 4173. Your `.env` and your real `dist/` are left alone. CI reuses the `dist/` from its Build step, then runs the tests after the unit tests. If a test fails there, the report is uploaded as the `playwright-report` artifact.

## Nothing touches live services

`e2e/fixtures.ts` puts a fence around every test:

- **Supabase** (`https://example.supabase.co`): calls a test mocks get the mock's answer. Every other call gets an empty one: `[]` for reads, `{}` for anything else. They're listed in `api.unmocked`, which is handy when a page seems stuck.
- **Mapbox directions:** a short fake route. Map tiles, fonts, analytics and everything else off-site are blocked.
- **Websockets** (Supabase realtime) are closed straight away.
- **Service workers** are blocked, because the app's worker would otherwise answer some calls itself.
- **Location:** permission is granted, at Tawang.

Any uncaught error on the page fails the test.

## Writing one

```ts
import { test, expect, toast, signIn } from "./fixtures";

test("…", async ({ page, context, api }) => {
  await signIn(context, api);                  // a fake signed-in rider (RIDER)
  api.rest("GET", "trips", () => []);          // GET /rest/v1/trips
  api.rest("POST", "trips", ({ body }) => ({ status: 201, json: { ...body, id: "…" } }));
  api.rpc("record_listing_view", () => null);  // POST /rest/v1/rpc/…
  api.fn("send-sos-push", () => ({}));         // POST /functions/v1/…
  await page.goto("/plan");
  // …
  expect(api.sent("POST", "/rest/v1/trips")[0].body).toMatchObject({ … });
});
```

`api.rest` follows PostgREST's rule. A `.single()` or `.maybeSingle()` call gets one object: the first row of an array, or "no rows" when it's empty. Any other call gets an array.

**CSP guard.** `vite preview` sends the site's real security headers (`dist/_headers`, written by the build from `src/lib/security/headers.ts`). Any CSP message in the console fails the test, Report-Only included. If a change adds a third-party host (a new API, script or font), add it to `headers.ts` in the same PR.

Find things by what a rider sees: roles, labels and visible text. Avoid CSS classes. If a test only fails at one width, the flow really differs there. For example, on phones Save is an icon button labelled "Save trip".

## What's covered

| Flow | Checks |
|---|---|
| Sign up | Account created, with the email, name and profile row sent. A weak password is stopped before any request. |
| Plan and save | A template trip is saved as a private draft with all its stops, and the button becomes Update. Signed out, the rider is sent to `/auth?redirect=/plan`. |
| Contact a stay | Call is a `tel:` link to the host. As a guest, WhatsApp opens with the enquiry written out and nothing is logged. Signed in, an `enquiries` row and a TW- reference are saved. |
| Post | The post is inserted under the rider and the dialog closes. |
| SOS | It's sent with the device's location and the chosen type, the push is triggered and "Your SOS is live" shows. If it fails, the rider sees "Call 112". Signed out, the 112 call and the sign-in link are there. |

Not covered: the real database and its RLS rules (P10.6 staging), maps drawing, and the Android app.
