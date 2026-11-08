import { PLACE_PHOTOS } from "@/data/placePhotos";
import type { CardImage } from "@/components/design";
import { haversineKm } from "@/lib/geo/corridor";
import { estimateDayCost } from "@/lib/planner/estimateDayCost";
import type { DayItem, DayPlan, Waypoint } from "@/types";

/**
 * Trip templates (P4.4): classic Northeast road trips that open in the planner
 * with every stop and a day-by-day plan, ready to edit and save as your own.
 *
 * Only real towns and roads. Distances and riding hours are rough figures for
 * planning, not measured: the planner shows the real road distance once the
 * route draws. No prices: the Days tab's own estimate covers that.
 */

export interface TemplateStop {
  name: string;
  lat: number;
  lng: number;
}

export interface TemplateDay {
  /** Where the day ends. Same as the previous day's end on a rest day. */
  to: string;
  /** Approximate riding distance; 0 on a rest day. */
  km: number;
  /** Approximate riding hours. */
  hours: number;
  /** Things on the way or in town worth the time. */
  see: string[];
  /** A practical heads-up for the day. */
  note?: string;
}

export interface TripTemplate {
  id: string;
  title: string;
  from: string;
  to: string;
  /** Inner Line Permit (or PAP/RAP) needed for Indian visitors on this route. */
  permit: string | null;
  summary: string;
  image: CardImage;
  /** Route stops in order; the first is the start, the last the end. */
  stops: TemplateStop[];
  days: TemplateDay[];
}

const photo = (name: string, alt: string): CardImage => {
  const p = PLACE_PHOTOS[name];
  return { src: p.src, alt, credit: p };
};

const GUWAHATI: TemplateStop = { name: "Guwahati", lat: 26.1445, lng: 91.7362 };
const DIMAPUR: TemplateStop = { name: "Dimapur", lat: 25.9063, lng: 93.7276 };

