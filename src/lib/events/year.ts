/**
 * The festival year (Festivals F2): what the season does to the road in a
 * month, and the one line a card says before you go.
 *
 * Seasons are fixed rules, not forecasts: December to February, snow can close
 * the high passes (Arunachal's Sela and Bum La, North Sikkim); June to
 * September, monsoon landslides cut roads anywhere in the Northeast.
 */
import { guideForState } from "@/data/stateGuides";
import type { NortheastEvent } from "@/types/event";

export type Season = "snow" | "monsoon";

/** States whose roads to festivals cross passes that snow closes. */
const SNOW_STATES = new Set(["Arunachal Pradesh", "Sikkim"]);

const SNOW_MONTHS = new Set([12, 1, 2]);
const MONSOON_MONTHS = new Set([6, 7, 8, 9]);

/** Month of a "YYYY-MM-DD" date, 1–12. */
const monthOf = (d: string) => Number(d.slice(5, 7));

/** What the season does to the road to this festival, if anything. */
export function seasonFor(e: Pick<NortheastEvent, "start_date" | "state">): Season | null {
  const m = monthOf(e.start_date);
  if (SNOW_MONTHS.has(m) && SNOW_STATES.has(e.state)) return "snow";
  if (MONSOON_MONTHS.has(m)) return "monsoon";
  return null;
}

/** The marks a month chip carries: each season that touches one of its festivals. */
export function monthSeasons(events: readonly Pick<NortheastEvent, "start_date" | "state">[]): Season[] {
  const s = new Set(events.map(seasonFor).filter((x): x is Season => !!x));
  return (["snow", "monsoon"] as const).filter((x) => s.has(x));
}

export const SEASON_KEY: Record<Season, { mark: string; label: string }> = {
  snow: { mark: "❄", label: "Snow on high passes" },
  monsoon: { mark: "☂", label: "Monsoon landslides" },
};

export interface BeforeYouGo {
  text: string;
  tone: "warn" | "info";
}

/**
 * What to know before you go, most important first: the season on the road,
 * then a permit, then dates that aren't confirmed. A card shows the first
 * and "+N" for the rest.
 */
export function beforeYouGo(e: Pick<NortheastEvent, "start_date" | "state" | "date_status">): BeforeYouGo[] {
  const out: BeforeYouGo[] = [];
  const season = seasonFor(e);
  if (season === "snow") out.push({ text: "Snow can close the high passes", tone: "warn" });
  if (season === "monsoon") out.push({ text: "Monsoon: landslides can cut the road", tone: "warn" });
  const guide = guideForState(e.state);
  if (guide?.permits.indians === "ilp") out.push({ text: `${guide.state === "Arunachal Pradesh" ? "Arunachal" : guide.state} ILP needed`, tone: "info" });
  if (e.date_status === "expected") out.push({ text: "Dates not confirmed yet", tone: "info" });
  return out;
}
