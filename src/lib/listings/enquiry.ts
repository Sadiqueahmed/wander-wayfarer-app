/**
 * Enquiries (P5.3): the traveller calls or WhatsApps the host directly; we
 * build the message and the reference, and log it when they're signed in.
 */
import type { Stay } from "@/types/stay";
import { canContact, dialDigits } from "./stays";
import { toWhatsAppNumber, type RentalAgency } from "./rentals";

export type EnquiryChannel = "whatsapp" | "call";
export type EnquiryDriveMode = "self-drive" | "with-driver";

export interface EnquiryDetails {
  /** Check-in, or pickup for a rental (YYYY-MM-DD). */
  start?: string;
  /** Check-out, or return for a rental (YYYY-MM-DD). */
  end?: string;
  guests?: number;
  destination?: string;
  driveMode?: EnquiryDriveMode;
  note?: string;
}

const REF_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I to misread over the phone

/** "TW-7KQ2M9XA": what the traveller quotes and the host sees in the message. */
export function newReference(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return `TW-${Array.from(random(8), (b) => REF_CHARS[b % REF_CHARS.length]).join("")}`;
}

/** "2026-11-12" → "12 Nov 2026". */
export function formatEnquiryDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Whole nights between two YYYY-MM-DD dates, or null. */
export function nightsBetween(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const n = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Problems with the dates, for the form; null when fine (dates are optional). */
export function datesError(start?: string, end?: string, today = new Date().toISOString().slice(0, 10)): string | null {
  if (start && start < today) return "That date has passed.";
  if (start && end && end < start) return "The end date is before the start date.";
  return null;
}

/** The WhatsApp message, in plain words a host can answer quickly. */
export function enquiryMessage(listing: Pick<Stay, "name" | "listing_type">, d: EnquiryDetails = {}, reference?: string | null): string {
  const rental = listing.listing_type === "vehicle_rental";
  const lines = [
    rental
      ? `Hi ${listing.name}, I found you on Ridgeloom and would like to rent a vehicle.`
      : `Hi, I found ${listing.name} on Ridgeloom and would like to stay.`,
  ];
  const facts: string[] = [];
  const nights = nightsBetween(d.start, d.end);
  if (d.start) facts.push(`${rental ? "Pickup" : "Check-in"}: ${formatEnquiryDate(d.start)}`);
  if (d.end)
    facts.push(
      `${rental ? "Return" : "Check-out"}: ${formatEnquiryDate(d.end)}${!rental && nights ? ` (${nights} night${nights === 1 ? "" : "s"})` : ""}`,
    );
  if (d.guests) facts.push(`${rental ? "People" : "Guests"}: ${d.guests}`);
  if (d.destination?.trim()) facts.push(`Going to: ${d.destination.trim()}`);
  if (d.driveMode) facts.push(`Mode: ${d.driveMode === "with-driver" ? "With driver" : "Self-drive"}`);
  if (facts.length) lines.push("", ...facts);
  if (d.note?.trim()) lines.push("", d.note.trim());
  lines.push("", rental ? "Is a vehicle available?" : "Do you have a room free?");
  if (reference) lines.push(`(Ridgeloom ref ${reference})`);
  return lines.join("\n");
}

export const whatsappUrl = (number: string, text?: string): string =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** What contacting a listing needs. */
export type ContactableListing = Pick<Stay, "id" | "name" | "status" | "host_phone" | "host_whatsapp" | "listing_type">;

/** A rental agency card's data as a contactable listing (only verified agencies are loaded). */
export const agencyListing = (a: Pick<RentalAgency, "id" | "name" | "phone">): ContactableListing => ({
  id: a.id,
  name: a.name,
  status: "verified",
  host_phone: a.phone || null,
  host_whatsapp: null,
  listing_type: "vehicle_rental",
});

/** How to reach a listing: only verified ones show contact details. */
export function contactOf(s: Omit<ContactableListing, "id" | "name">): {
  phone: string | null;
  whatsapp: string | null;
} {
  if (!canContact(s)) return { phone: null, whatsapp: null };
  const phone = dialDigits(s.host_phone);
  // Agencies list one number; offer WhatsApp on it only when it's a mobile number.
  const whatsapp = s.host_whatsapp
    ? dialDigits(s.host_whatsapp)
    : s.listing_type === "vehicle_rental" && s.host_phone
      ? toWhatsAppNumber(s.host_phone)
      : null;
  return { phone, whatsapp };
}

/** The row we log; the database checks it again (RLS). */
export function enquiryRow(
  listing: Pick<Stay, "id" | "name">,
  userId: string,
  channel: EnquiryChannel,
  d: EnquiryDetails,
  reference: string,
) {
  return {
    user_id: userId,
    listing_id: listing.id,
    listing_name: listing.name.slice(0, 120),
    channel,
    reference,
    status: "pending",
    start_date: d.start || null,
    end_date: d.end || null,
    guests: d.guests ?? null,
    destination: d.destination?.trim().slice(0, 120) || null,
    drive_mode: d.driveMode ?? null,
    message: d.note?.trim().slice(0, 1000) || null,
  };
}