export const TRIP_TEMPLATES: TripTemplate[] = [
  {
    id: "tawang-sela",
    title: "Over Sela Pass to Tawang",
    from: "Guwahati",
    to: "Guwahati",
    permit: "Arunachal ILP",
    summary: "Bhalukpong, Dirang and the 4,170 m Sela Pass to the monastery town, back down through Bomdila.",
    image: photo("Tawang", "The Buddhist monastery at Tawang"),
    stops: [
      GUWAHATI,
      { name: "Bhalukpong", lat: 27.0137, lng: 92.6345 },
      { name: "Dirang", lat: 27.3584, lng: 92.2409 },
      { name: "Tawang", lat: 27.586, lng: 91.859 },
      { name: "Bomdila", lat: 27.2645, lng: 92.4159 },
      GUWAHATI,
    ],
    days: [
      { to: "Bhalukpong", km: 230, hours: 6, see: ["Tezpur on the Brahmaputra", "Kameng river at Bhalukpong"], note: "Arunachal ILP is checked at the Bhalukpong gate." },
      { to: "Dirang", km: 140, hours: 6, see: ["Tenga valley", "Bomdila monastery"], note: "Hill roads from here; ride in daylight." },
      { to: "Tawang", km: 135, hours: 6, see: ["Sela Pass and Sela Lake", "Jaswantgarh war memorial", "Nuranang Falls near Jang"], note: "Sela can get snow from November to March. Check the road before you leave Dirang." },
      { to: "Tawang", km: 0, hours: 0, see: ["Tawang Monastery", "Tawang War Memorial"], note: "Bum La and Shungatser Lake need a separate pass from the DC office in Tawang." },
      { to: "Bomdila", km: 175, hours: 7, see: ["Sela Pass again, in morning light"] },
      { to: "Guwahati", km: 330, hours: 9, see: [], note: "A long day. Split it at Bhalukpong or Tezpur if you'd rather." },
    ],
  },
  {
    id: "meghalaya-loop",
    title: "Meghalaya loop: Shillong, Sohra and Dawki",
    from: "Guwahati",
    to: "Guwahati",
    permit: null,
    summary: "An easy first ride: Umiam Lake and Shillong, the Sohra waterfalls, then the clear Umngot river at Dawki.",
    image: photo("Cherrapunji", "Nohkalikai Falls near Sohra"),
    stops: [
      GUWAHATI,
      { name: "Shillong", lat: 25.5788, lng: 91.8933 },
      { name: "Sohra (Cherrapunji)", lat: 25.2702, lng: 91.7323 },
      { name: "Dawki", lat: 25.186, lng: 92.019 },
      { name: "Mawlynnong", lat: 25.2016, lng: 91.916 },
      GUWAHATI,
    ],
    days: [
      { to: "Shillong", km: 100, hours: 3, see: ["Umiam Lake", "Police Bazaar and Ward's Lake"] },
      { to: "Sohra (Cherrapunji)", km: 55, hours: 2, see: ["Nohkalikai Falls", "Mawsmai Cave", "Seven Sisters Falls"], note: "The double-decker root bridge at Nongriat is a steep trek down from Tyrna; give it a full morning." },
      { to: "Mawlynnong", km: 110, hours: 4, see: ["Umngot river at Dawki", "Riwai living root bridge"], note: "Dawki sits on the Bangladesh border; stay on the Indian side of the river." },
      { to: "Guwahati", km: 180, hours: 6, see: ["Shillong, for lunch on the way"] },
    ],
  },
  {
    id: "ziro-mechuka",
    title: "Ziro Valley to Mechuka",
    from: "Guwahati",
    to: "Mechuka",
    permit: "Arunachal ILP",
    summary: "Apatani country at Ziro, then deep into central Arunachal through Daporijo and Aalo to the Mechuka valley.",
    image: photo("Ziro Valley", "Green rice fields in Ziro Valley"),
    stops: [
      GUWAHATI,
      { name: "Itanagar", lat: 27.0844, lng: 93.6053 },
      { name: "Ziro", lat: 27.5448, lng: 93.8197 },
      { name: "Daporijo", lat: 27.985, lng: 94.222 },
      { name: "Aalo", lat: 28.169, lng: 94.8 },
      { name: "Mechuka", lat: 28.597, lng: 94.125 },
    ],
    days: [
      { to: "Itanagar", km: 320, hours: 8, see: ["The Brahmaputra crossing at Tezpur"], note: "Have your Arunachal ILP before you reach the state border." },
      { to: "Ziro", km: 115, hours: 4, see: ["Pine and bamboo hills past Yazali"] },
      { to: "Ziro", km: 0, hours: 0, see: ["Apatani villages such as Hong and Hari", "Rice fields of the valley floor"], note: "The Ziro music festival is in late September; book well ahead." },
      { to: "Daporijo", km: 160, hours: 7, see: ["The Subansiri river"], note: "Rough, broken stretches. Fuel up in Ziro." },
      { to: "Aalo", km: 150, hours: 6, see: ["Siyom and Siang river views"] },
      { to: "Mechuka", km: 180, hours: 7, see: ["Tato and the climb into the valley"], note: "Fuel and mobile signal are thin past Tato." },
      { to: "Mechuka", km: 0, hours: 0, see: ["Samten Yongcha monastery", "The Siyom river through the valley"], note: "Ride out the way you came, or plan your way back from here." },
    ],
  },
  {
    id: "nagaland-hornbill",
    title: "Kohima and the Hornbill run",
    from: "Dimapur",
    to: "Dimapur",
    permit: "Nagaland ILP",
    summary: "Up into the Naga hills to Kohima, the Hornbill grounds at Kisama and the green village of Khonoma.",
    image: photo("Kohima", "Kohima War Cemetery on the hillside"),
    stops: [
      DIMAPUR,
      { name: "Kohima", lat: 25.6751, lng: 94.1086 },
      { name: "Kisama Heritage Village", lat: 25.6176, lng: 94.112 },
      { name: "Khonoma", lat: 25.6494, lng: 94.0222 },
      DIMAPUR,
    ],
    days: [
      { to: "Kohima", km: 75, hours: 3, see: ["Kohima War Cemetery"], note: "The Dimapur–Kohima road is slow in places; leave time." },
      { to: "Kohima", km: 25, hours: 1, see: ["Kisama Heritage Village, home of the Hornbill Festival", "Kohima's main market"], note: "The Hornbill Festival runs 1–10 December every year; book stays early." },
      { to: "Khonoma", km: 20, hours: 1, see: ["Khonoma village and its terraced fields"], note: "Dzükou Valley is a day's trek from Viswema or Zakhama if you add a day." },
      { to: "Dimapur", km: 95, hours: 3, see: [] },
    ],
  },
  {
    id: "assam-kaziranga-majuli",
    title: "Kaziranga, Majuli and Upper Assam",
    from: "Guwahati",
    to: "Sivasagar",
    permit: null,
    summary: "Along the Brahmaputra: rhinos at Kaziranga, the river island of Majuli, and Ahom monuments at Sivasagar.",
    image: photo("Majuli Island", "A river channel on Majuli island"),
    stops: [
      GUWAHATI,
      { name: "Kaziranga (Kohora)", lat: 26.5775, lng: 93.4166 },
      { name: "Jorhat", lat: 26.7509, lng: 94.2037 },
      { name: "Majuli (Garamur)", lat: 26.95, lng: 94.17 },
      { name: "Sivasagar", lat: 26.9826, lng: 94.6425 },
    ],
    days: [
      { to: "Kaziranga (Kohora)", km: 195, hours: 5, see: ["Tea gardens on the way in"] },
      { to: "Kaziranga (Kohora)", km: 0, hours: 0, see: ["Morning jeep safari in the park"], note: "The park is usually open from November to April." },
      { to: "Majuli (Garamur)", km: 110, hours: 5, see: ["The Brahmaputra crossing from Neamati ghat"], note: "Majuli is reached by ferry from Neamati near Jorhat; the map may draw a longer road route." },
      { to: "Majuli (Garamur)", km: 20, hours: 1, see: ["Kamalabari and Auniati satras", "Mask making at Samaguri satra"] },
      { to: "Sivasagar", km: 75, hours: 4, see: ["Rang Ghar", "Shiva Dol and the Sivasagar tank"], note: "Take the ferry back to Neamati first." },
    ],
  },
];

