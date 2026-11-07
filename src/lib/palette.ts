/**
 * Colours that must be real values rather than CSS variables: Mapbox paint
 * properties, marker backgrounds and per-category accents. All are drawn
 * from the warm editorial palette (forest, river, clay, amber, plus four
 * supporting earth tones) so categories stay distinct but on-brand.
 * They read on both paper and espresso backgrounds.
 */
export const EARTH = {
  forest: "#24573B",
  river: "#1D6A85",
  clay: "#A84B26",
  amber: "#D97706",
  moss: "#6B7F2A",
  plum: "#7A4E7E",
  ochre: "#A4762C",
  slate: "#3F5F73",
  danger: "#B91C1C",
  espresso: "#14120F",
  paper: "#FAF7F2",
} as const;

/** Eight distinct earth tones, in a fixed order, for categorical data. */
export const CATEGORICAL = [
  EARTH.forest,
  EARTH.river,
  EARTH.clay,
  EARTH.amber,
  EARTH.moss,
  EARTH.plum,
  EARTH.ochre,
  EARTH.slate,
] as const;

/** Stable colour for any string key (user id, category name). */
export function categoricalFor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return CATEGORICAL[h % CATEGORICAL.length];
}
