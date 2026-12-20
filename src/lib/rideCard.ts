/**
 * The live ride card (N4): what the app's ongoing "sharing your location"
 * notification says during a live ride, so a rider can glance at it on the
 * lock screen or over Google Maps without opening the app.
 *
 * Only facts the app already shows in Ride Mode: km to go on the route, how
 * many are riding, the next regroup point, the next fuel (or "last fuel"),
 * and the group's alerts. No ETA: in the hills it would jump around and
 * mislead. A danger alert (an SOS, a rider far behind) takes the title.
 *
 * Built here as plain text; the native service (RideLocationService) only
 * draws it. Numbers are rounded so the card changes a few times a minute at
 * most, not on every GPS fix.
 */
import type { GroupAlert } from "@/lib/liveRide";

export interface RideCardInput {
  rideTitle: string;
  riders: number;
  /** Km left on the route; null when there's no route or the rider is off it. */
  kmLeft: number | null;
  /** The route's length, for the progress bar; null without a route. */
  totalKm: number | null;
  nextStop: { name: string; km: number } | null;
  /** Most serious first (groupAlerts). */
  alerts: readonly GroupAlert[];
  fuel: RideCardFuel | null;
}

export type RideCardFuel =
  /** The next pump ahead, `last` when it's the last one for `gapKm`. */
  | { type: "next"; name: string; km: number; lastForKm: number | null }
  /** In a stretch with no fuel: `remainingKm` to the next pump or the end. */
  | { type: "gap"; remainingKm: number };

export interface RideCard {
  title: string;
  /** The one line shown when the card is collapsed. */
  text: string;
  /** Every line, shown when it's expanded (text first). */
  lines: string[];
  /** The status-bar chip on Android 16 (a few characters), or null. */
  chip: string | null;
  /** Along the route, in tenths of a km; null without a route. */
  progress: { value: number; max: number } | null;
  /** A danger alert is on the card (drawn in the alert colour). */
  urgent: boolean;
}

export const kmText = (km: number) =>
  km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;

/** For the chip: whole km, or "<1 km". */
const chipKm = (km: number) => (km < 1 ? "<1 km" : `${Math.round(km)} km`);

export function fuelLine(fuel: RideCardFuel): string {
  if (fuel.type === "gap") return `No fuel for about ${Math.round(fuel.remainingKm)} km`;
  if (fuel.lastForKm !== null) return `Last fuel for ${Math.round(fuel.lastForKm)} km: ${fuel.name}, ${kmText(fuel.km)}`;
  return `Next fuel ${kmText(fuel.km)} · ${fuel.name}`;
}

export function rideCard(i: RideCardInput): RideCard {
  const danger = i.alerts.filter((a) => a.tone === "danger");
  const urgent = danger.length > 0;
  const title = urgent ? danger[0].text : i.rideTitle;

  const riders = `${i.riders} rider${i.riders === 1 ? "" : "s"}`;
  const left = i.kmLeft === null ? null : i.kmLeft < 1 ? "Almost there" : `${kmText(i.kmLeft)} to go`;
  const summary = [left, riders].filter(Boolean).join(" · ");
  const stop = i.nextStop ? `Regroup at ${i.nextStop.name} in ${kmText(i.nextStop.km)}` : null;
  const fuel = i.fuel ? fuelLine(i.fuel) : null;
  // The alerts not already in the title, at most two, so the card stays short.
  const others = i.alerts.filter((a) => !(urgent && a === danger[0])).slice(0, 2).map((a) => a.text);

  // Collapsed, one line: a fuel warning beats the summary, since it needs doing now.
  const fuelUrgent = i.fuel?.type === "gap" || (i.fuel?.type === "next" && i.fuel.lastForKm !== null);
  const text = (fuelUrgent && fuel) || summary;
  const lines = [text, ...[summary, stop, fuel, ...others].filter((l): l is string => Boolean(l) && l !== text)];
  if (urgent) lines.push(i.rideTitle);

  const chip = urgent ? "Alert" : i.kmLeft !== null ? chipKm(i.kmLeft) : i.nextStop ? chipKm(i.nextStop.km) : null;
  const progress =
    i.totalKm && i.totalKm > 0 && i.kmLeft !== null
      ? { max: Math.round(i.totalKm * 10), value: Math.round(Math.max(0, i.totalKm - i.kmLeft) * 10) }
      : null;

  return { title, text, lines, chip, progress, urgent };
}

/** Same words on the card: no need to redraw it. */
export const sameCard = (a: RideCard | null, b: RideCard) =>
  Boolean(a) && a!.title === b.title && a!.lines.join("\n") === b.lines.join("\n") && a!.chip === b.chip && a!.urgent === b.urgent;
