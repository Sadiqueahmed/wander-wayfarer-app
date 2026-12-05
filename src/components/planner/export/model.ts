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
  /** The rider left mileage empty, so tripData.mileage is a typical value (R1.32). */
  mileageTypical: boolean;
  /** Permits for the permit states on the route (same data as the state guides). */
  permits: PermitInfo[];
  emergency: { groups: ContactGroup[]; detectedStates: string[] };
}

export function buildExportModel(input: ExportInput, edits: { title: string; desc: string }): ExportModel {
  const { tripData, waypoints, routeData, dayPlans, aiItinerary, aiBudget, fuelCost } = input;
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
    unifiedDays: buildUnifiedDays(dayPlans, aiItinerary, waypoints, routeData),
    // Riding time, as the planner shows it (hill buffer included).
    durationText: routeData.duration ? hoursMinutes(ridingMinutes(routeData.duration, isHillRoute(waypoints))) : null,
    aiBudget,
    fuelCost,
    mileageTypical: !(tripData.mileage > 0),
    permits: detectPermitStates(names).map((s) => PERMIT_DATA[s]),
    emergency: buildEmergencyContacts(waypoints),
  };
}

/** A safe file name from the trip title. */
export const exportFileName = (title: string, ext: string) => `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_itinerary.${ext}`;
