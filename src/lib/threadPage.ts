/**
 * Chat and comment threads load the newest rows first, so the API's
 * 1,000-row cap (and our own page size) drops the oldest messages, never
 * the latest. The screen shows them oldest first.
 */
export const THREAD_PAGE = 200;

/** Newest-first rows from the API, turned into reading order. */
export function chronological<T>(rows: T[] | null | undefined): T[] {
  return (rows ?? []).slice().reverse();
}

/** A full page came back, so there may be older rows to load. */
export function mayHaveEarlier(fetched: number, limit: number): boolean {
  return fetched >= limit;
}
