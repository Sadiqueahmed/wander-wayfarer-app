export interface SeasonalOutlook {
  id: string;
  region: string;
  month: string;
  advice: string;
  intensity: "ideal" | "good" | "caution" | "avoid";
  details: string;
}

/** A major highway's usual character, not its live status. */
export interface TypicalHighway {
  id: string;
  name: string;
  from: string;
  to: string;
  typical: string;
  recommendation: string;
}
