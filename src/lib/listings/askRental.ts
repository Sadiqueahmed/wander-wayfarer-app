/**
 * Ask the agency (Rent a bike, S4): the WhatsApp message to a rental agency,
 * written from the rider's choices or their next trip. Pure; the sheet is
 * AskRentalSheet.
 */
import type { Trip } from "@/types";
import { shortDate } from "@/lib/listings/askHost";
import type { DriveMode, RentalVehicle } from "@/lib/listings/rentals";

export interface RentalAsk {
  /** Pickup, YYYY-MM-DD. */
  date?: string;
  days?: number;
  people?: number;
  vehicle: RentalVehicle;
  /** How many bikes or cars. */
  count?: number;
  drive: Exclude<DriveMode, "both">;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Whole days from start to end, both counted (3 Jan → 5 Jan is 3 days). */
export function tripDays(start?: string | null, end?: string | null): number | undefined {
  if (!start || !end) return undefined;
  const n = Math.round((Date.parse(`${end.slice(0, 10)}T00:00:00Z`) - Date.parse(`${start.slice(0, 10)}T00:00:00Z`)) / 86_400_000) + 1;
  return Number.isFinite(n) && n > 0 && n <= 60 ? n : undefined;
}

/** Where the sheet starts: the agency's own offer, then the rider's next trip when there is one. */
export function rentalStart(
  agency: { vehicles: RentalVehicle[]; driveMode: DriveMode },
  trip: Pick<Trip, "start_date" | "end_date" | "travelers"> | null,
): RentalAsk {
  const vehicle: RentalVehicle = agency.vehicles.includes("bike") ? "bike" : "car";
  const drive = agency.driveMode === "with_driver" ? "with_driver" : "self_drive";
  const people = trip && trip.travelers > 0 ? trip.travelers : undefined;
  return {
    vehicle,
    drive,
    date: trip?.start_date?.slice(0, 10) || undefined,
    days: trip ? tripDays(trip.start_date, trip.end_date) : undefined,
    people,
    // One bike each by default; a car for the group.
    count: people ? (vehicle === "bike" ? people : 1) : undefined,
  };
}

/** The message: what, how, when, then the questions riders need answered before they pay. */
export function askRentalMessage(a: RentalAsk, reference?: string | null): string {
  const what = a.count ? plural(a.count, a.vehicle) : `a ${a.vehicle}`;
  const how = a.drive === "with_driver" ? "with a driver" : "self-drive";
  const when = a.date ? `, from ${shortDate(a.date)}${a.days ? ` for ${plural(a.days, "day")}` : ""}` : a.days ? `, for ${plural(a.days, "day")}` : "";
  const who = a.people ? ` We're ${plural(a.people, "person", "people")}.` : "";
  const questions =
    a.vehicle === "bike"
      ? "Which bikes do you have, and what's the price a day? What deposit and papers do you need? Can we take it to Arunachal and other permit states?"
      : a.drive === "with_driver"
        ? "Which cars do you have, and what's the price a day? Are the driver's food and stay included? Can we go to Arunachal and other permit states?"
        : "Which cars do you have, and what's the price a day? What deposit and papers do you need? Can we take it to Arunachal and other permit states?";
  const lines = [`Hi! Found you on Ridgeloom. We'd like to rent ${what}, ${how}${when}.${who}`, questions];
  if (reference) lines.push(`(Ridgeloom ref ${reference})`);
  return lines.join("\n\n");
}