export const templateById = (id: string | null | undefined): TripTemplate | undefined =>
  id ? TRIP_TEMPLATES.find((t) => t.id === id) : undefined;

/** Sum of the days' approximate distances. */
export const templateDistanceKm = (t: TripTemplate) => t.days.reduce((sum, d) => sum + d.km, 0);

/** Planner link that opens the whole template (handled by useTripPrefill). */
export const templatePlanLink = (t: Pick<TripTemplate, "id">) =>
  `/plan?${new URLSearchParams({ template: t.id }).toString()}`;

/** The template's stops as planner waypoints: start, stops, end. */
export function templateToWaypoints(t: TripTemplate): Waypoint[] {
  const last = t.stops.length - 1;
  return t.stops.map((s, i) => ({
    id: i === 0 ? "start" : i === last ? "end" : `tpl-${t.id}-${i}`,
    name: s.name,
    address: s.name,
    lat: s.lat,
    lng: s.lng,
    type: i === 0 ? "start" : i === last ? "end" : "waypoint",
  }));
}

/** The template's days in the Days tab's shape. */
export function templateToDays(t: TripTemplate): DayPlan[] {
  return t.days.map((d, i) => {
    const from = i === 0 ? t.stops[0].name : t.days[i - 1].to;
    const items: DayItem[] = [];
    if (d.km > 0) {
      items.push({
        id: `tpl-leg-${i}`,
        type: "leg",
        title: from === d.to ? `Around ${d.to}` : `${from} to ${d.to}`,
        details: `About ${d.km} km`,
        time: `About ${d.hours}h`,
        distanceKm: d.km,
        durationMin: d.hours * 60,
      });
    }
    d.see.forEach((title, si) => items.push({ id: `tpl-see-${i}-${si}`, type: "poi", title }));
    if (d.note) items.push({ id: `tpl-note-${i}`, type: "note", title: d.note });
    if (i < t.days.length - 1) items.push({ id: `tpl-stay-${i}`, type: "lodging", title: `Night in ${d.to}` });
    return {
      id: `tpl-day-${i}`,
      items,
      summary: { distanceKm: d.km, durationMin: d.hours * 60, estimatedCost: estimateDayCost(d.km) },
    };
  });
}

/** Closer than this to the template's start, the rider is already there. */
export const NEAR_START_KM = 30;

/**
 * Start the template from where the rider is. The template's own start stays
 * as the next stop and a ride-in day goes first, so every template day still
 * reads true. Null when the rider is already near the start.
 */
export function withRiderStart(
  t: TripTemplate,
  here: TemplateStop,
): { waypoints: Waypoint[]; days: DayPlan[] } | null {
  const start = t.stops[0];
  const straightKm = Math.round(haversineKm(here, start));
  if (straightKm < NEAR_START_KM) return null;

  const [first, ...rest] = templateToWaypoints(t);
  const waypoints: Waypoint[] = [
    { id: "start", name: here.name, address: here.name, lat: here.lat, lng: here.lng, type: "start" },
    { ...first, id: `tpl-${t.id}-0`, type: "waypoint" },
    ...rest,
  ];
  const rideIn: DayPlan = {
    id: "tpl-day-ride-in",
    items: [
      {
        id: "tpl-leg-ride-in",
        type: "leg",
        title: `${here.name} to ${start.name}`,
        details: `At least ${straightKm} km in a straight line; the route shows the road distance`,
        distanceKm: straightKm,
      },
      {
        id: "tpl-note-ride-in",
        type: "note",
        title: `Getting to ${start.name}. If it's more than a day's ride, use Split Day.`,
      },
      { id: "tpl-stay-ride-in", type: "lodging", title: `Night in ${start.name}` },
    ],
    summary: { distanceKm: straightKm, durationMin: 0, estimatedCost: estimateDayCost(straightKm) },
  };
  return { waypoints, days: [rideIn, ...templateToDays(t)] };
}
