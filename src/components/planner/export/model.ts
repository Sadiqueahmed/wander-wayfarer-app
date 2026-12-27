/**
 * Everything an export needs, worked out once: the PDF, the Word file and the
 * on-screen preview all read the same model.
 */
import { PERMIT_DATA, detectPermitStates, type PermitInfo } from '@/data/permits';
import { hoursMinutes, isHillRoute, ridingMinutes } from '@/lib/planner/ridingTime';
import { getStaticMapUrl } from '@/lib/mapbox/staticMap';
import { buildEmergencyContacts, type ContactGroup } from './exportData';
import { buildUnifiedDays } from './tripDays';
import { tripTitle } from '@/lib/planner/tripTitle';
import { effectiveMileage, effectiveTravelers } from '@/lib/planner/tripDefaults';
import { VEHICLE_LABELS, type VehicleKind } from '@/lib/route-intel/vehicle';
import type { TollEstimate } from '@/lib/route-intel/tolls';

export interface ExportTripData {
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budget: number;
  vehicleType: string;
  fuelType: string;
  mileage: number;
  fuelPrice: number;
}

export interface ExportInput {
  tripData: ExportTripData;
  waypoints: any[];
  routeData: any;
  dayPlans: any[];
  aiItinerary: any;
  aiBudget?: any;
  fuelCost: number;
  /** RR3b: the tolls on the route for this vehicle, when worked out. */
  tolls?: TollEstimate | null;
}

export interface BudgetRow {
  label: string;
  amount: number;
  /** A smaller line under the label, e.g. the toll plazas. */
  note?: string;
  /** Shown instead of the amount, e.g. "Free" for tolls on a bike. */
  shown?: string;
}

export interface ExportModel {
  title: string;
  desc: string;
  tripData: ExportTripData;
  routeData: any;
  validWps: any[];
  mapUrl: string | null;
  unifiedDays: ReturnType<typeof buildUnifiedDays>;
  durationText: string | null;
  aiBudget?: any;
  fuelCost: number;
  tolls: TollEstimate | null;
  /** Budget table rows, worked out once for the PDF, Word file and preview. */
  budgetRows: BudgetRow[];
  budgetTotal: number;
  /** The rider left mileage empty, so tripData.mileage is a typical value (R1.32). */
  mileageTypical: boolean;
  /** Permits for the permit states on the route (same data as the state guides). */
  permits: PermitInfo[];
  emergency: { groups: ContactGroup[]; detectedStates: string[] };
}

export function buildExportModel(input: ExportInput, edits: { title: string; desc: string }): ExportModel {
  const { tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost } = input;
  const tolls = input.tolls ?? null;
  const budgetRows = buildBudgetRows(aiBudget, fuelCost, tolls);
  const validWps = waypoints.filter((w: any) => w.lat !== 0 && w.lng !== 0);
  const names = waypoints.map((w: any) => `${w.name || ''} ${w.address || ''}`);
  return {
    title: edits.title || tripTitle(tripData.title ?? '', waypoints) || 'Trip Itinerary',
    desc: edits.desc || tripData.description,
    // Empty settings read as "not set", never as 0 (R1.32).
    tripData: {
      ...tripData,
      travelers: effectiveTravelers(tripData),
      mileage: effectiveMileage(tripData),
      vehicleType: VEHICLE_LABELS[tripData.vehicleType as VehicleKind] ?? (tripData.vehicleType || '—'),
    },
    routeData,
    validWps,
    mapUrl: getStaticMapUrl({ waypoints: validWps, width: 640, height: 320 }) || null,
    unifiedDays: buildUnifiedDays(dayPlans, aiItinerary, waypoints, routeData, tripData.startDate),
    // Riding time, as the planner shows it (hill buffer included).
    durationText: routeData.duration ? hoursMinutes(ridingMinutes(routeData.duration, isHillRoute(waypoints))) : null,
    aiBudget,
    fuelCost,
    tolls,
    budgetRows,
    budgetTotal: budgetRows.reduce((t, r) => t + r.amount, 0),
    mileageTypical: !(tripData.mileage > 0),
    permits: detectPermitStates(names).map((s) => PERMIT_DATA[s]),
    emergency: buildEmergencyContacts(waypoints),
  };
}

const AI_ROWS: [key: string, label: string][] = [
  ['accommodation', 'Stays'],
  ['food', 'Food'],
  ['activities', 'Activities'],
  ['permits', 'Permits'],
  ['miscellaneous', 'Other'],
];

/**
 * The budget table: the AI's stays, food and the rest when there is a
 * breakdown, then fuel and tolls from the route (the planner's own numbers,
 * so the AI's fuel guess and toll line are left out and nothing counts twice).
 */
export function buildBudgetRows(aiBudget: any, fuelCost: number, tolls: TollEstimate | null): BudgetRow[] {
  const rows: BudgetRow[] = [];
  const cats = aiBudget?.categories;
  if (cats && typeof cats === 'object' && !Array.isArray(cats)) {
    for (const [key, label] of AI_ROWS) {
      const total = Number(cats[key]?.total);
      if (total > 0) rows.push({ label, amount: Math.round(total) });
    }
  }
  if (fuelCost > 0) rows.push({ label: 'Fuel (estimated)', amount: Math.round(fuelCost) });
  if (tolls && tolls.count > 0) {
    const n = `${tolls.count} ${tolls.count === 1 ? 'plaza' : 'plazas'}`;
    const list = tolls.plazas
      .map((p) => (tolls.cls === 'free' ? p.name : `${p.name} ${p.known ? '' : '≈ '}₹${p.fee.toLocaleString('en-IN')}`))
      .join(', ');
    rows.push(
      tolls.cls === 'free'
        ? { label: `Tolls (no toll on a bike, ${n})`, amount: 0, shown: 'Free', note: list }
        : { label: `Tolls (estimated, ${n}, FASTag)`, amount: tolls.total, note: list },
    );
  }
  return rows;
}

/** A safe file name from the trip title. */
export const exportFileName = (title: string, ext: string) => `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.${ext}`;
