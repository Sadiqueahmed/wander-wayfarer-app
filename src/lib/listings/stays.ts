/**
 * Stays browse and listing page helpers (P5.2). Pure functions, so they're
 * easy to test. Filters live in the URL (see pages/Stays.tsx).
 */
import { LISTING_TYPES, STAY_LISTING_TYPES, type Stay } from "@/types/stay";

const UUID_TAIL = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** "Dawki River Hut" → "dawki-river-hut". Empty for names with no Latin letters or digits. */
export function slugifyName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/**
 * The listing page URL: /stays/<name>-<id>. The id makes it permanent; the
 * name is only for people and search engines, so a rename never breaks a link.
 */
export function listingPath(listing: Pick<Stay, "id" | "name">): string {
  const slug = slugifyName(listing.name);
  return `/stays/${slug ? `${slug}-` : ""}${listing.id}`;
}

/** The listing id at the end of a /stays/:slug param, or null if there isn't one. */
export function listingIdFromParam(param: string | undefined): string | null {
  const m = param ? UUID_TAIL.exec(param) : null;
  return m ? m[1].toLowerCase() : null;
}

/** Amenity filters ("Biker truth"), in display order. */
export const AMENITIES = ["bike", "hotwater", "fire", "signal"] as const;
export type Amenity = (typeof AMENITIES)[number];

export const AMENITY_LABELS: Record<Amenity, string> = {
  bike: "Bike parking",
  hotwater: "Hot water",
  fire: "Fireplace",
  signal: "Good signal",
};

export function hasAmenity(s: Stay, a: Amenity): boolean {
  switch (a) {
    case "bike":
      return s.has_bike_parking === true;
    case "hotwater":
      return s.has_hot_water === true;
    case "fire":
      return s.has_fireplace === true;
    case "signal":
      return s.network_reliability === "good";
  }
}

/** "bike,fire" → ["bike", "fire"]; unknown values are dropped. */
export function parseAmenities(value: string | null): Amenity[] {
  if (!value) return [];
  const wanted = new Set(value.split(","));
  return AMENITIES.filter((a) => wanted.has(a));
}

/** True when two id sets hold the same ids, so the page can skip a re-render when nothing changed. */
export function sameIds(a: ReadonlySet<string> | null, b: ReadonlySet<string> | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.size !== b.size) return false;
  for (const id of a) if (!b.has(id)) return false;
  return true;
}

export type StayKind = (typeof STAY_LISTING_TYPES)[number];
export const isStayKind = (v: string | null): v is StayKind => !!v && (STAY_LISTING_TYPES as readonly string[]).includes(v);
export const STAY_KIND_LABELS: Record<StayKind, string> = {
  homestay: LISTING_TYPES.homestay,
  camp: LISTING_TYPES.camp,
  guesthouse: LISTING_TYPES.guesthouse,
};

export interface StayFilters {
  q: string;
  state: string | null;
  kind: StayKind | null;
  amenities: Amenity[];
}

/** Stays matching every filter. Search looks at the name, village, state, host, community and description. */
export function filterStays(list: Stay[], f: StayFilters): Stay[] {
  const needle = f.q.trim().toLowerCase();
  return list.filter((s) => {
    if (f.state && s.state !== f.state) return false;
    if (f.kind && s.listing_type !== f.kind) return false;
    if (f.amenities.some((a) => !hasAmenity(s, a))) return false;
    if (
      needle &&
      ![s.name, s.village, s.state, s.host_name, s.host_community, s.description].some((v) => v?.toLowerCase().includes(needle))
    ) {
      return false;
    }
    return true;
  });
}

/** Honest status: the public only ever sees verified listings; pending ones are the submitter's own. */
export const trustOf = (s: Pick<Stay, "status">): "verified" | "pending" => (s.status === "verified" ? "verified" : "pending");

/** Contact only opens once a listing is verified, so an unchecked number is never promoted. */
export const canContact = (s: Pick<Stay, "status">): boolean => s.status === "verified";

/** Digits for tel: and wa.me links; bare 10-digit Indian numbers get the 91 prefix. Null if too short to dial. */
export function dialDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const d = phone.replace(/\D/g, "").replace(/^0+(?=\d{10}$)/, "");
  const full = d.length === 10 ? `91${d}` : d;
  return full.length >= 10 ? full : null;
}

/** "Bamboo Hut, Mawlynnong" style location line. */
export const placeLine = (s: Pick<Stay, "village" | "state">): string =>
  s.village && s.village !== s.state ? `${s.village}, ${s.state}` : s.state;

/** The header's location line: the full address when there is one, with the state added only if it isn't in it. */
export function addressLine(s: Pick<Stay, "address" | "village" | "state">): string {
  const a = s.address?.trim();
  if (!a || a === s.village) return placeLine(s);
  return a.toLowerCase().includes(s.state.toLowerCase()) ? a : `${a}, ${s.state}`;
}

/** Only https links are shown (the DB enforces it too). */
export function safeWebsite(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** "example.com/path" for display. */
export const websiteLabel = (url: string): string => url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

/**
 * Old links to the rentals half of /stays (P5.8): `?show=rentals` and
 * `/stays#transport`. Rentals have their own page now (S4); /stays sends these to /rentals.
 */
export type StaysView = "stays" | "rentals";
export function staysView(show: string | null, hash = ""): StaysView {
  return show === "rentals" || hash === "#transport" ? "rentals" : "stays";
}


/**
 * The app's trust line on a verified listing (P11.8 B3b, the v2.1 wording):
 * "Checked by Ridgeloom" when our team added and reviewed it, "Listed by host"
 * when a host added or claimed it. Never just "Verified", which read as if we
 * had stayed everywhere.
 */
export const stayTrustLine = (s: Pick<Stay, "owner_id">): "Checked by Ridgeloom" | "Listed by host" =>
  s.owner_id ? "Listed by host" : "Checked by Ridgeloom";
