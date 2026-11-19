import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readPrefill } from "@/lib/planner/prefill";
import { projectRoute } from "@/lib/share/drawShareImage";
import {
  copySharedLink,
  injectShareMeta,
  makeShareSlug,
  parseSharedTrip,
  publicImageUrl,
  routeLine,
  shareFingerprint,
  shareMeta,
  shareStats,
  sharedToWaypoints,
  slugify,
} from "@/lib/share/tripShare";

const raw = {
  id: "8b0c",
  slug: "over-sela-pass-to-tawang-k3x9q2",
  title: "Over Sela Pass to Tawang",
  description: "",
  vehicle_type: "bike",
  share_image: "user-1/over-sela-pass-to-tawang-k3x9q2-abc.jpg",
  updated_at: "2026-11-08T10:00:00Z",
  distance_km: 938.4,
  duration_min: 1500,
  route: [{ lat: 26.14, lng: 91.74 }, { lat: 27.58, lng: 91.86 }],
  stops: [
    { name: "Guwahati, Assam", lat: 26.14, lng: 91.74, type: "start" },
    { name: "Dirang", lat: 27.36, lng: 92.24, type: "waypoint" },
    { name: "Nowhere", lat: 0, lng: 0, type: "waypoint" },
    { name: "Tawang", lat: 27.58, lng: 91.86, type: "waypoint" },
    { name: "Guwahati, Assam", lat: 26.14, lng: 91.74, type: "end" },
  ],
  days: [{ id: "d1", items: [], summary: { distanceKm: 300, durationMin: 480, estimatedCost: 0 } }, { id: "d2", items: [], summary: { distanceKm: 0, durationMin: 0, estimatedCost: 0 } }],
  author: { id: "user-1", name: "Rider <One>", avatar_url: null },
};

describe("parseSharedTrip", () => {
  it("keeps the safe fields and drops unplaced stops", () => {
    const t = parseSharedTrip(raw)!;
    expect(t.stops.map((s) => s.name)).toEqual(["Guwahati, Assam", "Dirang", "Tawang", "Guwahati, Assam"]);
    expect(t.description).toBeNull();
    expect(t.days).toHaveLength(2);
  });
  it("is null for the RPC's null (unknown slug or sharing off) and for junk", () => {
    expect(parseSharedTrip(null)).toBeNull();
    expect(parseSharedTrip({ title: "x" })).toBeNull();
  });
});

describe("slugs", () => {
  it("makes readable, url-safe slugs", () => {
    expect(slugify("Over Sela Pass — to Tawang!")).toBe("over-sela-pass-to-tawang");
    expect(slugify("Zíro & Mechukā")).toBe("ziro-mechuka");
    expect(makeShareSlug("Meghalaya loop", () => 0)).toBe("meghalaya-loop-aaaaaa");
    expect(makeShareSlug("मेघालय", () => 0.99)).toMatch(/^trip-[a-z2-9]{6}$/);
  });
  it("match the database check", () => {
    const re = /^[a-z0-9]+(-[a-z0-9]+)*$/;
    for (const title of ["A".repeat(200), "--x--", "Kohima and the Hornbill run", "!!!"]) {
      const s = makeShareSlug(title);
      expect(s).toMatch(re);
      expect(s.length).toBeGreaterThanOrEqual(6);
      expect(s.length).toBeLessThanOrEqual(80);
    }
  });
});

describe("summary text", () => {
  const t = parseSharedTrip(raw)!;
  it("counts a loop's start once", () => {
    expect(shareStats(t)).toBe("2 days · 938 km · 3 stops");
    expect(routeLine(t.stops)).toBe("Guwahati → Dirang → Tawang → Guwahati");
  });
  it("shortens long routes", () => {
    const stops = ["A", "B", "C", "D", "E", "F", "G"].map((name) => ({ name }));
    expect(routeLine(stops, 5)).toBe("A → B → C → … → G");
  });
  it("fingerprints change only with what the image shows", () => {
    const a = shareFingerprint({ title: "T", stops: ["A", "B"], days: 2, km: 100.2 });
    expect(shareFingerprint({ title: "T", stops: ["A", "B"], days: 2, km: 100.4 })).toBe(a);
    expect(shareFingerprint({ title: "T", stops: ["A", "C"], days: 2, km: 100 })).not.toBe(a);
  });
});

describe("copying a shared trip", () => {
  it("links to the planner and turns stops into waypoints", () => {
    expect(copySharedLink("meghalaya-loop-abc234")).toBe("/plan?shared=meghalaya-loop-abc234");
    const p = readPrefill(new URL("https://x.test/plan?shared=meghalaya-loop-abc234").searchParams)!;
    expect(p.sharedSlug).toBe("meghalaya-loop-abc234");
    expect(p.locate).toBe(false);
    const wps = sharedToWaypoints(parseSharedTrip(raw)!);
    expect(wps.map((w) => w.type)).toEqual(["start", "waypoint", "waypoint", "end"]);
    expect(wps[0].id).toBe("start");
    expect(wps[3].id).toBe("end");
  });
});

describe("link previews", () => {
  const html = readFileSync("index.html", "utf8");
  const t = parseSharedTrip(raw)!;
  const img = publicImageUrl("https://abc.supabase.co/", t.share_image!);
  const out = injectShareMeta(html, shareMeta(t, "https://ridgeloom.netlify.app", img));

  it("builds the public image url", () => {
    expect(img).toBe("https://abc.supabase.co/storage/v1/object/public/trip-share/user-1/over-sela-pass-to-tawang-k3x9q2-abc.jpg");
  });
  it("replaces the site-wide tags with the trip's, once each", () => {
    expect(out).toContain("<title>Over Sela Pass to Tawang · Ridgeloom</title>");
    expect(out).toContain(`<meta property="og:image" content="${img}" />`);
    expect(out).toContain('<meta property="og:url" content="https://ridgeloom.netlify.app/t/over-sela-pass-to-tawang-k3x9q2" />');
    expect(out).toContain('<link rel="canonical" href="https://ridgeloom.netlify.app/t/over-sela-pass-to-tawang-k3x9q2" />');
    expect(out).toContain('<meta property="og:type" content="article" />');
    expect(out).not.toContain("og-image-v2.jpg");
    for (const key of ['property="og:title"', 'property="og:image"', 'name="twitter:image"', 'name="description"', 'rel="canonical"']) {
      expect(out.split(key).length - 1).toBe(1);
    }
    // og:image:width/height stay.
    expect(out).toContain('property="og:image:width" content="1200"');
  });
  it("escapes what the rider typed", () => {
    expect(out).toContain("Shared by Rider &lt;One&gt; on Ridgeloom.");
    expect(out).not.toContain("<One>");
  });
  it("keeps the site image when the trip has none", () => {
    const plain = injectShareMeta(html, shareMeta({ ...t, share_image: null }, "https://x", null));
    expect(plain).toContain("og-image-v2.jpg");
  });
});

describe("projectRoute", () => {
  it("fits the points inside the box", () => {
    const box = { x: 10, y: 20, w: 300, h: 200 };
    const pts = projectRoute(parseSharedTrip(raw)!.stops, box);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(box.x - 1e-6);
      expect(p.x).toBeLessThanOrEqual(box.x + box.w + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(box.y - 1e-6);
      expect(p.y).toBeLessThanOrEqual(box.y + box.h + 1e-6);
    }
    // North is up: Tawang (further north) sits above Guwahati.
    expect(pts[2].y).toBeLessThan(pts[0].y);
  });
});
