/**
 * Contributor credit (P8.3): what a rider has added to the map and what they
 * confirmed for other riders. Read straight from the public tables; nothing
 * new is stored.
 */
import { supabase } from "@/integrations/supabase/client";

export type Verification = "verified" | "community";

export interface AddedItem {
  id: string;
  kind: "place" | "help";
  name: string;
  /** Explore slug for places; null for help points (they live on /road). */
  slug: string | null;
  verification: Verification;
  confirmations: number;
  createdAt: string;
}

export interface ConfirmedItem {
  id: string;
  kind: "place" | "help";
  name: string;
  slug: string | null;
  /** Whether the place is verified now, so the confirmation helped get it there. */
  verification: Verification;
  confirmedAt: string;
}

export interface Contributions {
  added: AddedItem[];
  confirmed: ConfirmedItem[];
}

export interface ContributionSummary {
  added: number;
  /** Added by this rider and verified since (by riders or an admin). */
  addedVerified: number;
  /** Added and still waiting for confirmations. */
  addedWaiting: number;
  /** Places and help points this rider confirmed for someone else. */
  confirmed: number;
  /** Of those, how many are verified now. */
  helpedVerify: number;
}

const byNewest = <T,>(key: (t: T) => string) => (a: T, b: T) => key(b).localeCompare(key(a));

export function summarize({ added, confirmed }: Contributions): ContributionSummary {
  const addedVerified = added.filter((a) => a.verification === "verified").length;
  return {
    added: added.length,
    addedVerified,
    addedWaiting: added.length - addedVerified,
    confirmed: confirmed.length,
    helpedVerify: confirmed.filter((c) => c.verification === "verified").length,
  };
}

export const hasContributions = (c: Contributions) => c.added.length > 0 || c.confirmed.length > 0;

/** Where a contribution opens: the place page, or the help section on Road. */
export const contributionHref = (item: { kind: "place" | "help"; slug: string | null; id: string }) =>
  item.kind === "place" ? `/explore/${item.slug ?? item.id}` : "/road#help";

const asVerification = (v: string | null | undefined): Verification => (v === "verified" ? "verified" : "community");

type Joined<T> = T | T[] | null;
const one = <T,>(j: Joined<T>): T | null => (Array.isArray(j) ? j[0] ?? null : j);

export async function fetchContributions(userId: string): Promise<Contributions> {
  const [places, helps, placeConfs, helpConfs] = await Promise.all([
    supabase
      .from("destinations")
      .select("id, name, slug, verification, confirmations, created_at")
      .eq("added_by", userId),
    supabase
      .from("help_points")
      .select("id, name, verification, confirmations, created_at")
      .eq("added_by", userId),
    supabase
      .from("place_confirmations")
      .select("created_at, destinations(id, name, slug, verification)")
      .eq("user_id", userId),
    supabase
      .from("help_point_confirmations")
      .select("created_at, help_points(id, name, verification)")
      .eq("user_id", userId),
  ]);

  for (const r of [places, helps, placeConfs, helpConfs]) if (r.error) throw r.error;

  const added: AddedItem[] = [
    ...(places.data ?? []).map((p) => ({
      id: p.id,
      kind: "place" as const,
      name: p.name,
      slug: p.slug ?? null,
      verification: asVerification(p.verification),
      confirmations: p.confirmations ?? 0,
      createdAt: p.created_at,
    })),
    ...(helps.data ?? []).map((h) => ({
      id: h.id,
      kind: "help" as const,
      name: h.name,
      slug: null,
      verification: asVerification(h.verification),
      confirmations: h.confirmations ?? 0,
      createdAt: h.created_at,
    })),
  ].sort(byNewest((a) => a.createdAt));

  const confirmed: ConfirmedItem[] = [];
  for (const c of placeConfs.data ?? []) {
    const d = one(c.destinations as Joined<{ id: string; name: string; slug: string | null; verification: string }>);
    if (d) confirmed.push({ id: d.id, kind: "place", name: d.name, slug: d.slug, verification: asVerification(d.verification), confirmedAt: c.created_at });
  }
  for (const c of helpConfs.data ?? []) {
    const h = one(c.help_points as Joined<{ id: string; name: string; verification: string }>);
    if (h) confirmed.push({ id: h.id, kind: "help", name: h.name, slug: null, verification: asVerification(h.verification), confirmedAt: c.created_at });
  }
  confirmed.sort(byNewest((c) => c.confirmedAt));

  return { added, confirmed };
}
