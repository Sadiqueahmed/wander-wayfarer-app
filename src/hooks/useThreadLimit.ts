import { useCallback, useEffect, useRef, useState } from "react";
import { THREAD_PAGE } from "@/lib/threadPage";

/**
 * How many of a thread's newest rows to load. It starts at one page, grows by
 * a page on `loadEarlier`, and goes back to one page when the thread changes.
 * `limitRef` is for the query function to read.
 */
export function useThreadLimit(threadId: string | null | undefined) {
  const [limit, setLimit] = useState(THREAD_PAGE);
  const limitRef = useRef(THREAD_PAGE);
  const [forId, setForId] = useState(threadId);
  if (forId !== threadId) {
    setForId(threadId);
    setLimit(THREAD_PAGE);
    limitRef.current = THREAD_PAGE;
  }

  const loadEarlier = useCallback(() => {
    limitRef.current += THREAD_PAGE;
    setLimit(limitRef.current);
  }, []);

  return { limit, limitRef, loadEarlier };
}

/**
 * The query key stays the same when the limit grows (realtime patches that
 * key), so refetch once the bigger limit is in place.
 */
export function useRefetchOnGrow(limit: number, refetch: () => unknown) {
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  useEffect(() => {
    if (limit > THREAD_PAGE) refetchRef.current();
  }, [limit]);
}
