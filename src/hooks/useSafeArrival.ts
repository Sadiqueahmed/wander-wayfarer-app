/**
 * Safe arrival (R1.57c), the stateful side: the km log while riding, the
 * summary shown after the ride, and "arrive" / "end" with both written down.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useArriveSafe, useLeaveLiveRide, type LiveRide } from "@/hooks/useLiveRide";
import { liveRideErrorMessage } from "@/lib/liveRide";
import { buzz } from "@/lib/native/haptics";
import type { Fix } from "@/lib/ride";
import { addToLog, readLog, readSummary, writeLog, writeSummary, type RideSummary } from "@/lib/safeArrival";

/* ─── the summary, shared by the header sheet, the nudge and the card ─── */

const listeners = new Set<() => void>();
let cached: RideSummary | null | undefined;

const summaryStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get(): RideSummary | null {
    if (cached === undefined) cached = readSummary();
    return cached;
  },
  set(s: RideSummary | null) {
    cached = s;
    writeSummary(s);
    listeners.forEach((fn) => fn());
  },
};

export const useRideSummary = () => useSyncExternalStore(summaryStore.subscribe, summaryStore.get, () => null);
export const clearRideSummary = () => summaryStore.set(null);

/** Km ridden on this phone, from accepted GPS fixes (no server, no trail kept). */
export function useRideLog(rideId: string | null, fix: Fix | null) {
  useEffect(() => {
    if (!rideId || !fix) return;
    const before = readLog(rideId);
    const after = addToLog(before, fix);
    if (after !== before) writeLog(after);
  }, [rideId, fix]);
}

/** One more check-in for the summary. */
export function countCheckin(rideId: string) {
  const log = readLog(rideId);
  writeLog({ ...log, checkins: log.checkins + 1 });
}

/**
 * "I've arrived safe" and "end / leave without arriving", each leaving a
 * summary behind. `ride` is the live ride; `place` the arrival's place name.
 */
export function useFinishRide(ride: LiveRide | null | undefined, isOwner: boolean) {
  const arrive = useArriveSafe();
  const leave = useLeaveLiveRide();

  const summarise = useCallback(
    (arrived: boolean, place: string | null): RideSummary | null => {
      if (!ride) return null;
      const log = readLog(ride.id);
      return {
        rideId: ride.id,
        title: ride.title,
        arrived,
        place,
        startedAt: ride.startedAt,
        endedAt: new Date().toISOString(),
        km: log.last ? log.km : null,
        checkins: log.checkins,
      };
    },
    [ride],
  );

  const arriveSafe = useCallback(
    (place: string | null, done?: () => void) => {
      if (!ride) return;
      buzz("tap");
      arrive.mutate(
        { id: ride.id, place, isOwner },
        {
          onSuccess: (res) => {
            summaryStore.set(summarise(true, place));
            if (res.fallback) toast.success("Ride ended. Send home that you've arrived: the button is below.");
            else if (!res.ended && isOwner) toast.success("You're in. The ride stays on until the others arrive.");
            else toast.success("Arrived safe. Your family links and group can see it.");
            done?.();
          },
          onError: (e) => toast.error(liveRideErrorMessage(e)),
        },
      );
    },
    [ride, isOwner, arrive, summarise],
  );

  const endWithout = useCallback(
    (done?: () => void) => {
      if (!ride) return;
      buzz("tap");
      leave.mutate(
        { id: ride.id, end: isOwner },
        {
          onSuccess: () => {
            // The leader who already arrived, now ending it for the rest: keep "Arrived safe".
            const prev = summaryStore.get();
            if (!(prev?.rideId === ride.id && prev.arrived)) summaryStore.set(summarise(false, null));
            toast.success(isOwner ? "Ride ended. Everyone's positions are deleted." : "You've left the ride.");
            done?.();
          },
          onError: (e) => toast.error(liveRideErrorMessage(e)),
        },
      );
    },
    [ride, isOwner, leave, summarise],
  );

  return { arriveSafe, endWithout, busy: arrive.isPending || leave.isPending };
}
