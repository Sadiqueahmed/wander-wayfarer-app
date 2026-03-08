import { CheckCircle2, AlertTriangle, Info } from "lucide-react";
import type { RoadStatus, SeasonalOutlook, HighwayStatus } from "./types";

export const STATUS_CONFIG: Record<RoadStatus, { label: string; icon: typeof CheckCircle2; colorClass: string; badgeClass: string }> = {
  clear: {
    label: "Clear",
    icon: CheckCircle2,
    colorClass: "text-safe",
    badgeClass: "bg-safe/10 text-safe border-safe/30",
  },
  restricted: {
    label: "Restricted",
    icon: AlertTriangle,
    colorClass: "text-danger",
    badgeClass: "bg-danger/10 text-danger border-danger/30",
  },
  caution: {
    label: "Caution",
    icon: AlertTriangle,
    colorClass: "text-travel-warning",
    badgeClass: "bg-travel-warning/10 text-travel-warning border-travel-warning/30",
  },
  unknown: {
    label: "Unknown",
    icon: Info,
    colorClass: "text-muted-foreground",
    badgeClass: "bg-muted text-muted-foreground",
  },
};

export const REPORT_TYPE_MAP: Record<string, RoadStatus> = {
  landslide: "restricted",
  road_closure: "restricted",
  heavy_fog: "caution",
  construction: "caution",
  clear: "clear",
  caution: "caution",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getCurrentMonth(): string {
  return MONTHS[new Date().getMonth()];
}

function getMonthIndex(month: string): number {
  return MONTHS.indexOf(month);
}

// Seasonal data for each region — curated monthly outlook
const SEASONAL_DATA: Record<string, { advice: string; intensity: SeasonalOutlook["intensity"]; details: string }[]> = {
  "Tawang & Western AP": [
    { advice: "Peak snow season — Sela Pass may close", intensity: "avoid", details: "Heavy snowfall blocks Sela Pass frequently. Army convoys only. Bum La closed." },
    { advice: "Late winter snow — road closures likely", intensity: "caution", details: "Snow begins melting but refreezes overnight. Black ice risk on Sela. Carry chains." },
    { advice: "Spring thaw begins — roads reopening", intensity: "good", details: "Sela Pass reopens mid-March typically. Tawang Monastery accessible. Still cold at night." },
    { advice: "Pleasant weather — ideal for Tawang", intensity: "ideal", details: "Clear skies, blooming rhododendrons. Best month for Sela Pass & Bumla. 5-15°C." },
    { advice: "Pre-monsoon — last clear window", intensity: "ideal", details: "Warm days, occasional showers. Great visibility for P.T. Tso Lake. Book permits early." },
    { advice: "Early monsoon — increasing rainfall", intensity: "caution", details: "Landslide risk rises. Roads may close intermittently. Carry emergency supplies." },
    { advice: "Peak monsoon — heavy rainfall & landslides", intensity: "avoid", details: "NH-13 (Bomdila-Tawang) frequently blocked. Multiple landslide zones active." },
    { advice: "Monsoon continues — very wet conditions", intensity: "avoid", details: "Continuous rain. Sela Pass foggy & dangerous. Most tourists avoid this month." },
    { advice: "Monsoon retreating — roads recovering", intensity: "caution", details: "BRO clearing operations underway. Some sections still damaged. Check advisories." },
    { advice: "Post-monsoon clarity — excellent views", intensity: "ideal", details: "Crystal-clear Himalayan views. Snow-capped peaks visible. Ideal photography month." },
    { advice: "Early winter — beautiful but getting cold", intensity: "good", details: "First snowfall on Sela. Stunning landscapes. Carry heavy woolens. Roads open." },
    { advice: "Winter sets in — snow increasing", intensity: "caution", details: "Sela Pass gets first major snowfall. Road closures begin. Plan buffer days." },
  ],
  "Cherrapunji & Meghalaya": [
    { advice: "Dry season — waterfalls modest", intensity: "good", details: "Pleasant 10-20°C. Living root bridges easily accessible. Less crowded." },
    { advice: "Dry & sunny — great for trekking", intensity: "ideal", details: "Best month for Double Decker Root Bridge trek. Comfortable temperature. Clear views." },
    { advice: "Pre-monsoon showers begin", intensity: "good", details: "Light showers start. Waterfalls begin filling. Green landscapes emerging." },
    { advice: "Spring showers — waterfalls picking up", intensity: "good", details: "Moderate rainfall. Seven Sisters Falls starts flowing well. Lush greenery." },
    { advice: "Heavy rain begins — world's wettest place", intensity: "caution", details: "Rainfall can exceed 2,500mm this month. Roads slippery. Waterfalls spectacular." },
    { advice: "Peak monsoon — extreme rainfall", intensity: "avoid", details: "Wettest month globally (avg 2,800mm). Flash floods common. Roads impassable at times." },
    { advice: "Intense monsoon continues", intensity: "avoid", details: "Relentless rain. Nohkalikai Falls at full fury. Extremely dangerous trekking conditions." },
    { advice: "Still very wet — waterfall seekers only", intensity: "caution", details: "Rain easing slightly. Experienced waterfall photographers visit. Leeches abundant." },
    { advice: "Monsoon retreating — gorgeous green", intensity: "good", details: "Rain reducing. Spectacular post-monsoon greenery. Living root bridges lush." },
    { advice: "Post-monsoon — best overall month", intensity: "ideal", details: "Dry weather returns. Waterfalls still flowing. Perfect temperature. Peak tourist season." },
    { advice: "Excellent conditions continue", intensity: "ideal", details: "Clear skies, moderate waterfalls, cool weather. Great for Dawki crystal-clear river." },
    { advice: "Dry & clear — festive season", intensity: "ideal", details: "Shillong Cherry Blossom Festival (if scheduled). Cool and dry. Ideal trip conditions." },
  ],
  "Kaziranga & Assam Plains": [
    { advice: "Peak safari season — rhinos visible", intensity: "ideal", details: "Central & Western ranges open. One-horned rhinos easily spotted. 10-25°C." },
    { advice: "Excellent safari conditions", intensity: "ideal", details: "All ranges open. Elephant safaris available. Low grass improves visibility." },
    { advice: "Season winding down — still good", intensity: "good", details: "Warming up. Last month for elephant safari. Grass growing. Book early." },
    { advice: "Park closes for monsoon prep", intensity: "caution", details: "Kaziranga typically closes by mid-April. Hot & humid. Pre-monsoon storms." },
    { advice: "Park closed — monsoon approaching", intensity: "avoid", details: "National park closed. Brahmaputra rising. Extreme heat & humidity." },
    { advice: "Monsoon floods — park submerged", intensity: "avoid", details: "Annual Brahmaputra floods. Animals migrate to Karbi hills. Park completely closed." },
    { advice: "Peak flood season", intensity: "avoid", details: "Severe flooding. NH-37 may be affected. Rescue operations for wildlife ongoing." },
    { advice: "Floods receding — park still closed", intensity: "avoid", details: "Water levels dropping. Road repairs underway. Park remains closed." },
    { advice: "Post-flood recovery", intensity: "caution", details: "Park may reopen late September (Eastern range first). Check official announcements." },
    { advice: "Safari season begins!", intensity: "ideal", details: "Central range reopens. Fresh green landscape. Animals returning. Excellent birding." },
    { advice: "Peak season — all ranges open", intensity: "ideal", details: "Best wildlife sighting month. All 5 ranges operational. Book jeep safaris ahead." },
    { advice: "Winter safaris — morning fog adds charm", intensity: "ideal", details: "Cool misty mornings. Rhinos in golden grasslands. Photography paradise." },
  ],
  "Imphal & Manipur": [
    { advice: "Pleasant & dry — Sangai Festival aftermath", intensity: "good", details: "Cool weather 5-20°C. Loktak Lake calm. Keibul Lamjao accessible." },
    { advice: "Comfortable weather for exploration", intensity: "ideal", details: "Clear skies. INA Memorial & war cemeteries best visited now. ILP required." },
    { advice: "Spring blooms at Dzukou Valley", intensity: "ideal", details: "Shirui Lily season approaching. Dzukou Valley trek is stunning. 15-25°C." },
    { advice: "Warm & pleasant — Shirui Lily Festival", intensity: "ideal", details: "Rare Shirui Lily blooms in Ukhrul. Cultural festivals. Excellent trekking weather." },
    { advice: "Pre-monsoon — good but warming", intensity: "good", details: "Last comfortable window before monsoon. NH-2 (Imphal-Moreh) in good condition." },
    { advice: "Monsoon arrives — landslide season", intensity: "caution", details: "Heavy rain on NH-37 (Imphal-Silchar). Landslides on hill roads. Plan buffer days." },
    { advice: "Peak monsoon — travel disruptions", intensity: "avoid", details: "NH-2 & NH-37 frequently blocked. Floods in valley areas. Flights may be better option." },
    { advice: "Monsoon continues — difficult travel", intensity: "avoid", details: "Persistent rain. Road conditions poor. Loktak Lake floods surrounding areas." },
    { advice: "Rain easing — Manipur recovering", intensity: "caution", details: "Post-monsoon cleanup. Roads being repaired. Some areas still waterlogged." },
    { advice: "Post-monsoon — green & beautiful", intensity: "good", details: "Manipur at its greenest. Lake levels stabilizing. Comfortable temperature returning." },
    { advice: "Sangai Festival month!", intensity: "ideal", details: "Manipur Sangai Festival (late Nov). Cultural extravaganza. Book hotels well in advance." },
    { advice: "Winter — cool & festive", intensity: "good", details: "Christmas celebrations in hill areas. Cool but sunny. Great cultural experience." },
  ],
};

export function getSeasonalOutlook(month?: string): SeasonalOutlook[] {
  const m = month || getCurrentMonth();
  const idx = getMonthIndex(m);
  if (idx === -1) return [];

  return Object.entries(SEASONAL_DATA).map(([region, months]) => ({
    id: `${region}-${m}`.toLowerCase().replace(/\s+/g, "-"),
    region,
    month: m,
    advice: months[idx].advice,
    intensity: months[idx].intensity,
    details: months[idx].details,
  }));
}

export const MAJOR_HIGHWAYS: HighwayStatus[] = [
  {
    id: "nh-15",
    name: "NH-15 (Old NH-37)",
    route: "NH-15",
    from: "Guwahati",
    to: "Imphal",
    status: "clear",
    statusText: "Fully operational. Some construction near Nagaon bypass.",
    recommendation: "Drive — 12-14 hrs. Rental car recommended with buffer day.",
  },
  {
    id: "nh-13",
    name: "NH-13 (Bomdila–Tawang)",
    route: "NH-13",
    from: "Tezpur",
    to: "Tawang",
    status: "caution",
    statusText: "Open but landslide-prone in monsoon. BRO maintenance ongoing near Sela.",
    recommendation: "Drive only Oct–May. Fly to Tezpur/Guwahati, then drive 2 days.",
  },
  {
    id: "nh-6",
    name: "NH-6 (Shillong Road)",
    route: "NH-6",
    from: "Guwahati",
    to: "Shillong",
    status: "clear",
    statusText: "Well-maintained 4-lane highway. Light traffic most days.",
    recommendation: "Drive — 2.5 hrs easy drive. Rental car ideal. Shared taxis available.",
  },
  {
    id: "nh-44",
    name: "NH-44 (Silchar Road)",
    route: "NH-44",
    from: "Shillong",
    to: "Silchar",
    status: "caution",
    statusText: "Single-lane stretches. Jowai–Silchar section under widening.",
    recommendation: "Consider flying Guwahati–Silchar. Drive adds 10+ hrs with delays.",
  },
  {
    id: "nh-29",
    name: "NH-29 (Kohima Road)",
    route: "NH-29",
    from: "Dimapur",
    to: "Kohima",
    status: "clear",
    statusText: "Recently upgraded. Good condition except during heavy rain.",
    recommendation: "Drive — 3 hrs from Dimapur. Train to Dimapur, then drive up.",
  },
  {
    id: "nh-10",
    name: "NH-10 (Gangtok Road)",
    route: "NH-10",
    from: "Siliguri",
    to: "Gangtok",
    status: "clear",
    statusText: "Well-maintained. Teesta River scenic route. Occasional landslides in monsoon.",
    recommendation: "Drive — 4.5 hrs. Shared jeeps frequent. Helicopter service available.",
  },
];

export const ALL_MONTHS = MONTHS;
