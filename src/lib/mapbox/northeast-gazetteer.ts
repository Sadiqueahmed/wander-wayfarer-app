/**
 * Northeast India Local Gazetteer — Dual-Name Resolution & Hidden Gem Search
 *
 * The Mapbox geocoder often fails on local Northeast Indian names, alternate
 * spellings, and high-altitude passes. This gazetteer provides:
 *
 * 1. Dual-name aliases (Cherrapunji ⇄ Sohra, Dawki ⇄ Shnongpdeng)
 * 2. High-altitude passes with elevation metadata
 * 3. Remote valleys, border crossings, and adventure destinations
 * 4. 2-keystroke instant matching for priority locations
 *
 * Results from this gazetteer are merged with Mapbox API results,
 * with local entries ranked first for Northeast relevance.
 */

import type { GeocodeResult } from './geocoding';

// ─── Types ───────────────────────────────────────────────────────────

export interface GazetteerEntry {
  /** Canonical name used as primary display */
  name: string;
  /** Full descriptive address */
  address: string;
  /** Latitude */
  lat: number;
  /** Longitude */
  lng: number;
  /** State in Northeast India */
  state: string;
  /** Altitude in feet (if applicable) */
  altitude?: number;
  /** All searchable aliases (lowercase, without diacritics) */
  aliases: string[];
  /** Type of location for icon rendering */
  type: 'pass' | 'valley' | 'town' | 'waterfall' | 'lake' | 'border' | 'campsite' | 'monastery' | 'bridge' | 'village';
  /** Whether ILP/PAP is required */
  permitRequired?: 'ILP' | 'PAP' | 'RAP' | false;
  /** Short contextual note */
  note?: string;
}

// ─── The Gazetteer Database ──────────────────────────────────────────

