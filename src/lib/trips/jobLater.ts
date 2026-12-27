/**
 * Later, on this phone: the permit jobs a rider put off on a trip's Ready card,
 * and the day each comes back (src/lib/trips/tripJobs.ts laterUntil). Only a
 * reminder's order changes, so it stays on the phone, not the account.
 */
import { useCallback, useState } from "react";
import type { Later } from "@/lib/trips/tripJobs";

const key = (tripId: string) => `tripweave.jobLater.${tripId}`;

function read(tripId: string): Later {
  try {
    const raw = window.localStorage.getItem(key(tripId));
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === "object" ? (v as Later) : {};
  } catch {
    return {};
  }
}

function write(tripId: string, later: Later) {
  try {
    if (Object.keys(later).length) window.localStorage.setItem(key(tripId), JSON.stringify(later));
    else window.localStorage.removeItem(key(tripId));
  } catch {
    // Full or blocked storage: Later just doesn't stick.
  }
}

export function useJobLater(tripId: string) {
  const [later, setLater] = useState<Later>(() => read(tripId));
  const set = useCallback(
    (jobId: string, until: string | null) => {
      setLater((cur) => {
        const next = { ...cur };
        if (until) next[jobId] = until;
        else delete next[jobId];
        write(tripId, next);
        return next;
      });
    },
    [tripId],
  );
  return { later, set };
}
