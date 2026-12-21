/**
 * Permits (P4.3): what each Northeast state asks of visitors, and which
 * permits a trip needs. One source for the /permits wizard, the planner's
 * permit banner and the trip export.
 *
 * Facts are checked against the official portals; the state guides
 * (src/data/stateGuides.ts) carry the sources and the longer notes. When a
 * fact changes, change it in both and update CHECKED_ON there.
 */
import { E_FRRO, STATE_GUIDES, guideBySlug, guideForState, type StateGuide } from "@/data/stateGuides";
import type { TripDetails } from "@/lib/permitFit";

export interface PermitInfo {
  state: string;
  permitType: string;
  issuedBy: string;
  validFor: string;
  requirements: string[];
  officialLink: string;
  processingTime: string;
  cost: string;
  notes: string[];
  /** Longest stay the standard permit covers, when the portal publishes it. */
  maxDays?: number;
  /** Fee per person by trip length (ascending), only where the portal publishes amounts. */
  fees?: { upToDays: number; inr: number }[];
  /** What to do when the trip is longer than maxDays, if the portal says. */
  longerTrip?: string;
}

// Checked against the official portals on 2026-11-08; the state guides
// (src/data/stateGuides.ts, /explore/state/:slug) carry the sources.
export const PERMIT_DATA: Record<string, PermitInfo> = {
  "Arunachal Pradesh": {
    state: "Arunachal Pradesh",
    permitType: "Inner Line Permit (Tourist eILP)",
    issuedBy: "Government of Arunachal Pradesh",
    validFor: "Up to 14 days (provisional eILP up to 30 days)",
    requirements: [
      "Recent colour photo (35 × 45 mm)",
      "ID scan: Aadhaar, passport, voter ID, driving licence or ration card",
      "Mobile number for registration",
    ],
    officialLink: "https://eilp.arunachal.gov.in/",
    processingTime: "Online",
    cost: "₹300 (up to 3 days) / ₹500 (4–14 days)",
    maxDays: 14,
    fees: [
      { upToDays: 3, inr: 300 },
      { upToDays: 14, inr: 500 },
    ],
    longerTrip: "Apply for a provisional eILP instead (up to 30 days).",
    notes: [
      "Children under 14 don't need their own eILP but must travel with an adult.",
      "The fee isn't refunded once paid.",
      "Foreign nationals need a Protected Area Permit (PAP) through e-FRRO instead.",
      "Carry the permit with photo ID; it's checked at the entry gates.",
    ],
  },
  "Nagaland": {
    state: "Nagaland",
    permitType: "Inner Line Permit (ILP)",
    issuedBy: "Government of Nagaland",
    validFor: "30 days",
    requirements: ["Valid government-issued photo ID", "Recent photo", "Mobile number for registration"],
    officialLink: "https://ilp.nagaland.gov.in/",
    processingTime: "Online, often the same day",
    cost: "₹200 per person (domestic tourist)",
    maxDays: 30,
    fees: [{ upToDays: 30, inr: 200 }],
    notes: [
      "Also required in Dimapur, Chumoukedima and Niuland.",
      "Hornbill Festival week (1–10 December) brings a rush of applications. Apply early.",
      "Foreign tourists pay ₹500 and also need a Protected Area Permit.",
    ],
  },
  "Mizoram": {
    state: "Mizoram",
    permitType: "Inner Line Pass (Temporary ILP)",
    issuedBy: "Government of Mizoram",
    validFor: "Up to 15 days",
    maxDays: 15,
    requirements: ["Valid government-issued photo ID", "Recent photo"],
    officialLink: "https://ilp.mizoram.gov.in/",
    processingTime: "Online, or on arrival at Lengpui Airport",
    cost: "Shown when you apply",
    notes: [
      "Passes aren't issued at road check gates. Arriving by road via Vairengte or Bairabi, apply at the sub-divisional office or online first.",
      "Mizoram's Liaison Officers in Guwahati, Silchar, Shillong, Kolkata and New Delhi also issue it.",
    ],
  },
  "Manipur": {
    state: "Manipur",
    permitType: "Inner Line Permit (Temporary Permit)",
    issuedBy: "Government of Manipur",
    validFor: "Up to 30 days",
    maxDays: 30,
    longerTrip: "The Temporary Permit can't be renewed, so check the portal before you plan a longer stay.",
    requirements: ["Valid government-issued photo ID (Aadhaar gives the fastest approval)", "Mobile number for OTP"],
    officialLink: "https://manipurilponline.mn.gov.in/",
    processingTime: "Online",
    cost: "Shown when you apply",
    notes: [
      "The Temporary Permit can't be renewed.",
      "The UK government advises against all but essential travel to Manipur. Check the situation before you go.",
    ],
  },
  "Sikkim": {
    state: "Sikkim",
    permitType: "Protected-area permit (restricted areas only)",
    issuedBy: "Government of Sikkim, through registered tour operators",
    validFor: "Varies by area",
    requirements: ["Photo ID with your address", "Passport-size photos", "A Sikkim-registered tour operator to file it"],
    officialLink: "https://www.sikkimtourism.gov.in/",
    processingTime: "Apply at least a day ahead",
    cost: "Varies; changing in late 2026",
    notes: [
      "No permit is needed to enter Sikkim or for Gangtok, Pelling and most of the south and west.",
      "Tsomgo Lake, Nathu La, Zuluk and all of North Sikkim need a permit.",
      "Foreign nationals need a Restricted Area Permit (RAP) for Sikkim.",
    ],
  },
};