export const NORTHEAST_GAZETTEER: GazetteerEntry[] = [
  // ── Meghalaya ──
  {
    name: 'Cherrapunji (Sohra)',
    address: 'Sohra, East Khasi Hills, Meghalaya',
    lat: 25.2800, lng: 91.7200,
    state: 'Meghalaya',
    aliases: ['cherrapunji', 'sohra', 'cherrapunjee', 'chirrapunjee', 'cherrapungi'],
    type: 'town',
    altitude: 4600,
    permitRequired: false,
    note: 'Wettest place on earth. Root bridges, waterfalls, limestone caves.',
  },
  {
    name: 'Mawlynnong',
    address: 'Mawlynnong, East Khasi Hills, Meghalaya',
    lat: 25.2020, lng: 91.9160,
    state: 'Meghalaya',
    aliases: ['mawlynnong', 'mawlinnong', 'cleanest village', 'asia cleanest village'],
    type: 'village',
    permitRequired: false,
    note: 'Asia\'s Cleanest Village. Living root bridges at nearby Riwai.',
  },
  {
    name: 'Dawki (Shnongpdeng)',
    address: 'Dawki, West Jaintia Hills, Meghalaya',
    lat: 25.1833, lng: 92.0167,
    state: 'Meghalaya',
    aliases: ['dawki', 'shnongpdeng', 'umngot river', 'crystal clear river', 'dawki river'],
    type: 'town',
    permitRequired: false,
    note: 'Crystal-clear Umngot River. Camping, kayaking, Indo-Bangladesh border.',
  },
  {
    name: 'Nongriat (Double Decker Root Bridge)',
    address: 'Nongriat, East Khasi Hills, Meghalaya',
    lat: 25.2640, lng: 91.7320,
    state: 'Meghalaya',
    aliases: ['nongriat', 'double decker root bridge', 'living root bridge', 'double root bridge'],
    type: 'bridge',
    permitRequired: false,
    note: '3,500-step trek down to the iconic double-decker living root bridge.',
  },
  {
    name: 'Mawphlang Sacred Forest',
    address: 'Mawphlang, East Khasi Hills, Meghalaya',
    lat: 25.4500, lng: 91.7500,
    state: 'Meghalaya',
    aliases: ['mawphlang', 'sacred forest', 'mawphlang sacred grove', 'sacred grove'],
    type: 'town',
    altitude: 6100,
    permitRequired: false,
    note: 'Ancient sacred grove protected by Khasi tradition for centuries.',
  },
  {
    name: 'Laitlum Canyons',
    address: 'Laitlum, East Khasi Hills, Meghalaya',
    lat: 25.4167, lng: 91.8667,
    state: 'Meghalaya',
    aliases: ['laitlum', 'laitlum canyon', 'laitlum canyons', 'laitlum gorge', 'end of the world'],
    type: 'valley',
    altitude: 5500,
    permitRequired: false,
    note: '"End of the world" canyon viewpoint, epic for motorcycle sunrise rides.',
  },

  // ── Arunachal Pradesh (ILP Required) ──
  {
    name: 'Tawang',
    address: 'Tawang, Tawang District, Arunachal Pradesh',
    lat: 27.5861, lng: 91.8596,
    state: 'Arunachal Pradesh',
    aliases: ['tawang', 'tawang monastery', 'tawang town'],
    type: 'monastery',
    altitude: 10000,
    permitRequired: 'ILP',
    note: 'Largest Buddhist monastery in India. Sela Pass route.',
  },
  {
    name: 'Sela Pass',
    address: 'Sela Pass, West Kameng, Arunachal Pradesh',
    lat: 27.5000, lng: 92.1000,
    state: 'Arunachal Pradesh',
    aliases: ['sela pass', 'sela', 'se la', 'se la pass', 'sela top'],
    type: 'pass',
    altitude: 13700,
    permitRequired: 'ILP',
    note: '13,700 ft. One of the highest motorable passes. Snow Nov–Apr.',
  },
  {
    name: 'Bum La Pass',
    address: 'Bum La, Tawang, Arunachal Pradesh (Indo-China Border)',
    lat: 27.7333, lng: 91.7500,
    state: 'Arunachal Pradesh',
    aliases: ['bum la', 'bum la pass', 'bumla', 'bumla pass', 'china border tawang'],
    type: 'border',
    altitude: 15200,
    permitRequired: 'ILP',
    note: '15,200 ft. Indo-China border. Military area — special army permit required.',
  },
  {
    name: 'Bomdila',
    address: 'Bomdila, West Kameng, Arunachal Pradesh',
    lat: 27.2649, lng: 92.4243,
    state: 'Arunachal Pradesh',
    aliases: ['bomdila', 'bomdi la'],
    type: 'town',
    altitude: 8500,
    permitRequired: 'ILP',
    note: 'Gateway to Tawang. Last reliable fuel pump before Sela Pass.',
  },
  {
    name: 'Ziro Valley',
    address: 'Ziro, Lower Subansiri, Arunachal Pradesh',
    lat: 27.5330, lng: 93.8310,
    state: 'Arunachal Pradesh',
    aliases: ['ziro', 'ziro valley', 'ziro festival', 'ziro music festival', 'apatani'],
    type: 'valley',
    altitude: 5700,
    permitRequired: 'ILP',
    note: 'On the UNESCO tentative list. Apatani tribal heartland. Ziro Music Festival.',
  },
  {
    name: 'Dong Valley',
    address: 'Dong, Anjaw District, Arunachal Pradesh',
    lat: 28.1720, lng: 97.0370,
    state: 'Arunachal Pradesh',
    aliases: ['dong', 'dong valley', 'first sunrise', 'indias first sunrise', 'dong village'],
    type: 'valley',
    altitude: 1240,
    permitRequired: 'ILP',
    note: 'First place in India to see sunrise. Extremely remote.',
  },
  {
    name: 'Walong',
    address: 'Walong, Anjaw District, Arunachal Pradesh',
    lat: 28.1306, lng: 97.0219,
    state: 'Arunachal Pradesh',
    aliases: ['walong', 'walong town'],
    type: 'town',
    altitude: 1094,
    permitRequired: 'ILP',
    note: 'The base for Dong, 7 km away. Few rooms; book ahead around New Year.',
  },
  {
    name: 'Sangti Valley',
    address: 'Sangti, West Kameng, Arunachal Pradesh',
    lat: 27.3500, lng: 92.3667,
    state: 'Arunachal Pradesh',
    aliases: ['sangti', 'sangti valley'],
    type: 'valley',
    altitude: 5500,
    permitRequired: 'ILP',
    note: 'Hidden valley near Dirang. Black-necked crane winter habitat.',
  },
  {
    name: 'Menchukha',
    address: 'Menchukha, Shi-Yomi District, Arunachal Pradesh',
    lat: 28.5917, lng: 94.1361,
    state: 'Arunachal Pradesh',
    aliases: ['menchukha', 'mechuka', 'menchuka'],
    type: 'valley',
    altitude: 6000,
    permitRequired: 'ILP',
    note: 'Hidden Shangri-La. Memba tribe. Near Indo-China border.',
  },
  {
    name: 'Anini',
    address: 'Anini, Dibang Valley, Arunachal Pradesh',
    lat: 28.8000, lng: 95.8833,
    state: 'Arunachal Pradesh',
    aliases: ['anini', 'anini town', 'dibang valley'],
    type: 'town',
    altitude: 5300,
    permitRequired: 'ILP',
    note: 'One of India\'s most remote district HQs. Gateway to Dibang Valley.',
  },
  {
    name: 'Bhalukpong',
    address: 'Bhalukpong, West Kameng, Arunachal Pradesh',
    lat: 27.0143, lng: 92.6462,
    state: 'Arunachal Pradesh',
    aliases: ['bhalukpong', 'bhalukpong gate', 'bhalukpong check gate'],
    type: 'border',
    altitude: 700,
    permitRequired: 'ILP',
    note: 'Entry gate to Arunachal from Assam. ILP check. Gate closes 8 PM.',
  },
  {
    name: 'Dirang',
    address: 'Dirang, West Kameng, Arunachal Pradesh',
    lat: 27.3578, lng: 92.2409,
    state: 'Arunachal Pradesh',
    aliases: ['dirang', 'dirang town', 'dirang valley'],
    type: 'town',
    altitude: 4900,
    permitRequired: 'ILP',
    note: 'Hot springs, apple orchards, Kalachakra Gompa. En-route to Tawang.',
  },

  // ── Nagaland (ILP Required) ──
  {
    name: 'Dzükou Valley',
    address: 'Dzükou Valley, Kohima District, Nagaland',
    lat: 25.5540, lng: 94.0830,
    state: 'Nagaland',
    aliases: ['dzukou', 'dzukou valley', 'dzükou', 'dzükou valley', 'dzukou trek', 'valley of flowers nagaland'],
    type: 'valley',
    altitude: 8000,
    permitRequired: 'ILP',
    note: '8,000 ft. "Valley of Flowers of the East". Best Jun–Sep for lilies.',
  },
  {
    name: 'Kohima',
    address: 'Kohima, Kohima District, Nagaland',
    lat: 25.6751, lng: 94.1086,
    state: 'Nagaland',
    aliases: ['kohima', 'kohima town', 'kohima war cemetery'],
    type: 'town',
    altitude: 4900,
    permitRequired: 'ILP',
    note: 'Capital of Nagaland. WWII War Cemetery. Gateway to Dzükou Valley.',
  },
  {
    name: 'Kisama Heritage Village',
    address: 'Kisama, Kohima District, Nagaland',
    lat: 25.6163, lng: 94.1144,
    state: 'Nagaland',
    aliases: ['kisama', 'kisama heritage village', 'naga heritage village', 'hornbill festival', 'hornbill'],
    type: 'village',
    permitRequired: 'ILP',
    note: 'Hornbill Festival ground, 1–10 Dec. 12 km south of Kohima on NH2.',
  },
  {
    name: 'Mon (Konyak Country)',
    address: 'Mon, Mon District, Nagaland',
    lat: 26.7200, lng: 94.9200,
    state: 'Nagaland',
    aliases: ['mon', 'mon town', 'konyak', 'konyak nagas', 'headhunter tribe', 'mon nagaland'],
    type: 'town',
    altitude: 2800,
    permitRequired: 'ILP',
    note: 'Land of the Konyak headhunter tribe. Last tattooed warriors.',
  },

  // ── Sikkim (PAP Required for some areas) ──
  {
    name: 'Zuluk (Silk Route)',
    address: 'Zuluk, East Sikkim',
    lat: 27.2500, lng: 88.8000,
    state: 'Sikkim',
    aliases: ['zuluk', 'zuluk silk route', 'silk route sikkim', 'zuluk loop', 'old silk route'],
    type: 'pass',
    altitude: 9400,
    permitRequired: 'PAP',
    note: '32 hairpin bends. Historic Silk Route. Spectacular Kanchenjunga views.',
  },
  {
    name: 'Gurudongmar Lake',
    address: 'Gurudongmar, North Sikkim',
    lat: 28.0253, lng: 88.7023,
    state: 'Sikkim',
    aliases: ['gurudongmar', 'gurudongmar lake', 'guru dongmar'],
    type: 'lake',
    altitude: 17100,
    permitRequired: 'PAP',
    note: '17,100 ft. One of the highest lakes in the world. Frozen Nov–May.',
  },
  {
    name: 'Tsomgo Lake (Changu)',
    address: 'Tsomgo Lake, East Sikkim',
    lat: 27.3700, lng: 88.7600,
    state: 'Sikkim',
    aliases: ['tsomgo', 'changu lake', 'tsomgo lake', 'changu', 'tsongmo'],
    type: 'lake',
    altitude: 12310,
    permitRequired: 'PAP',
    note: '12,310 ft. Glacial lake near Nathula Pass. Permit mandatory.',
  },
  {
    name: 'Nathula Pass',
    address: 'Nathula Pass, East Sikkim (Indo-China Border)',
    lat: 27.3864, lng: 88.8306,
    state: 'Sikkim',
    aliases: ['nathula', 'nathula pass', 'nathu la', 'nathula border'],
    type: 'border',
    altitude: 14140,
    permitRequired: 'PAP',
    note: '14,140 ft. Indo-China border crossing. Open Wed/Thu/Sat/Sun only.',
  },

  // ── Manipur (ILP Required) ──
  {
    name: 'Loktak Lake',
    address: 'Loktak Lake, Bishnupur, Manipur',
    lat: 24.5700, lng: 93.8000,
    state: 'Manipur',
    aliases: ['loktak', 'loktak lake', 'floating lake', 'phumdi'],
    type: 'lake',
    altitude: 2500,
    permitRequired: 'ILP',
    note: 'Largest freshwater lake in NE India. Floating phumdis (vegetation islands).',
  },
  {
    name: 'Ukhrul',
    address: 'Ukhrul, Ukhrul District, Manipur',
    lat: 25.1200, lng: 94.3670,
    state: 'Manipur',
    aliases: ['ukhrul', 'ukhrul town', 'shirui lily', 'shirui kashong peak'],
    type: 'town',
    altitude: 6200,
    permitRequired: 'ILP',
    note: 'Home of Shirui Lily (only grows here). Tangkhul Naga tribe.',
  },

  // ── Mizoram (ILP Required) ──
  {
    name: 'Phawngpui (Blue Mountain)',
    address: 'Phawngpui, Lawngtlai District, Mizoram',
    lat: 22.6456, lng: 93.0519,
    state: 'Mizoram',
    aliases: ['phawngpui', 'blue mountain', 'phawngpui peak', 'blue mountain mizoram'],
    type: 'pass',
    altitude: 7100,
    permitRequired: 'ILP',
    note: 'Highest peak in Mizoram. Rhododendron blooms in spring.',
  },

  // ── Assam ──
  {
    name: 'Majuli Island',
    address: 'Majuli, Jorhat District, Assam',
    lat: 26.9500, lng: 94.1670,
    state: 'Assam',
    aliases: ['majuli', 'majuli island', 'river island', 'worlds largest river island'],
    type: 'town',
    permitRequired: false,
    note: 'World\'s largest river island. Vaishnavite Satras, mask-making traditions.',
  },
  {
    name: 'Kaziranga National Park',
    address: 'Kaziranga, Golaghat/Nagaon, Assam',
    lat: 26.5775, lng: 93.1711,
    state: 'Assam',
    aliases: ['kaziranga', 'kaziranga national park', 'one horned rhino', 'rhinoceros'],
    type: 'town',
    permitRequired: false,
    note: 'UNESCO World Heritage. Two-thirds of the world\'s one-horned rhinos.',
  },

  // ── Tripura ──
  {
    name: 'Neermahal (Water Palace)',
    address: 'Neermahal, Melaghar, Tripura',
    lat: 23.7000, lng: 91.3000,
    state: 'Tripura',
    aliases: ['neermahal', 'neermahal palace', 'water palace tripura', 'jal mahal tripura'],
    type: 'monastery',
    permitRequired: false,
    note: 'India\'s only lake palace in the middle of Rudrasagar Lake.',
  },

  // ── Wari Chora (Meghalaya hidden gem) ──
  {
    name: 'Wari Chora',
    address: 'Wari Chora, South Garo Hills, Meghalaya',
    lat: 25.3200, lng: 90.4200,
    state: 'Meghalaya',
    aliases: ['wari chora', 'warichora', 'wari chora canyon', 'garo hills canyon'],
    type: 'valley',
    permitRequired: false,
    note: 'Hidden canyon with turquoise water. Off-the-grid adventure spot.',
  },
];

