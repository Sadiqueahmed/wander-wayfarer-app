/** Small helpers for the Community home's side column (redesign slice a). */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The calendar tile ("Nov" / "27"). A plain date ("2026-12-01") is read as that
 * day, with no time-zone shift; a timestamp is shown in the rider's own zone.
 */
export function dateTile(value: string): { month: string; day: string } {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (plain) return { month: MONTHS[Number(plain[2]) - 1] ?? "", day: String(Number(plain[3])) };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { month: "", day: "" };
  return { month: MONTHS[d.getMonth()], day: String(d.getDate()) };
}

/** How many upcoming convoys ride to each festival, keyed by festival id. */
export function convoysByFestival(convoys: { festival_id: string | null }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of convoys) {
    if (c.festival_id) out.set(c.festival_id, (out.get(c.festival_id) ?? 0) + 1);
  }
  return out;
}

/** "1 convoy" / "3 convoys". */
export const convoyCount = (n: number) => `${n} ${n === 1 ? "convoy" : "convoys"}`;
