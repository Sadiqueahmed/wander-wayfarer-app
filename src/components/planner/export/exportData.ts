/**
 * Fixed content for trip exports: colours, item labels, travel tips
 * and the national emergency numbers.
 */
import { PRINTED_EMERGENCY_NUMBERS } from '@/lib/sos';

export const BRAND = { green: [34, 120, 69], lightGreen: [230, 245, 235], dark: [30, 30, 30], muted: [120, 120, 120], divider: [210, 210, 210], amber: [255, 152, 0], red: [220, 50, 50], white: [255, 255, 255] } as const;

export const fmt = (n: number | undefined | null) => n ? `₹${n.toLocaleString('en-IN')}` : '—';

export const ITEM_META: Record<string, { label: string; pdfColor: readonly [number, number, number] }> = {
  leg:     { label: 'Drive',        pdfColor: [59, 130, 246] },
  poi:     { label: 'Point of Interest', pdfColor: [34, 120, 69] },
  lodging: { label: 'Stay / Hotel',  pdfColor: [147, 51, 234] },
  photo:   { label: 'Photo Spot',    pdfColor: [236, 72, 153] },
  note:    { label: 'Note',          pdfColor: [120, 120, 120] },
  fuel:    { label: 'Fuel Station',   pdfColor: [245, 158, 11] },
  food:    { label: 'Food / Restaurant', pdfColor: [249, 115, 22] },
  rest:    { label: 'Rest Stop',      pdfColor: [139, 92, 42] },
};

export const TRAVEL_TIPS = [
  { text: 'Keep scanned copies of ID, driving licence & vehicle registration.' },
  { text: 'Hill routes consume more fuel — plan refuelling every 80–100 km.' },
  { text: 'Carry cash for remote stretches without ATMs or card machines.' },
  { text: 'Check road conditions before mountain passes, especially in monsoon.' },
  { text: 'Respect local customs — dress modestly near religious/tribal areas.' },
  { text: 'Download offline maps — network is sparse in NE India interior.' },
  { text: 'Carry a first-aid kit and any prescribed medications.' },
  { text: 'Pack warm layers for high-altitude passes (Sela, Bumla, Nathu La).' },
];

/** States a route can pass through, for the export's permit and contact notes. */
const NE_STATE_NAMES = [
  'Assam',
  'Meghalaya',
  'Arunachal Pradesh',
  'Nagaland',
  'Manipur',
  'Mizoram',
  'Tripura',
  'Sikkim',
  'West Bengal',
];

/** Detect NE states from waypoint names/addresses */
function detectRouteStates(waypoints: any[]): string[] {
  const text = waypoints
    .map((w: any) => `${w.name || ''} ${w.address || ''}`)
    .join(' ')
    .toLowerCase();
  return NE_STATE_NAMES.filter((s) => text.includes(s.toLowerCase()));
}

export type ContactGroup = { region: string; contacts: { name: string; number: string }[] };

/**
 * Emergency numbers for exports. Only national numbers: the state police,
 * hospital and tourism numbers that used to be here were never checked, and
 * two copies of them in the code disagreed (P7.3).
 */
export function buildEmergencyContacts(waypoints: any[]): { groups: ContactGroup[]; detectedStates: string[] } {
  return {
    groups: [
      {
        region: 'All of India (112 works on any network)',
        contacts: PRINTED_EMERGENCY_NUMBERS.map(({ label, number }) => ({ name: label, number })),
      },
    ],
    detectedStates: detectRouteStates(waypoints),
  };
}
