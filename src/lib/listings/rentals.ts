/**
 * Vehicle rentals as listings (P5.1). They used to be a hard-coded list in
 * components/planner/rental-data.ts; now they are `stays` rows with
 * listing_type 'vehicle_rental'.
 */
import type { Stay } from "@/types/stay";

export type RentalVehicle = "car" | "bike";
export type DriveMode = "self_drive" | "with_driver" | "both";

export interface RentalAgency {
  id: string;
  name: string;
  /** Town (the listing's village). */
  town: string;
  state: string;
  address: string;
  /** As listed, e.g. "084538 26474". Empty when unknown. */
  phone: string;
  hours: string;
  description: string;
  vehicles: RentalVehicle[];
  driveMode: DriveMode;
}

const DRIVE_MODES: readonly DriveMode[] = ["self_drive", "with_driver", "both"];

export function toRentalAgency(row: Stay): RentalAgency | null {
  if (row.listing_type !== "vehicle_rental") return null;
  const vehicles = (row.vehicles ?? []).filter((v): v is RentalVehicle => v === "car" || v === "bike");
  const driveMode = DRIVE_MODES.find((m) => m === row.drive_mode);
  if (!vehicles.length || !driveMode) return null;
  return {
    id: row.id,
    name: row.name,
    town: row.village,
    state: row.state,
    address: row.address ?? row.village,
    phone: row.host_phone ?? "",
    hours: row.hours ?? "",
    description: row.description ?? "",
    vehicles,
    driveMode,
  };
}

export const vehiclesLabel = (v: RentalVehicle[]) =>
  v.length > 1 ? "Cars & bikes" : v[0] === "bike" ? "Bikes" : "Cars";

export const DRIVE_MODE_LABELS: Record<DriveMode, string> = {
  self_drive: "Self-drive",
  with_driver: "With driver",
  both: "Self-drive or with driver",
};

export type VehicleFilter = "all" | RentalVehicle;

/** Agencies matching the rider's choices. "both" drive mode matches either. */
export function filterRentals(
  list: RentalAgency[],
  f: { vehicle: VehicleFilter; withDriver: boolean; state: string; query: string },
): RentalAgency[] {
  const want: DriveMode = f.withDriver ? "with_driver" : "self_drive";
  const q = f.query.trim().toLowerCase();
  return list.filter(
    (a) =>
      (f.vehicle === "all" || a.vehicles.includes(f.vehicle)) &&
      (a.driveMode === "both" || a.driveMode === want) &&
      (f.state === "all" || a.state === f.state) &&
      (!q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q) || a.town.toLowerCase().includes(q)),
  );
}

/** "084538 26474" → "918453826474" for wa.me links; null if it isn't a 10-digit Indian mobile number. */
export function toWhatsAppNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "").replace(/^91(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null;
}
