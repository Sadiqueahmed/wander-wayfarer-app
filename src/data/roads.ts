/**
 * Roads riders sleep along (Stays S1). A road is its stops in riding order;
 * each stop gathers the stays in its villages, so /stays reads like the road
 * itself: how far, how high, who to call.
 *
 * Km are road km from the start (our route via Bhalukpong, rounded); heights
 * are the town's, rounded. Photos are our own place photos; a stop with none
 * gets a drawn ridge, never a stay's photo.
 */
import type { Stay } from "@/types/stay";

export interface RoadStop {
  /** Shown as the stop's name. */
  name: string;
  km: number;
  altM: number;
  /** Why riders stop here, one short line. */
  note: string;
  /** Stays whose village is one of these belong to this stop. */
  villages: string[];
  photo: string | null;
  /** A fact worth a chip, e.g. the pass before it. */
  extra?: string;
}

export interface Road {
  id: string;
  name: string;
  from: string;
  to: string;
  stops: RoadStop[];
}

export const TAWANG_ROAD: Road = {
  id: "tawang",
  name: "Tawang road",
  from: "Guwahati",
  to: "Zemithang",
  stops: [
    {
      name: "Shergaon",
      km: 268,
      altM: 1900,
      note: "First cold night after Bhalukpong",
      villages: ["Shergaon", "Morshing"],
      photo: null,
    },
    {
      name: "Dirang & Sangti",
      km: 330,
      altM: 1500,
      note: "River valley, warm, good signal",
      villages: ["Dirang", "Sangti"],
      photo: "/images/places/dirang.webp",
    },
    {
      name: "Tawang",
      km: 512,
      altM: 3050,
      note: "After Sela Pass (4,170 m)",
      villages: ["Tawang", "Urgelling", "Mandrelling", "Kitpi", "Shyo", "Damgyen", "Lemberdung", "Thongleng", "Acheso"],
      photo: "/images/places/tawang.webp",
      extra: "Sela Pass 4,170 m before",
    },
    {
      name: "Zemithang valley",
      km: 600,
      altM: 2000,
      note: "Road's end, near Gorsam Chorten",
      villages: ["Zemithang", "Lebrang", "Muchut", "Kharman", "Kyalateng", "Lumpo"],
      photo: "/images/destinations/zemithang.webp",
    },
  ],
};

const norm = (s: string) => s.trim().toLowerCase();

/** Does this stay's village belong to the stop? "Muchut, Zemithang" counts for Zemithang. */
export function inStop(stay: Pick<Stay, "village">, stop: RoadStop): boolean {
  const parts = (stay.village ?? "").split(",").map(norm).filter(Boolean);
  return parts.some((p) => stop.villages.some((v) => norm(v) === p));
}

export interface StopGroup {
  stop: RoadStop;
  /** Parking, hot water or signal confirmed (by riders or our call). */
  checked: Stay[];
  /** Real hosts from an official list, not checked yet. */
  listed: Stay[];
}

/** Rider-checked: someone reported at least one road fact. */
export const riderChecked = (s: Pick<Stay, "has_bike_parking" | "has_hot_water" | "network_reliability">): boolean =>
  s.has_bike_parking != null || s.has_hot_water != null || (s.network_reliability != null && s.network_reliability !== "unknown");

/** The road's stops with their stays, and every stay that isn't on it. */
export function groupByRoad(stays: Stay[], road: Road = TAWANG_ROAD): { groups: StopGroup[]; off: Stay[] } {
  const used = new Set<string>();
  const groups = road.stops.map((stop) => {
    const here = stays.filter((s) => !used.has(s.id) && inStop(s, stop));
    here.forEach((s) => used.add(s.id));
    return { stop, checked: here.filter(riderChecked), listed: here.filter((s) => !riderChecked(s)) };
  });
  return { groups, off: stays.filter((s) => !used.has(s.id)) };
}

/** Drop the tagline some hosts add: "Zewa Cottage - Riverside homestay, camp" → "Zewa Cottage". */
export const shortName = (name: string) => name.replace(/\s+-\s+.*$/, "").trim() || name;
