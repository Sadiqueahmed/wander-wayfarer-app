/** Permit checklist types and the reminder logic (no Supabase, so tests can import it). */

export type PermitStatusValue = "not_applied" | "applied" | "received" | "expired";

export interface PermitRecord {
  id: string;
  state: string;
  status: PermitStatusValue;
  applied_date: string | null;
  received_date: string | null;
  expiry_date: string | null;
  trip_date: string | null;
  /** The saved trip it was tracked for (T0.3); null for old rows and ones tracked without a trip. */
  trip_id?: string | null;
}

export const daysUntil = (iso: string, now = new Date()) => {
  const start = new Date(now.toISOString().slice(0, 10));
  return Math.round((new Date(iso).getTime() - start.getTime()) / 86_400_000);
};

/** The one thing to tell the rider about a permit right now, if anything. */
export function permitReminder(p: PermitRecord, now = new Date()): { tone: "warn" | "bad"; text: string } | null {
  if (p.status === "received" && p.expiry_date) {
    const d = daysUntil(p.expiry_date, now);
    if (d < 0) return { tone: "bad", text: "This permit has expired." };
    if (d <= 3) return { tone: "warn", text: d === 0 ? "Expires today." : `Expires in ${d} day${d === 1 ? "" : "s"}.` };
  }
  if (p.status === "expired") return { tone: "bad", text: "This permit has expired. Apply again if you still need it." };
  if (p.status !== "received" && p.trip_date) {
    const d = daysUntil(p.trip_date, now);
    if (d >= 0 && d <= 7) {
      const when = d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`;
      return { tone: "warn", text: p.status === "not_applied" ? `Your trip starts ${when} and you haven't applied yet.` : `Your trip starts ${when}; the permit hasn't come through yet.` };
    }
  }
  return null;
}

/** Permits that need doing first (expired, then due soon), otherwise newest first as given. */
export function byUrgency<T extends PermitRecord>(permits: T[], now = new Date()): T[] {
  const rank = (p: T) => ({ bad: 0, warn: 1 })[permitReminder(p, now)?.tone ?? ""] ?? 2;
  return permits.map((p, i) => ({ p, i, r: rank(p) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.p);
}

/**
 * One record per state, for the permits page or a trip (T0.3).
 * With a trip: that trip's own row wins, else a row tracked without a trip
 * (older rows, the Permits page on its own); another trip's row doesn't count.
 * Without a trip: the newest row per state. `permits` comes newest first.
 */
export function permitsByState<T extends PermitRecord>(permits: readonly T[], tripId?: string | null): Map<string, T> {
  const out = new Map<string, T>();
  for (const p of permits) {
    const have = out.get(p.state);
    if (!tripId) {
      if (!have) out.set(p.state, p);
      continue;
    }
    if (p.trip_id === tripId) {
      if (have?.trip_id !== tripId) out.set(p.state, p);
    } else if (!p.trip_id && !have) {
      out.set(p.state, p);
    }
  }
  return out;
}