// ─── Search Engine ───────────────────────────────────────────────────

/**
 * Searches the local gazetteer for matching entries.
 * Supports 2-keystroke instant matching for priority locations.
 *
 * @param query  Raw user input (case-insensitive, trimmed internally)
 * @param limit  Maximum results to return (default: 5)
 * @returns Array of GeocodeResult objects ready to merge with Mapbox results
 */
export function searchGazetteer(query: string, limit = 5): (GeocodeResult & {
  /** Extra metadata for rich dropdown rendering */
  meta: {
    state: string;
    altitude?: number;
    type: GazetteerEntry['type'];
    permitRequired?: GazetteerEntry['permitRequired'];
    note?: string;
  };
})[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const scored: { entry: GazetteerEntry; score: number }[] = [];

  for (const entry of NORTHEAST_GAZETTEER) {
    let bestScore = 0;

    for (const alias of entry.aliases) {
      if (alias === q) {
        // Exact match — highest priority
        bestScore = Math.max(bestScore, 100);
      } else if (alias.startsWith(q)) {
        // Prefix match — second highest (boosted for short queries / 2-keystroke matching)
        const prefixScore = 80 + (q.length / alias.length) * 15;
        bestScore = Math.max(bestScore, prefixScore);
      } else if (alias.includes(q)) {
        // Substring match — third priority
        bestScore = Math.max(bestScore, 50 + (q.length / alias.length) * 20);
      }
    }

    // Also match against the canonical name
    const nameLower = entry.name.toLowerCase();
    if (nameLower.includes(q)) {
      bestScore = Math.max(bestScore, 60 + (q.length / nameLower.length) * 20);
    }

    if (bestScore > 0) {
      scored.push({ entry, score: bestScore });
    }
  }

  // Sort by relevance score (highest first), then alphabetically by name
  scored.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));

  return scored.slice(0, limit).map(({ entry }) => ({
    id: `gazetteer-${entry.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: entry.name,
    address: entry.address,
    lat: entry.lat,
    lng: entry.lng,
    meta: {
      state: entry.state,
      altitude: entry.altitude,
      type: entry.type,
      permitRequired: entry.permitRequired,
      note: entry.note,
    },
  }));
}

/**
 * Type guard to check if a GeocodeResult has gazetteer metadata.
 */
export function isGazetteerResult(
  result: GeocodeResult
): result is GeocodeResult & {
  meta: {
    state: string;
    altitude?: number;
    type: GazetteerEntry['type'];
    permitRequired?: GazetteerEntry['permitRequired'];
    note?: string;
  };
} {
  return 'meta' in result;
}
