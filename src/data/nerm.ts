/**
 * NERM (North East Riders Meet): the story behind the yearly riders' meet.
 * The dates and venue of each edition live in northeast_events (kind
 * "riders_meet"); this file holds what doesn't change much: the editions so
 * far, the links and what to sort out before the ride.
 *
 * Source: the organisers' site, https://www.nerm.online/About (checked
 * 2026-11-18). Ridgeloom isn't the organiser; say so wherever NERM shows.
 */

export interface NermEdition {
  edition: number;
  year: number;
  venue: string;
  host: string;
  /** Riders or participants, when the organisers give a number. */
  riders: number | null;
  /** "3500+" style counts are stored as the number and shown with a plus. */
  plus?: boolean;
}

export const NERM_EDITIONS: NermEdition[] = [
  { edition: 1, year: 2009, venue: "Kaziranga, Assam", host: "Assam Rhino Club", riders: 20 },
  { edition: 2, year: 2010, venue: "Mechuka, Arunachal Pradesh", host: "Arunachal Pradesh Bullet Club", riders: null },
  { edition: 3, year: 2011, venue: "Sohra, Meghalaya", host: "RERAM", riders: 183 },
  { edition: 4, year: 2012, venue: "Kohima, Nagaland", host: "Nagaland Motorcycling Club", riders: 197 },
  { edition: 5, year: 2013, venue: "Champhai, Mizoram", host: "Aizawl Thunders Bullet Club", riders: 400 },
  { edition: 6, year: 2014, venue: "Manipur", host: "Royal Riders Manipur", riders: 600 },
  { edition: 7, year: 2015, venue: "Nellie, Assam", host: "Bulls of Assam Motorcycling Club", riders: 650 },
  { edition: 8, year: 2016, venue: "Pongtung, Meghalaya", host: "RERAM Strombringers", riders: 926 },
  { edition: 9, year: 2017, venue: "Rengging, near Pasighat, Arunachal Pradesh", host: "Arunachal Bullet Club and friends", riders: null },
  { edition: 10, year: 2018, venue: "Ravangla, Sikkim", host: "Open Road Wanderers MC", riders: null },
  { edition: 11, year: 2019, venue: "Vanzau Chalfilh, Mizoram", host: "Aizawl Thunders", riders: 1500, plus: true },
  { edition: 12, year: 2022, venue: "Near Dimapur, Nagaland", host: "Nagaland Motorcycling Club", riders: 1746 },
  { edition: 13, year: 2023, venue: "Assam", host: "Black Hurricanes MC", riders: null },
  { edition: 14, year: 2024, venue: "Tura, Meghalaya", host: "NH51 Rebels", riders: 3500, plus: true },
  { edition: 15, year: 2025, venue: "Aalo, Arunachal Pradesh", host: "30° North", riders: 3500, plus: true },
  { edition: 16, year: 2026, venue: "Lingkhim Tar, Namchi, Sikkim", host: "Open Road Wanderers MC", riders: null },
];

/** The edition held in a given year, if we know it. */
export const nermEdition = (year: number): NermEdition | undefined => NERM_EDITIONS.find((e) => e.year === year);

/** The biggest crowd the organisers have reported. */
export const NERM_PEAK = Math.max(...NERM_EDITIONS.map((e) => e.riders ?? 0));

/** "16th". */
export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export const NERM_LINKS = {
  site: "https://nerm.online/",
  about: "https://www.nerm.online/About",
  instagram: { url: "https://www.instagram.com/16thnermsikkim_orwmc", label: "@16thnermsikkim_orwmc" },
  youtube: { url: "https://www.youtube.com/@ORWMC", label: "@ORWMC" },
  email: "info@nerm.online",
};

/**
 * What to sort out before riding to NERM. Kept general: each year's rules come
 * from the organisers. The pictures are AI illustrations (labelled on the page).
 */
export const NERM_CHECKLIST: { title: string; body: string; image: string; alt: string }[] = [
  {
    title: "Papers and club",
    body: "Licence, RC, insurance and PUC. Entry is through the organisers' registration; solo riders need a NEAR club's approval.",
    image: "/images/festivals/nerm-2026/a2.webp",
    alt: "Illustration: riders loading up their bikes on a misty roadside",
  },
  {
    title: "Cold and rain",
    body: "Late-November nights in the Sikkim hills drop close to single digits. Pack layers, gloves and rain gear.",
    image: "/images/festivals/nerm-2026/a7.webp",
    alt: "Illustration: riders round a campfire at night",
  },
  {
    title: "Permits",
    body: "None for Indian riders to Namchi. Foreign nationals need a Restricted Area Permit for Sikkim.",
    image: "/images/festivals/nerm-2026/a4.webp",
    alt: "Illustration: bikes lined up at a roadside stop, a marshal waving them on",
  },
  {
    title: "Fuel, last stretch",
    body: "Fill up at Siliguri, Rangpo or Melli. The hill roads up to Namchi are narrow, so ride the last stretch in daylight.",
    image: "/images/festivals/nerm-2026/a3.webp",
    alt: "Illustration: a convoy on a hill road below the snow peaks",
  },
];
