import { useCallback, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useTrips } from "@/hooks/useTrips";
import { pickCurrentTrip } from "@/lib/trips/tripStage";
import { nextTrip, nightDays, stayPoint, tripDetails, withNight, type AskDetails } from "@/lib/listings/askHost";
import type { Stay } from "@/types/stay";

const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Ask the host (Stays S3): what the sheet starts with, from the rider's
 * current trip (T0.3: the same trip Home shows; was the soonest dated one),
 * else their next dated trip, and "Add this night to my trip" when the night
 * is one of its days. Signed out, or with no trip, the sheet starts empty.
 */
export function useAskHost(stay: Stay) {
  const { user } = useAuth();
  const { trips, updateTrip } = useTrips();
  const trip = useMemo(() => (user ? (pickCurrentTrip(trips) ?? nextTrip(trips, todayIso())) : null), [user, trips]);
  const initial: AskDetails = useMemo(() => tripDetails(trip, stayPoint(stay)), [trip, stay]);

  /** The trip days these nights land on, or null when they aren't in the trip. */
  const daysFor = useCallback((d: AskDetails) => (trip?.trip_data?.dayPlans?.length ? nightDays(trip, d.date, d.nights) : null), [trip]);

  /** Writes the stay into the trip's days; returns the day numbers (1-based) it went on. */
  const addNight = useCallback(
    async (d: AskDetails): Promise<number[]> => {
      const days = daysFor(d);
      if (!trip?.trip_data || !days?.length) throw new Error("Those nights aren't in your trip.");
      const dayPlans = withNight(trip.trip_data.dayPlans, days, stay);
      await updateTrip(trip.id, { trip_data: { ...trip.trip_data, dayPlans } });
      return days.map((i) => i + 1);
    },
    [trip, daysFor, stay, updateTrip],
  );

  return { trip, initial, daysFor, addNight };
}
