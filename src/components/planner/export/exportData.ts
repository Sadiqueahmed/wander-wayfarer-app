/**
 * Fixed content for trip exports: colours, item labels, travel tips and
 * emergency numbers grouped by the states a route passes through.
 */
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

const ALL_INDIA_CONTACTS = [
  { name: 'Police', number: '100' },
  { name: 'Ambulance', number: '108' },
  { name: 'Fire', number: '101' },
  { name: 'Women Helpline', number: '1091' },
  { name: 'Tourist Helpline', number: '1363' },
  { name: 'Road Accident', number: '1073' },
];

const NE_COMMON_CONTACTS = [
  { name: 'BRO (Border Roads)', number: '1800-118-767' },
  { name: 'NHAI Helpline', number: '1033' },
];

const STATE_CONTACTS: Record<string, { name: string; number: string }[]> = {
  'Assam': [
    { name: 'Assam Police Control', number: '0361-2540138' },
    { name: 'GMCH Guwahati', number: '0361-2529457' },
    { name: 'Assam Tourism', number: '0361-2737833' },
    { name: 'Disaster Helpline', number: '1070' },
  ],
  'Meghalaya': [
    { name: 'Meghalaya Police', number: '0364-2224105' },
    { name: 'NEIGRIHMS Shillong', number: '0364-2538043' },
    { name: 'Meghalaya Tourism', number: '0364-2226054' },
  ],
  'Arunachal Pradesh': [
    { name: 'AP Police Control', number: '0360-2212110' },
    { name: 'Itanagar Hospital', number: '0360-2212546' },
    { name: 'AP Tourism', number: '0360-2217045' },
    { name: 'ITBP Helpline', number: '0360-2292100' },
    { name: 'BRO Road Helpline', number: '1800-180-3478' },
  ],
  'Nagaland': [
    { name: 'Nagaland Police', number: '0370-2243013' },
    { name: 'Kohima Hospital', number: '0370-2290172' },
    { name: 'Nagaland Tourism', number: '0370-2221382' },
  ],
  'Mizoram': [
    { name: 'Mizoram Police', number: '0389-2322429' },
    { name: 'Civil Hospital Aizawl', number: '0389-2342273' },
    { name: 'Mizoram Tourism', number: '0389-2341443' },
  ],
  'Manipur': [
    { name: 'Manipur Police', number: '0385-2450199' },
    { name: 'RIMS Imphal', number: '0385-2414654' },
    { name: 'Manipur Tourism', number: '0385-2452069' },
  ],
  'Tripura': [
    { name: 'Tripura Police', number: '0381-2324059' },
    { name: 'GBP Hospital Agartala', number: '0381-2312346' },
    { name: 'Tripura Tourism', number: '0381-2225930' },
  ],
  'Sikkim': [
    { name: 'Sikkim Police', number: '0359-2202110' },
    { name: 'STNM Hospital Gangtok', number: '0359-2222059' },
    { name: 'Sikkim Tourism', number: '0359-2222634' },
    { name: 'Nathu La Border Check', number: '0359-2203100' },
  ],
  'West Bengal': [
    { name: 'Kolkata Police', number: '033-22143230' },
    { name: 'Siliguri Hospital', number: '0353-2432101' },
    { name: 'WB Tourism', number: '033-22485917' },
  ],
};

const NE_STATE_NAMES = Object.keys(STATE_CONTACTS);

/** Detect NE states from waypoint names/addresses */
function detectRouteStates(waypoints: any[]): string[] {
  const text = waypoints
    .map((w: any) => `${w.name || ''} ${w.address || ''}`)
    .join(' ')
    .toLowerCase();
  return NE_STATE_NAMES.filter((s) => text.includes(s.toLowerCase()));
}

export type ContactGroup = { region: string; contacts: { name: string; number: string }[] };

/** Build dynamic emergency contacts based on detected states */
export function buildEmergencyContacts(waypoints: any[]): { groups: ContactGroup[]; detectedStates: string[] } {
  const detected = detectRouteStates(waypoints);
  const groups: ContactGroup[] = [
    { region: 'All India', contacts: ALL_INDIA_CONTACTS },
  ];

  if (detected.length > 0) {
    groups.push({ region: 'NE India — Common', contacts: NE_COMMON_CONTACTS });
    detected.forEach((state) => {
      if (STATE_CONTACTS[state]) {
        groups.push({ region: state, contacts: STATE_CONTACTS[state] });
      }
    });
  } else {
    // If no NE states detected, show NE common + all state contacts as fallback
    groups.push({
      region: 'Northeast India',
      contacts: [
        ...NE_COMMON_CONTACTS,
        { name: 'Assam Police', number: '0361-2540138' },
        { name: 'Meghalaya Police', number: '0364-2224105' },
        { name: 'Arunachal Police', number: '0360-2212110' },
        { name: 'Nagaland Police', number: '0370-2243013' },
      ],
    });
  }

  return { groups, detectedStates: detected };
}
