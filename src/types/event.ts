import type { Tables } from "@/integrations/supabase/types";

/**
 * How sure we are of an edition's dates:
 *  - confirmed:    announced for this edition (source_url cites it)
 *  - fixed_annual: a traditional festival held on the same calendar dates every year
 *  - expected:     the usual window; this year's dates not yet announced
 */
export type DateStatus = "confirmed" | "fixed_annual" | "expected";

/** One edition of a festival, from `public.northeast_events` or the bundled seed. */
export type NortheastEvent = Tables<"northeast_events">;

/** Lifecycle, derived from dates (IST): upcoming → live_now → concluded. */
export type EventLifecycle = "upcoming" | "live_now" | "concluded";
