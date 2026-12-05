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
