/**
 * Sections on /me (P8.1) and how `?tab=` maps onto them. Old links
 * (`?tab=friends`, `?tab=permits`, `?tab=expeditions` …) keep working.
 */
export const ME_SECTIONS = ["trips", "documents", "garage", "saved", "settings"] as const;
export type MeSection = (typeof ME_SECTIONS)[number];

export const SETTINGS_PANES = ["profile", "notifications", "interests", "friends", "blocked"] as const;
export type SettingsPane = (typeof SETTINGS_PANES)[number];

const ALIASES: Record<string, MeSection> = {
  expeditions: "trips",
  rides: "trips",
  passport: "trips",
  glovebox: "documents",
  permits: "documents",
  vault: "documents",
  bookmarks: "saved",
  offline: "saved",
};

const SETTINGS_ALIASES: Record<string, SettingsPane> = {
  match: "interests",
  account: "profile",
};

export interface MeTab {
  section: MeSection;
  /** Only meaningful when section is "settings". */
  pane: SettingsPane;
}

export function resolveMeTab(raw: string | null | undefined): MeTab {
  const tab = (raw ?? "").toLowerCase();
  const pane = (SETTINGS_PANES as readonly string[]).includes(tab)
    ? (tab as SettingsPane)
    : SETTINGS_ALIASES[tab];
  if (pane) return { section: "settings", pane };
  if ((ME_SECTIONS as readonly string[]).includes(tab)) return { section: tab as MeSection, pane: "profile" };
  return { section: ALIASES[tab] ?? "trips", pane: "profile" };
}

/** The `?tab=` value to write back: the pane name inside Settings, so links are shareable. */
export function meTabParam({ section, pane }: MeTab): string {
  return section === "settings" && pane !== "profile" ? pane : section;
}