/** States on a route that need a permit, from its place names and addresses. */
export const detectPermitStates = (destinationNames: string[]): string[] => {
  const permitStates = Object.keys(PERMIT_DATA);
  const detected = new Set<string>();
  destinationNames.forEach((name) => {
    permitStates.forEach((state) => {
      if (name.toLowerCase().includes(state.toLowerCase())) {
        detected.add(state);
      }
    });
  });
  return Array.from(detected);
};

/* ---- what a trip needs ------------------------------------------- */

export type Traveller = "indian" | "foreign";

/** What foreign nationals need, by state (from each guide's foreigners note). */
const FOREIGN_PERMIT: Record<string, string> = {
  "Arunachal Pradesh": "Protected Area Permit (PAP)",
  Nagaland: "Nagaland ILP and a Protected Area Permit (PAP)",
  Manipur: "Protected Area Permit (PAP)",
  Mizoram: "Protected Area Permit (PAP), and registration with the police within 24 hours",
  Sikkim: "Restricted Area Permit (RAP)",
};

export interface PermitNeed {
  guide: StateGuide;
  /** permit: needed to enter. areas: only some areas. none: nothing to apply for. */
  need: "permit" | "areas" | "none";
  /** The permit's name, e.g. "Inner Line Permit (Tourist eILP)". */
  name?: string;
  /** Fee, validity, how to apply and what to have ready (Indian visitors). */
  info?: PermitInfo;
  /** Where to apply. */
  apply?: { label: string; url: string }[];
}

/** The permits for a set of states, in the order given. Unknown states are skipped. */
export function permitsFor(states: string[], traveller: Traveller): PermitNeed[] {
  const seen = new Set<string>();
  const out: PermitNeed[] = [];
  for (const state of states) {
    const guide = guideForState(state);
    if (!guide || seen.has(guide.state)) continue;
    seen.add(guide.state);

    if (traveller === "foreign") {
      const name = FOREIGN_PERMIT[guide.state];
      const apply = name ? [{ label: "Apply on e-FRRO", url: E_FRRO.url }] : undefined;
      if (name && guide.state === "Nagaland" && guide.permits.apply) apply!.unshift(guide.permits.apply);
      // Foreign nationals need their permit to enter at all, Sikkim included.
      out.push({ guide, need: name ? "permit" : "none", name, apply });
      continue;
    }

    const info = PERMIT_DATA[guide.state];
    const need = guide.permits.indians === "ilp" ? "permit" : guide.permits.indians;
    const apply = guide.permits.apply ? [guide.permits.apply] : info ? [{ label: "Official site", url: info.officialLink }] : undefined;
    out.push({ guide, need, name: info?.permitType, info: need === "none" ? undefined : info, apply: need === "none" ? undefined : apply });
  }
  return out;
}

/* ---- links into the wizard --------------------------------------- */

/** `/permits?states=arunachal-pradesh,nagaland` (the wizard, pre-filled), landing on `#hash`. */
export function permitsLink(states: string[], traveller?: Traveller, hash = "check", trip?: TripDetails): string {
  const slugs = states.map((s) => guideForState(s)?.slug).filter((s): s is string => !!s);
  const p = new URLSearchParams();
  if (slugs.length) p.set("states", slugs.join(","));
  if (traveller === "foreign") p.set("who", "foreign");
  // The trip's dates, days and riders (P11.8 B5d): fees, cover and reminders fit the real trip.
  if (trip?.from) p.set("from", trip.from);
  if (trip?.days) p.set("days", String(trip.days));
  if (trip?.riders) p.set("riders", String(trip.riders));
  if (trip?.tripId) p.set("trip", trip.tripId);
  const q = p.toString();
  return `/permits${q ? `?${q}` : ""}#${hash}`;
}

/** Read the wizard's state list back from `?states=` (slugs or names). */
export function readPermitStates(param: string | null): string[] {
  if (!param) return [];
  const states = param
    .split(",")
    .map((s) => s.trim())
    .map((s) => guideBySlug(s)?.state ?? guideForState(s)?.state)
    .filter((s): s is string => !!s);
  return [...new Set(states)];
}

/** The eight states, in guide order, for pickers. */
export const PERMIT_STATES = STATE_GUIDES.map((g) => g.state);
