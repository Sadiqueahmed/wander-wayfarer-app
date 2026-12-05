/** Shared labels and colours for the permit page (R1.39): tiles, trip panel and pass cards. */
import type { PermitNeed, Traveller } from "@/data/permits";
import type { PermitRecord } from "@/hooks/usePermitTracker";
import type { TripDetails } from "@/lib/permitFit";

type Need = PermitNeed["need"];

export const NEED_LABEL: Record<Need, string> = {
  permit: "Permit needed",
  areas: "Some areas only",
  none: "No permit",
};

/** Short form for tiles and the legend. */
export const NEED_SHORT: Record<Need, string> = {
  permit: "Permit",
  areas: "Some areas",
  none: "No permit",
};

/** Tint (unpicked tile, pill) and solid (picked tile, card band) per need. */
export const NEED_TINT: Record<Need, string> = {
  permit: "bg-primary/10",
  areas: "bg-river/10",
  none: "bg-forest/10",
};
export const NEED_TEXT: Record<Need, string> = {
  permit: "text-primary",
  areas: "text-river",
  none: "text-forest",
};
export const NEED_SOLID: Record<Need, string> = {
  permit: "bg-primary text-primary-foreground",
  areas: "bg-river text-river-foreground",
  none: "bg-forest text-forest-foreground",
};
/** Dots on the dark trip panel: lighter shades so they stand out on espresso. */
export const NEED_DOT: Record<Need, string> = {
  permit: "bg-brand",
  areas: "bg-river-light",
  none: "bg-forest-light",
};

/** Legend squares: the same colours as a picked tile. */
export const NEED_SWATCH: Record<Need, string> = {
  permit: "bg-primary",
  areas: "bg-river",
  none: "bg-forest",
};

/**
 * One look for a tracked permit's status everywhere on the page: `tint` on
 * light surfaces (status controls), `chip` on the coloured card band, `dark`
 * on the trip panel.
 */
export const PERMIT_STATUS_STYLE: Record<PermitRecord["status"], { label: string; tint: string; chip: string; dark: string }> = {
  not_applied: { label: "Not applied", tint: "bg-muted text-muted-foreground", chip: "bg-card text-muted-foreground", dark: "bg-background/15 text-background" },
  applied: { label: "Applied", tint: "bg-brand/15 text-primary", chip: "bg-card text-primary", dark: "bg-brand text-espresso" },
  received: { label: "Got it", tint: "bg-safe/15 text-safe", chip: "bg-card text-safe", dark: "bg-safe text-white" },
  expired: { label: "Expired", tint: "bg-destructive/15 text-destructive", chip: "bg-card text-destructive", dark: "bg-destructive text-white" },
};

/** Cautions (season rush, trip too long, reminders): one amber treatment. */
export const WARN_BOX = "bg-travel-warning/10";
export const WARN_ICON = "text-travel-warning";

/** Short permit names for tiles and the trip panel. */
const SHORT_NAME: Record<Traveller, Record<string, string>> = {
  indian: {
    "Arunachal Pradesh": "eILP",
    Nagaland: "ILP",
    Mizoram: "ILP",
    Manipur: "ILP",
    Sikkim: "Protected-area permit",
  },
  foreign: {
    "Arunachal Pradesh": "PAP",
    Nagaland: "ILP + PAP",
    Manipur: "PAP",
    Mizoram: "PAP",
    Sikkim: "RAP",
  },
};

export const shortPermitName = (state: string, traveller: Traveller) => SHORT_NAME[traveller][state];

/** Where each state's card sits on the page. */
export const cardId = (slug: string) => `permit-${slug}`;

export const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/** The permit cards' section, for the trip bar to jump to. */
export const CARDS_ID = "permit-cards";

const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** "20 Dec · 6 days · 1 rider", leaving out what isn't set. */
export function tripLine(trip: TripDetails): string {
  return [
    trip.from && shortDay(trip.from),
    trip.days && `${trip.days} day${trip.days === 1 ? "" : "s"}`,
    trip.riders && `${trip.riders} rider${trip.riders === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
