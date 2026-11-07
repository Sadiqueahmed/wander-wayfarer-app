/**
 * Display formatting shared by the design-system components.
 * Pure functions: no React, easy to test.
 */

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** ₹1,500 (Indian digit grouping). */
export function formatINR(amount: number): string {
  return `₹${inr.format(Math.round(amount))}`;
}

/**
 * A price or price range. Returns null when there is no price, so callers
 * can show their own fallback (e.g. "Ask host").
 */
export function formatPriceRange(min?: number | null, max?: number | null): string | null {
  const lo = min ?? null;
  const hi = max ?? null;
  if (lo == null && hi == null) return null;
  if (lo == null) return `Up to ${formatINR(hi as number)}`;
  if (hi == null || hi === lo) return formatINR(lo);
  return `${formatINR(Math.min(lo, hi))}–${formatINR(Math.max(lo, hi))}`;
}

/** 850 m, 12.4 km, 1,240 km. */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 100) return `${Math.round(km * 10) / 10} km`;
  return `${inr.format(Math.round(km))} km`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDay(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  // Plain YYYY-MM-DD is a calendar day, not a UTC instant.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "12 Mar 2027", "12–15 Mar 2027", "28 Feb – 3 Mar 2027", "28 Dec 2026 – 2 Jan 2027". */
export function formatDateRange(start?: string | Date | null, end?: string | Date | null): string | null {
  const a = start ? parseDay(start) : null;
  const b = end ? parseDay(end) : null;
  if (!a && !b) return null;
  const one = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (!a || !b) return one((a ?? b) as Date);
  if (a.getTime() === b.getTime()) return one(a);
  if (a.getFullYear() !== b.getFullYear()) return `${one(a)} – ${one(b)}`;
  if (a.getMonth() !== b.getMonth()) {
    return `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  }
  return `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
}

/** Whole days between two dates, counting both ends (12–15 Mar = 4 days). */
export function dayCount(start?: string | Date | null, end?: string | Date | null): number | null {
  const a = start ? parseDay(start) : null;
  const b = end ? parseDay(end) : null;
  if (!a || !b) return null;
  const days = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
  return days > 0 ? days : null;
}
