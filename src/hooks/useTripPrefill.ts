import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { TripState } from '@/hooks/useTripState';
import { searchPlaces } from '@/lib/mapbox/geocoding';
import { locate } from '@/lib/planner/locate';
import { templateById, templateToWaypoints, type TripTemplate } from '@/data/tripTemplates';
import { readPrefill, withLocatedStart, withPrefilledEnds, type PlanTarget, type ViaStop } from '@/lib/planner/prefill';
import { fetchSharedTrip } from '@/hooks/useSharedTrip';
import { sharedToWaypoints, type SharedTrip } from '@/lib/share/tripShare';

/* ------------------------------------------------------------------ */
/*  Fill the planner from a "Plan a trip" link (see lib/planner/prefill) */
/*  Returns the saved trip or the template the link asks for, if any.   */
/* ------------------------------------------------------------------ */

export interface PrefillResult {
  /** A saved trip to open (useTripPlanner opens it). */
  tripId?: string;
  /** The template whose stops were loaded; PlanTrip puts its days in Days. */
  template?: TripTemplate;
  /** The shared trip being copied, once it has loaded; PlanTrip puts its days in Days. */
  shared?: SharedTrip;
  /** A stop to add to the opened trip (a cafe's "Add as stop"); useTripPlanner adds it. */
  via?: ViaStop;
  /** Plan was opened from a link (a place, template, shared trip or saved trip), not plain /plan. */
  hasLink: boolean;
}

export function useTripPrefill(state: TripState): PrefillResult {
  const [searchParams, setSearchParams] = useSearchParams();
  // Read once: the one-time params are cleared from the URL after they're applied.
  // `trip=` stays, so Back from Permits or Stays reopens the same trip.
  const [prefill] = useState(() => readPrefill(searchParams));
  const [template] = useState(() => templateById(prefill?.templateId));
  const [shared, setShared] = useState<SharedTrip>();

  useEffect(() => {
    if (!prefill) return;
    setSearchParams(prefill.tripId ? { trip: prefill.tripId } : {}, { replace: true });
    if (prefill.tripId) return; // useTripPlanner opens the saved trip.

    if (template) {
      const stops = templateToWaypoints(template);
      state.setTripData((prev) => ({
        ...prev,
        title: template.title,
        startLocation: template.from,
        endLocation: template.to,
        startDate: prefill.startDate ?? prev.startDate,
        endDate: prefill.endDate ?? prev.endDate,
      }));
      state.setWaypoints(stops);
      return;
    }
    if (prefill.sharedSlug) {
      let stale = false;
      void fetchSharedTrip(prefill.sharedSlug)
        .catch(() => null)
        .then((trip) => {
          if (stale) return;
          if (!trip || trip.stops.length < 2) {
            toast("That trip isn't shared any more", { description: 'Plan your own, or start from a trip template.' });
            return;
          }
          state.setTripData((prev) => ({
            ...prev,
            title: trip.title,
            description: trip.description ?? '',
            startLocation: trip.stops[0].name,
            endLocation: trip.stops[trip.stops.length - 1].name,
          }));
          state.setWaypoints(sharedToWaypoints(trip));
          setShared(trip);
        });
      return () => {
        stale = true;
      };
    }
    if (prefill.templateId) {
      toast("That trip template isn't available", { description: 'Pick another one from the home page, or plan your own.' });
      return;
    }

    const { to, from } = prefill;
    let cancelled = false;

    state.setTripData((prev) => ({
      ...prev,
      // No title from the link: the route names the trip (lib/planner/tripTitle).
      title: prefill.title ?? prev.title,
      startLocation: from?.name ?? prev.startLocation,
      endLocation: to?.name ?? prev.endLocation,
      startDate: prefill.startDate ?? prev.startDate,
      endDate: prefill.endDate ?? prev.endDate,
      travelers: prefill.travelers ?? prev.travelers,
    }));
    state.setWaypoints((prev) => withPrefilledEnds(prev, { to, from }));

    // A place sent by name only: look up its coordinates so the route can draw.
    const resolve = async (t: PlanTarget | undefined, type: 'start' | 'end') => {
      if (!t || t.lat !== undefined) return;
      const [hit] = await searchPlaces(t.name, { limit: 1 }).catch(() => []);
      if (cancelled || !hit) return;
      state.setWaypoints((prev) =>
        prev.map((wp) =>
          wp.type === type && wp.name === t.name && wp.lat === 0 ? { ...wp, lat: hit.lat, lng: hit.lng, address: hit.address } : wp,
        ),
      );
    };
    void resolve(to, 'end');
    void resolve(from, 'start');

    // No start given: start from where the rider is, if they allow it.
    if (prefill.locate) {
      void locate().then((here) => {
        if (cancelled) return;
        if (here) {
          state.setWaypoints((prev) => withLocatedStart(prev, here));
          state.setTripData((prev) => (prev.startLocation ? prev : { ...prev, startLocation: here.name }));
        } else {
          toast('Set your starting point', { description: "We couldn't get your location. Type where you're starting from." });
        }
      });
    }

    return () => {
      cancelled = true;
    };
    // Run once, for the link the planner was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { tripId: prefill?.tripId, template, shared, via: prefill?.tripId ? prefill.via : undefined, hasLink: !!prefill };
}
