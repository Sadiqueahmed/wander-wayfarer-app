/**
 * Listing reviews (P5.6): who may review, and when. Mirrors can_review_listing()
 * in the database, which has the final say; this only decides what to show.
 */

/** Today in India as "YYYY-MM-DD" (the database counts days in Asia/Kolkata). */
export function indiaDay(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The first day an enquiry lets its traveller review: check-in, or the day after they got in touch. */
export function reviewOpensOn(e: { start_date: string | null; created_at: string }): string {
  return e.start_date ?? addDays(indiaDay(new Date(e.created_at)), 1);
}

export type ReviewAccess =
  | { kind: "signed_out" }
  | { kind: "host" }
  | { kind: "no_enquiry" }
  | { kind: "not_yet"; opens: string }
  | { kind: "open" };

/** What the signed-in visitor can do on a listing's reviews. */
export function reviewAccess(opts: {
  signedIn: boolean;
  isHost: boolean;
  enquiries: readonly { start_date: string | null; created_at: string }[];
  today?: string;
}): ReviewAccess {
  if (!opts.signedIn) return { kind: "signed_out" };
  if (opts.isHost) return { kind: "host" };
  if (!opts.enquiries.length) return { kind: "no_enquiry" };
  const today = opts.today ?? indiaDay();
  const earliest = opts.enquiries.map(reviewOpensOn).sort()[0];
  return earliest <= today ? { kind: "open" } : { kind: "not_yet", opens: earliest };
}

/** "20 Nov" from "2026-11-20". */
export const shortDay = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
