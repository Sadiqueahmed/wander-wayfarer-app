/**
 * Link previews for shared trips (P4.5).
 *
 * WhatsApp, Facebook, X and Slack read the page's <meta> tags without running
 * JavaScript, so the SPA's own tags would only ever show the site-wide card.
 * For /t/<slug>, this asks Supabase for the trip and writes its title, summary
 * and preview image into index.html. Anything unexpected (unknown slug, sharing
 * off, Supabase slow or down) returns the page unchanged; the app still works.
 */
import type { Config, Context } from "https://edge.netlify.com";
import { injectShareMeta, parseSharedTrip, publicImageUrl, shareMeta } from "../../src/lib/share/tripShare.ts";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TIMEOUT_MS = 2500;

export default async (request: Request, context: Context) => {
  const response = await context.next();
  const slug = decodeURIComponent(new URL(request.url).pathname.split("/")[2] ?? "");
  if (!SLUG.test(slug) || slug.length > 80) return response;
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;

  const supabaseUrl = Netlify.env.get("VITE_SUPABASE_URL");
  const key = Netlify.env.get("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !key) return response;

  let trip;
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/get_shared_trip`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_slug: slug }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return response;
    trip = parseSharedTrip(await res.json());
  } catch {
    return response;
  }
  if (!trip) return response;

  const origin = new URL(request.url).origin;
  const image = trip.share_image ? publicImageUrl(supabaseUrl, trip.share_image) : null;
  const html = injectShareMeta(await response.text(), shareMeta(trip, origin, image));
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  // Previews follow the trip when the rider edits it.
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  return new Response(html, { status: response.status, headers });
};

export const config: Config = { path: "/t/*" };
