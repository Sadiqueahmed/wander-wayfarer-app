/**
 * Festival calendar helpers (P3.4): links, month grouping, honest date labels
 * and an .ics file so riders can put a festival in their own calendar.
 */
import type { DateStatus, NortheastEvent } from "@/types/event";
import { MONTH_NAMES } from "@/lib/places";
import { planLink } from "@/lib/planner/prefill";
import { creditAt, creditText, type PhotoCreditInfo } from "@/data/placePhotos";
import type { LightboxImage } from "@/components/ui/image-lightbox";

/**
 * A festival's photo with its credit, or null. A photo without a readable
 * credit is not shown: CC photos need their attribution, and the database
 * refuses a photo without one (20261208120000_festival_photo_credit.sql).
 */
export function festivalPhoto(
  e: Pick<NortheastEvent, "name" | "image_url" | "image_credit">,
): { src: string; alt: string; credit: PhotoCreditInfo } | null {
  const src = e.image_url?.trim();
  const credit = creditAt([e.image_credit], 0);
  if (!src || !credit) return null;
  return { src, alt: e.name, credit };
}

/** One photo in a festival's gallery or crafts strip, with what it shows and its credit. */
export interface FestivalImage {
  src: string;
  alt: string;
  caption: string;
  credit: PhotoCreditInfo;
}

/**
 * Reads a northeast_events.gallery / .crafts value (jsonb, untyped): an array
 * of {src, caption, credit}. Entries without a source or a readable credit
 * are dropped, so no photo shows uncredited.
 */
export function festivalImages(value: unknown, festivalName: string): FestivalImage[] {
  if (!Array.isArray(value)) return [];
  const out: FestivalImage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { src, caption, credit } = item as { src?: unknown; caption?: unknown; credit?: unknown };
    const info = creditAt([credit], 0);
    if (typeof src !== "string" || !src.trim() || !info) continue;
    const text = typeof caption === "string" ? caption.trim() : "";
    out.push({ src: src.trim(), alt: text || festivalName, caption: text, credit: info });
  }
  return out;
}

/** Festival images for the full-screen viewer: what each shows, then its credit. */
export const toLightbox = (images: FestivalImage[]): LightboxImage[] =>
  images.map((i) => ({ src: i.src, alt: i.alt, caption: [i.caption, creditText(i.credit)].filter(Boolean).join(" · ") }));

/** The festival page's photos: its gallery, else its single photo, else none. */
export function festivalGallery(e: Pick<NortheastEvent, "name" | "image_url" | "image_credit" | "gallery">): FestivalImage[] {
  const gallery = festivalImages(e.gallery, e.name);
  if (gallery.length > 0) return gallery;
  const photo = festivalPhoto(e);
  return photo ? [{ ...photo, caption: "" }] : [];
}

/** What's made and sold at the festival (crafts & market), with credits. */
export const festivalCrafts = (e: Pick<NortheastEvent, "name" | "crafts">): FestivalImage[] => festivalImages(e.crafts, e.name);

export const festivalPath = (e: Pick<NortheastEvent, "slug">) => `/festivals/${e.slug}`;

/** The planner, pointed at the town you'd base yourself in, for the festival's dates. */
export const planAroundHref = (
  e: Pick<NortheastEvent, "plan_destination"> & Partial<Pick<NortheastEvent, "name" | "latitude" | "longitude" | "start_date" | "end_date">>,
) =>
  planLink({
    to: e.plan_destination,
    lat: e.latitude,
    lng: e.longitude,
    startDate: e.start_date,
    endDate: e.end_date,
    title: e.name ? `${e.name} trip` : undefined,
  });

/** How far to trust the dates, in plain words. */
export const DATE_STATUS_LABEL: Record<DateStatus, string> = {
  confirmed: "Dates confirmed",
  fixed_annual: "Same dates every year",
  expected: "Usual dates, not yet confirmed",
};

/** Label for a stored date_status (the column is plain text). */
export const dateStatusLabel = (status: string): string =>
  DATE_STATUS_LABEL[status as DateStatus] ?? "Dates not confirmed";

export interface FestivalMonth {
  /** "2026-11" */
  key: string;
  /** "November 2026" */
  label: string;
  events: NortheastEvent[];
}

/** Groups festivals by the month they start in, in date order. */
export function groupByMonth(events: readonly NortheastEvent[]): FestivalMonth[] {
  const months = new Map<string, FestivalMonth>();
  for (const e of [...events].sort((a, b) => a.start_date.localeCompare(b.start_date) || a.name.localeCompare(b.name))) {
    const key = e.start_date.slice(0, 7);
    let month = months.get(key);
    if (!month) {
      const [y, m] = key.split("-").map(Number);
      month = { key, label: `${MONTH_NAMES[m - 1]} ${y}`, events: [] };
      months.set(key, month);
    }
    month.events.push(e);
  }
  return [...months.values()];
}

/** How many days a festival runs, counting both ends. */
export function festivalDays(e: Pick<NortheastEvent, "start_date" | "end_date">): number {
  return Math.round((Date.parse(e.end_date) - Date.parse(e.start_date)) / 86_400_000) + 1;
}

/** Another live or upcoming edition of the same festival, for a page whose edition is over. */
export function nextEditionOf(e: NortheastEvent, upcoming: readonly NortheastEvent[]): NortheastEvent | null {
  return upcoming.find((o) => o.id !== e.id && o.name === e.name && o.start_date > e.end_date) ?? null;
}

const icsDate = (d: string) => d.replace(/-/g, "");
const addDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
/** RFC 5545 text: escape \ ; , and newlines. */
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** RFC 5545 lines are at most 75 octets; longer ones continue on a line starting with a space. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > 75) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

/** A one-event calendar file. All-day: DTEND is the day after the last day. */
export function festivalIcs(e: NortheastEvent, pageUrl: string, now: Date = new Date()): string {
  const notes = [
    e.summary,
    e.date_status === "expected" ? "These are the usual dates; this year's haven't been announced yet." : null,
    e.travel_notes,
    pageUrl,
  ]
    .filter(Boolean)
    .join("\n\n");
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ridgeloom//Festival calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    // Keeps the old name (TripWeave) so re-imported events update instead of duplicating.
    `UID:${e.slug}@tripweave`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(e.start_date)}`,
    `DTEND;VALUE=DATE:${icsDate(addDay(e.end_date))}`,
    `SUMMARY:${icsText(e.date_status === "expected" ? `${e.name} (usual dates)` : e.name)}`,
    `LOCATION:${icsText(`${e.venue}, ${e.state}`)}`,
    `DESCRIPTION:${icsText(notes)}`,
    `URL:${pageUrl}`,
    ...(e.latitude != null && e.longitude != null ? [`GEO:${e.latitude};${e.longitude}`] : []),
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n");
}
