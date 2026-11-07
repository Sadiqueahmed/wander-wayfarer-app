import { PLACE_PHOTOS } from "@/data/placePhotos";
import type { CardImage } from "@/components/design";

/**
 * Starter road trips shown on the home page. Each one opens the planner with
 * from/to filled in. P4.4 turns these into full templates (days, stops) that clone in one tap.
 * Distances are approximate road distances from the start town.
 */
export interface TripTemplate {
  id: string;
  title: string;
  from: string;
  to: string;
  days: number;
  distanceKm: number;
  /** Inner Line Permit (or PAP/RAP) needed for Indian visitors on this route. */
  permit: string | null;
  summary: string;
  image: CardImage;
}

const photo = (name: string, alt: string): CardImage => {
  const p = PLACE_PHOTOS[name];
  return { src: p.src, alt, credit: p };
};

export const TRIP_TEMPLATES: TripTemplate[] = [
  {
    id: "guwahati-tawang",
    title: "Over Sela Pass to Tawang",
    from: "Guwahati",
    to: "Tawang",
    days: 6,
    distanceKm: 510,
    permit: "Arunachal ILP",
    summary: "Bhalukpong, Dirang and the 4,170 m Sela Pass, ending at the monastery town.",
    image: photo("Tawang", "The Buddhist monastery at Tawang"),
  },
  {
    id: "guwahati-cherrapunji",
    title: "Shillong and the Sohra plateau",
    from: "Guwahati",
    to: "Cherrapunji",
    days: 3,
    distanceKm: 150,
    permit: null,
    summary: "An easy first ride: Umiam Lake, Shillong, then waterfalls and root bridges.",
    image: photo("Cherrapunji", "Nohkalikai Falls near Sohra"),
  },
  {
    id: "guwahati-ziro",
    title: "Ziro Valley, Apatani country",
    from: "Guwahati",
    to: "Ziro Valley",
    days: 4,
    distanceKm: 440,
    permit: "Arunachal ILP",
    summary: "Through Itanagar to pine hills and rice fields; time it with the Ziro festival.",
    image: photo("Ziro Valley", "Green rice fields in Ziro Valley"),
  },
  {
    id: "dimapur-kohima",
    title: "Kohima and the Naga hills",
    from: "Dimapur",
    to: "Kohima",
    days: 3,
    distanceKm: 75,
    permit: "Nagaland ILP",
    summary: "A short climb into the hills, with Khonoma village and the Hornbill grounds nearby.",
    image: photo("Kohima", "Kohima War Cemetery on the hillside"),
  },
];

/** Planner link with the route filled in (handled by useTripPrefill). */
export const templatePlanLink = (t: Pick<TripTemplate, "from" | "to">) =>
  `/plan?${new URLSearchParams({ from: t.from, to: t.to }).toString()}`;
