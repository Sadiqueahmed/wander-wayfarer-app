/**
 * R1.35: asks one search per point along a route, a few at a time, and
 * retries the points a busy server refused. Pure (no app imports), so it's
 * tested without the Supabase client.
 */

/** Searches in flight at once: kind to the public Overpass servers. */
const CONCURRENCY = 3;

interface Sweep<T> {
  items: T[];
  /** Search points that failed; their stretch of road may be missing places. */
  failed: number;
}

type Center = { lat: number; lng: number };

export interface Progress<T> {
  items: T[];
  /** Search points answered so far, of `total`. */
  done: number;
  total: number;
}

/** Wait before asking a busy Overpass again for the points it refused. */
const RETRY_AFTER_MS = 2_000;

/**
 * One search per point, a few at a time. A failed point doesn't sink the rest:
 * once the others are done, the failed ones are asked again, two at a time
 * (busy Overpass servers answer 502 under load and recover within seconds).
 * `onProgress` gets everything found so far after each answer, so pins show
 * up stretch by stretch instead of after the slowest one.
 */
export async function sweep<T>(
  centers: Center[],
  fetchOne: (c: Center, signal: AbortSignal) => Promise<T[]>,
  signal: AbortSignal,
  retryAfterMs = RETRY_AFTER_MS,
  onProgress?: (p: Progress<T>) => void,
): Promise<Sweep<T>> {
  let done = 0;
  const items: T[] = [];
  const run = async (list: Center[], concurrency: number): Promise<Center[]> => {
    const failed: Center[] = [];
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const c = list[next++];
        try {
          items.push(...(await fetchOne(c, signal)));
          done++;
          onProgress?.({ items: [...items], done, total: centers.length });
        } catch (e) {
          if (signal.aborted) throw e;
          failed.push(c);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, worker));
    return failed;
  };
  let failed = await run(centers, CONCURRENCY);
  if (failed.length > 0) {
    await new Promise((r) => setTimeout(r, retryAfterMs));
    if (signal.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
    failed = await run(failed, 2);
  }
  if (centers.length > 0 && failed.length === centers.length) throw new Error("OpenStreetMap isn't answering right now.");
  return { items, failed: failed.length };
}
