# Spend caps and usage alerts

Goal: growth (or abuse) can never bring a surprise bill. There are three layers.

## 1. In the app (done in code)

Every paid edge function goes through `supabase/functions/_shared/guard.ts`, which now checks, in order:

1. **Per rider:** a daily limit per signed-in user (and per guest IP on the public search functions).
2. **Site-wide:** one daily total for everyone together (`_shared/spendCaps.ts`, counted in `public.api_global_usage`). At the cap, the function answers 429 with "So many riders used this today that it's paused until 05:30 IST." SOS, ride alerts and other free functions have no site-wide cap.

Default site-wide caps per UTC day (reset 05:30 IST):

| Function | Provider | Cap | Why |
|---|---|---|---|
| geocoding | Mapbox | 2,500 | 30 days stays under 100k free temporary geocodes |
| places-autocomplete | Mapbox | 600 | Search Box free allowance is unclear (5k–50k); kept low |
| places-nearby | Mapbox | 200 | same |
| compute-routes | Mapbox | 1,500 | shares Directions' 100k free with road-traffic |
| road-traffic | Mapbox | 1,000 | same |
| ai-itinerary | Gemini | 150 | the long, costly AI call |
| ai-copilot, assistant-chat | Gemini | 300 each | |
| ai-budget-breakdown, ai-recommend-destinations | Gemini | 100 each | |
| translate | Gemini | 300 | |

**Change a cap without a deploy:**

```sh
npx -y supabase@3.0.0 secrets set GLOBAL_DAILY_CAPS='{"ai-itinerary":300}' --project-ref kdzydvomvwttkegnpyhb
```

Keys you set replace the defaults; the others stay. `0` switches a feature off (an emergency stop). Remove the secret to go back to the defaults.

**Alerts:** when a function reaches 80% of its cap, and again when it hits it, one Sentry event goes out (warning, then error), tagged `alert:usage-warn` / `alert:usage-reached`. Each day's crossing is a new Sentry issue, so Sentry's default "new issue" email reaches you. Needs the `SENTRY_DSN` secret (already set in P10.2).

**See it:** `/admin` → **Usage** shows today's count against each cap and the last 7 days.

## 2. At the providers (the owner does these, once)

The app's caps stop our own calls. These stop the bill even if a key leaks or the code has a bug.

### Google (Gemini)

1. Google Cloud console → Billing → **Budgets & alerts** → create a budget on the project that owns the Gemini key (for example ₹2,000 a month), with emails at 50%, 90% and 100%. A budget only warns; it doesn't stop spending.
2. To set a hard stop, go to Google Cloud console → APIs & Services → **Generative Language API** → Quotas. Lower "requests per day" for the model to about twice the sum of the AI caps above (≈2,500). Google then refuses calls past it.
3. If AI Studio offers a spend cap for the project, set it too.

### Mapbox

1. Mapbox has no hard spend limit, so the app's caps and the free tiers are the guard. On account.mapbox.com → **Statistics**, check usage weekly during the beta.
2. The **public token** (`VITE_MAPBOX_TOKEN`, used for the maps themselves) is visible in the website. Account → Tokens → that token → **URL restrictions**: add `https://ridgeloom.netlify.app`, the Netlify preview pattern, and `https://localhost`, which is where the Android app loads from. Then open a map on the website and in the app on the phone. If the app's maps stop loading, remove the restriction and tell me.
3. Map loads on the website (50k a month free) and in the app aren't capped by our code. A beta of 50 riders is far below those limits.
4. Keep the **secret server token** (`MAPBOX_ACCESS_TOKEN` in Supabase secrets) with only the scopes it needs.

### Supabase

1. Dashboard → Organization → **Billing**. On the Free plan, usage past the limits pauses the project instead of charging you. On Pro, keep **Spend cap: on**, so overages are refused instead of billed.
2. Dashboard → **Usage**: check database size, egress and edge function calls weekly during the beta. Supabase emails the owner as limits get close.

### Firecrawl (road-scrape)

The plan is prepaid credits, and the result is cached for everyone, so there's nothing to cap.

## 3. Weekly check during the beta

- `/admin` → Usage: did anything get near its cap?
- Sentry: any `usage-` alerts?
- Google Cloud billing, Mapbox Statistics and Supabase Usage: compare with the previous week.
