/**
 * Host helpers (P5.4): photos, stats and the rules for what a host changes.
 */
import type { Stay } from "@/types/stay";

export const PHOTO_BUCKET = "listing-photos";
export const MAX_PHOTOS = 8;
/** The longest side of an uploaded photo, in pixels. */
export const PHOTO_MAX_SIDE = 1600;

export const CLAIM_RELATIONS = {
  owner: "I own it",
  family: "My family runs it",
  manager: "I manage it",
  staff: "I work there",
} as const;
export type ClaimRelation = keyof typeof CLAIM_RELATIONS;

export const PHONE_RE = /^\+?[0-9 ]{7,16}$/;

const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? "";

/** Public URL of a photo stored at `<listing id>/<file>`. */
export const photoUrl = (path: string, base = SUPABASE_URL): string => `${base}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;

/** A listing's photos as URLs, cover first. Older listings only have image_url. */
export function listingPhotos(s: Pick<Stay, "photos" | "image_url">, base = SUPABASE_URL): string[] {
  if (s.photos?.length) return s.photos.map((p) => photoUrl(p, base));
  return s.image_url ? [s.image_url] : [];
}

/** Scale (w, h) to fit inside max × max, never upscaling. */
export function fitWithin(w: number, h: number, max = PHOTO_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** Move the photo at `from` to `to` (used for "make cover"). */
export function movePhoto<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** The photos array plus the matching cover image_url. */
export const photosPatch = (photos: string[], base = SUPABASE_URL) => ({
  photos,
  image_url: photos.length ? photoUrl(photos[0], base) : null,
});

export interface StatRows {
  views: { listing_id: string; day: string; views: number }[];
  enquiries: { listing_id: string; channel: string | null; created_at: string }[];
}

export interface ListingStats {
  views: number;
  enquiries: number;
  whatsapp: number;
  calls: number;
}

const EMPTY_STATS: ListingStats = { views: 0, enquiries: 0, whatsapp: 0, calls: 0 };

/** Per-listing totals from the last N days of rows. */
export function summarizeStats(rows: StatRows): Record<string, ListingStats> {
  const out: Record<string, ListingStats> = {};
  const get = (id: string) => (out[id] ??= { ...EMPTY_STATS });
  for (const v of rows.views) get(v.listing_id).views += v.views;
  for (const e of rows.enquiries) {
    const s = get(e.listing_id);
    s.enquiries += 1;
    if (e.channel === "call") s.calls += 1;
    else if (e.channel === "whatsapp") s.whatsapp += 1;
  }
  return out;
}

export const statsFor = (all: Record<string, ListingStats> | undefined, id: string): ListingStats => all?.[id] ?? EMPTY_STATS;

/** "2026-10-10": the first day of a rolling window ending today. */
export const sinceDay = (days: number, now = new Date()): string => new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);

const normPhone = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

/**
 * How a host's contact edit is saved. A live listing keeps its numbers until
 * an admin checks the new ones; an unpublished one changes straight away.
 * An admin's edit (`direct`) always applies at once and clears any waiting
 * change. Returns the patch to send.
 */
export function contactPatch(
  s: Pick<Stay, "status" | "host_phone" | "host_whatsapp">,
  next: { phone: string; whatsapp: string },
  direct = false,
): Partial<Pick<Stay, "host_phone" | "host_whatsapp" | "pending_host_phone" | "pending_host_whatsapp">> {
  const phone = normPhone(next.phone) || null;
  const whatsapp = normPhone(next.whatsapp) || null;
  if (direct) return { host_phone: phone, host_whatsapp: whatsapp, pending_host_phone: null, pending_host_whatsapp: null };
  if (s.status !== "verified") return { host_phone: phone, host_whatsapp: whatsapp };
  const phoneChanged = phone !== (normPhone(s.host_phone) || null);
  const waChanged = whatsapp !== (normPhone(s.host_whatsapp) || null);
  return {
    pending_host_phone: phoneChanged ? (phone ?? "") : null,
    pending_host_whatsapp: waChanged ? (whatsapp ?? "") : null,
  };
}

/** A pending number of "" means "remove this number"; null means no change waiting. */
export const hasPendingContact = (s: Pick<Stay, "pending_host_phone" | "pending_host_whatsapp">): boolean =>
  s.pending_host_phone != null || s.pending_host_whatsapp != null;

/** The edit form's fields (strings for inputs; checkboxes as booleans). */
export interface HostForm {
  name: string;
  village: string;
  state: string;
  description: string;
  season_note: string;
  address: string;
  hours: string;
  website: string;
  host_name: string;
  host_community: string;
  phone: string;
  whatsapp: string;
  price_min: string;
  price_max: string;
  stay_type: string;
  has_bike_parking: boolean;
  has_hot_water: boolean;
  has_fireplace: boolean;
  network_reliability: string;
  vehicles: string[];
  drive_mode: string;
  pin: [number, number] | null;
}

export function formFromListing(s: Stay): HostForm {
  return {
    name: s.name,
    village: s.village,
    state: s.state,
    description: s.description ?? "",
    season_note: s.season_note ?? "",
    address: s.address ?? "",
    hours: s.hours ?? "",
    website: s.website ?? "",
    host_name: s.host_name ?? "",
    host_community: s.host_community ?? "",
    // A change waiting for review shows as what the host asked for.
    phone: s.pending_host_phone ?? s.host_phone ?? "",
    whatsapp: s.pending_host_whatsapp ?? s.host_whatsapp ?? "",
    price_min: s.price_min?.toString() ?? "",
    price_max: s.price_max?.toString() ?? "",
    stay_type: s.stay_type ?? "",
    has_bike_parking: s.has_bike_parking ?? false,
    has_hot_water: s.has_hot_water ?? false,
    has_fireplace: s.has_fireplace ?? false,
    network_reliability: s.network_reliability,
    vehicles: s.vehicles ?? [],
    drive_mode: s.drive_mode ?? "",
    pin: s.latitude != null && s.longitude != null ? [s.longitude, s.latitude] : null,
  };
}

const opt = (v: string) => v.trim() || null;
const price = (v: string): number | null | "bad" => {
  if (!v.trim()) return null;
  const n = Number(v.replace(/[,\s₹]/g, ""));
  return Number.isInteger(n) && n >= 0 && n <= 1_000_000 ? n : "bad";
};

/**
 * Validate the form and build the update. Returns an error message or the patch.
 * `asAdmin`: an admin editing someone else's listing; numbers apply at once.
 */
export function listingPatch(s: Stay, f: HostForm, asAdmin = false): { error: string } | { patch: Partial<Stay> } {
  const name = f.name.trim();
  const village = f.village.trim();
  if (name.length < 2 || name.length > 120) return { error: "The name needs 2 to 120 characters." };
  if (village.length < 2 || village.length > 120) return { error: "The village or town needs 2 to 120 characters." };
  if (f.description.length > 2000) return { error: "Keep the description under 2,000 characters." };
  if (f.season_note.length > 200) return { error: "Keep the season note under 200 characters." };
  for (const [label, v] of [
    ["phone", f.phone],
    ["WhatsApp", f.whatsapp],
  ] as const) {
    if (v.trim() && !PHONE_RE.test(v.trim())) return { error: `The ${label} number can only have digits, spaces and a leading +.` };
  }
  const website = opt(f.website);
  if (website && !/^https:\/\/[^ ]{4,250}$/.test(website)) return { error: "The website must start with https://" };

  const rental = s.listing_type === "vehicle_rental";
  const patch: Partial<Stay> = {
    name,
    village,
    state: f.state,
    description: opt(f.description),
    season_note: opt(f.season_note),
    address: opt(f.address),
    hours: opt(f.hours),
    website,
    host_name: opt(f.host_name),
    host_community: opt(f.host_community),
    latitude: f.pin ? f.pin[1] : null,
    longitude: f.pin ? f.pin[0] : null,
    ...contactPatch(s, { phone: f.phone, whatsapp: f.whatsapp }, asAdmin),
    // Marks the stay so the sheet importer won't overwrite this fix.
    ...(asAdmin ? { admin_edited_at: new Date().toISOString() } : {}),
  };

  if (rental) {
    if (!f.vehicles.length) return { error: "Pick at least one kind of vehicle." };
    if (!f.drive_mode) return { error: "Say whether it's self-drive, with a driver or both." };
    patch.vehicles = f.vehicles;
    patch.drive_mode = f.drive_mode;
  } else {
    const min = price(f.price_min);
    const max = price(f.price_max);
    if (min === "bad" || max === "bad") return { error: "Prices are whole rupees, e.g. 1500." };
    if (min != null && max != null && max < min) return { error: "The highest price must be at least the lowest." };
    patch.price_min = min;
    patch.price_max = max;
    patch.has_bike_parking = f.has_bike_parking;
    patch.has_hot_water = f.has_hot_water;
    patch.has_fireplace = f.has_fireplace;
    patch.network_reliability = f.network_reliability;
    if (f.stay_type) patch.stay_type = f.stay_type;
  }
  return { patch };
}

/* ─── Verified host (P5.5) ─── */

/** What the team checked before giving the badge. A photo ID is always one of them. */
export const HOST_CHECKS = {
  id: "Government photo ID",
  registration: "Homestay or business registration",
  visit: "Visited in person",
} as const;
export type HostCheck = keyof typeof HOST_CHECKS;
export const HOST_CHECK_ORDER: HostCheck[] = ["id", "registration", "visit"];

const CHECK_PHRASE: Record<HostCheck, string> = { id: "ID", registration: "registration", visit: "a visit" };

/** "ID and registration checked, Nov 2026", for travellers. Null without the badge. */
export function verifiedHostLine(s: Pick<Stay, "host_verified_at" | "host_checks">): string | null {
  if (!s.host_verified_at) return null;
  const checks = HOST_CHECK_ORDER.filter((c) => s.host_checks.includes(c)).map((c) => CHECK_PHRASE[c]);
  const what = checks.length > 1 ? `${checks.slice(0, -1).join(", ")} and ${checks[checks.length - 1]}` : (checks[0] ?? "ID");
  const when = new Date(s.host_verified_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  return `${what[0].toUpperCase()}${what.slice(1)} checked by Ridgeloom, ${when}`;
}

export interface VerificationRequestLite {
  listing_id: string;
  status: string;
  reason: string | null;
  created_at: string;
}

export type VerificationState =
  | { kind: "verified" }
  | { kind: "not_live" }
  | { kind: "pending"; since: string }
  | { kind: "rejected"; reason: string | null }
  | { kind: "revoked"; reason: string | null }
  | { kind: "eligible" };

/** Where a listing stands with the badge, from the listing and the host's latest request for it. */
export function verificationState(
  s: Pick<Stay, "id" | "status" | "host_verified_at">,
  requests: readonly VerificationRequestLite[],
): VerificationState {
  if (s.host_verified_at) return { kind: "verified" };
  if (s.status !== "verified") return { kind: "not_live" };
  const latest = requests
    .filter((r) => r.listing_id === s.id)
    .reduce<VerificationRequestLite | null>((a, r) => (!a || r.created_at > a.created_at ? r : a), null);
  if (latest?.status === "pending") return { kind: "pending", since: latest.created_at };
  if (latest?.status === "rejected") return { kind: "rejected", reason: latest.reason };
  if (latest?.status === "revoked") return { kind: "revoked", reason: latest.reason };
  return { kind: "eligible" };
}

/* ─── Enquiry status, set by the host (P5.5) ─── */

export const ENQUIRY_STATUSES = {
  pending: "New",
  replied: "Replied",
  booked: "Booked",
  closed: "Didn't work out",
} as const;
export type EnquiryStatus = keyof typeof ENQUIRY_STATUSES;
export const isEnquiryStatus = (v: string): v is EnquiryStatus => Object.prototype.hasOwnProperty.call(ENQUIRY_STATUSES, v);
