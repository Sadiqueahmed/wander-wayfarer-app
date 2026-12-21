/**
 * RouteEventBanner — Smart Route Event Detection. Speaks only when the trip's
 * dates overlap a festival whose venue (or region) the route passes through.
 */
import { useBackToHere } from "@/lib/planner/backToTrip";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PartyPopper, Plus, BedDouble } from "lucide-react";
import type { RouteData, TripData } from "@/types";
import type { NortheastEvent } from "@/types/event";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { eventsOnRoute, tripWindow } from "@/lib/events/routeOverlap";
import { eventLifecycle, formatEventDates } from "@/lib/events/lifecycle";

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";
/** Above this match radius the festival is region-wide, not a single venue. */
const REGIONAL_RADIUS_KM = 30;

const STATUS_NOTE: Record<string, string> = {
  fixed_annual: "held on these dates every year",
  expected: "usual dates, not yet confirmed",
};

interface Props {
  routeData: RouteData;
  tripData: TripData;
  durationMin: number | null;
  onAddStop: (halt: { key: string; name: string; address: string; lat: number; lng: number }) => void;
}

const RouteEventBanner = ({ routeData, tripData, durationMin, onAddStop }: Props) => {
  const backHere = useBackToHere();
  const events = useNortheastEvents();
  const line = routeData.coordinates;
  const trip = tripWindow(tripData, durationMin);
  if (!line || line.length < 2 || !trip) return null;

  const hits = eventsOnRoute(events, line, trip.start, trip.end);
  if (hits.length === 0) return null;

  const addStop = (e: NortheastEvent) => {
    if (e.latitude == null || e.longitude == null) return;
    onAddStop({ key: e.slug, name: `${e.name}: ${e.plan_destination}`, address: e.venue, lat: e.latitude, lng: e.longitude });
    toast.success(`${e.plan_destination} added as a stop`, { description: `For ${e.name}.` });
  };

  return (
    <section
      className="rounded-2xl p-4 space-y-3"
      style={{ background: "hsl(var(--brand) / 0.07)", border: "1px solid hsl(var(--brand) / 0.25)" }}
      aria-label="Festivals on your route"
    >
      {hits.map(({ event: e, distanceKm, tripDay }) => {
        const regional = e.match_radius_km > REGIONAL_RADIUS_KM;
        const live = eventLifecycle(e) === "live_now";
        const where = regional
          ? `celebrated across the region (${e.venue.replace(/^Across /, "")})`
          : distanceKm < 3
            ? `${e.venue}, on your route`
            : `${e.venue}, ${Math.round(distanceKm)} km off your route`;
        return (
          <div key={e.slug} className="space-y-1.5">
            <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: "hsl(var(--primary))" }}>
              <PartyPopper className="h-4 w-4 shrink-0" />
              {live ? `${e.name} is on now` : `${e.name} overlaps your trip`}
            </p>
            <p className="text-xs leading-relaxed" style={{ color: INK }}>
              <span className="font-mono tabular-nums">{formatEventDates(e)}</span>
              {STATUS_NOTE[e.date_status] && <span style={{ color: MUTED }}> ({STATUS_NOTE[e.date_status]})</span>}
              {" · "}
              {where}
              {" · "}
              <span className="font-mono tabular-nums">trip day {tripDay}</span>
            </p>
            {e.travel_notes && (
              <p className="text-xs leading-relaxed" style={{ color: MUTED }}>
                {e.travel_notes}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-0.5">
              {!regional && (
                <button
                  onClick={() => addStop(e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                  style={{ background: INK, color: "hsl(var(--paper))" }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add {e.plan_destination.split(",")[0]} as a stop
                </button>
              )}
              <Link
                to="/stays"
            state={backHere}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-card"
                style={{ color: INK, border: "1px solid hsl(var(--foreground) / 0.12)" }}
              >
                <BedDouble className="h-3.5 w-3.5" /> Find stays early
              </Link>
            </div>
          </div>
        );
      })}
    </section>
  );
};

export default RouteEventBanner;
