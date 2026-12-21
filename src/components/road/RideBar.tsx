/**
 * The ride bar (R1.57b), right above Ride Mode's map during a ride: what the
 * ride is, how long it's been going, how far is left on the route, how many
 * are riding, and the join code with Share, near the map, never on it
 * (owner, 2026-12-19: the code was lost in the middle of the page).
 * Beside it, Family sends the family watch link (owner couldn't find it at
 * the bottom of Ride Mode, 2026-12-21), making one first if there's none.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Home, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LiveRide } from "@/hooks/useLiveRide";
import { useSendToFamily } from "@/hooks/useTellHome";
import { projectOntoRoute } from "@/lib/geo/corridor";
import { lineLengthKm } from "@/lib/route-intel/scarcity";
import { canShare, shareRideInvite } from "@/lib/rideShare";
import { ridingForText } from "@/lib/startRide";
import type { LatLng } from "@/types";

/** A route this far off doesn't count you as on it (no "km left"). */
const ON_ROUTE_KM = 5;

const kmLeftText = (km: number) => (km < 1 ? "Almost there" : `${km < 10 ? km.toFixed(1) : Math.round(km)} km to go`);

interface Props {
  ride: LiveRide;
  riders: number;
  here: LatLng | null;
  userId: string;
  myName: string;
  online: boolean;
}

const RideBar = ({ ride, riders, here, userId, myName, online }: Props) => {
  const family = useSendToFamily(userId, myName);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const total = useMemo(() => (ride.route.length >= 2 ? lineLengthKm(ride.route) : 0), [ride.route]);
  // Rounded to 100 m so a GPS wobble doesn't redraw the bar.
  const hereKey = here ? `${here.lat.toFixed(3)},${here.lng.toFixed(3)}` : "";
  const left = useMemo(() => {
    if (!here || total === 0) return null;
    const hit = projectOntoRoute(here, ride.route);
    return hit && hit.distanceKm <= ON_ROUTE_KM ? Math.max(0, total - hit.alongKm) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `here` changes every fix; 100 m steps are enough
  }, [hereKey, ride.route, total]);

  const facts = [ridingForText(ride.startedAt, now), `${riders} rider${riders === 1 ? "" : "s"}`, left !== null ? kmLeftText(left) : null].filter(Boolean);

  return (
    <section aria-label="This ride" className="ride-card flex items-center gap-3 rounded-3xl p-3 pl-4" data-testid="ride-bar">
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-foreground">{ride.title}</p>
        <p className="truncate text-sm text-muted-foreground">
          {facts.join(" · ")}
          {ride.eventId && (
            <>
              {" · "}
              <Link to={`/convoys/${ride.eventId}`} className="font-medium text-primary">
                Convoy
              </Link>
            </>
          )}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => void shareRideInvite(ride.title, ride.joinCode)}
        className="h-auto min-h-12 shrink-0 flex-col gap-0 rounded-2xl px-3 py-1.5"
        aria-label={`Share the join code ${ride.joinCode.split("").join(" ")}`}
      >
        <span className="font-mono text-lg font-bold leading-tight tracking-[0.18em] text-foreground">{ride.joinCode}</span>
        <span className="flex items-center gap-1 text-xs font-medium text-primary">
          {canShare() ? <Share2 className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          {canShare() ? "Share code" : "Copy invite"}
        </span>
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={family.send}
        disabled={family.loading || family.pending || (!online && family.count === 0)}
        className="h-auto min-h-12 shrink-0 flex-col gap-0.5 rounded-2xl px-2.5 py-1.5"
        aria-label="Send your family a link to follow this ride"
        data-testid="send-to-family"
      >
        {family.pending ? (
          <Loader2 className="h-5 w-5 animate-spin text-foreground" aria-hidden="true" />
        ) : (
          <Home className="h-5 w-5 text-foreground" aria-hidden="true" />
        )}
        <span className="text-xs font-medium text-primary">Family</span>
      </Button>
    </section>
  );
};

export default RideBar;
