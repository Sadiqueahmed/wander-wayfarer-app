/**
 * Cafe facts on a cafe's place page (R1.45, mockup screen 2): hours, bike
 * parking, a road note, and when a rider last confirmed it's open, with
 * "Still open?" for riders who were just there.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Bike, Clock, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useCafeDetails } from "@/hooks/useCafe";
import { bikeParkingLabel, cafeHoursLine, cafeStatusNote, confirmedLine, distanceLine, rideFrom, rideTimeLabel } from "@/lib/cafes";
import { lastKnownFix } from "@/lib/native/geo";
import { cn } from "@/lib/utils";
import StillOpenSheet from "./StillOpenSheet";

const Fact = ({ icon: Icon, children, sub }: { icon: React.ElementType; children: React.ReactNode; sub?: React.ReactNode }) => (
  <li className="flex items-start gap-2.5 text-sm text-foreground">
    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    <span className="min-w-0">
      {children}
      {sub && <span className="mt-0.5 block text-muted-foreground">{sub}</span>}
    </span>
  </li>
);

interface Props {
  destinationId: string;
  cafeName: string;
  /** [lng, lat]: with it, the card leads with how far the ride is. */
  lngLat?: [number, number] | null;
}

const CafeFacts = ({ destinationId, cafeName, lngLat }: Props) => {
  const { user } = useAuth();
  const { data: details, isLoading } = useCafeDetails(destinationId);
  const [asking, setAsking] = useState(false);

  if (isLoading) return <Skeleton className="h-32 w-full rounded-xl" />;

  const hours = cafeHoursLine(details);
  const parking = bikeParkingLabel(details?.bike_parking);
  const note = cafeStatusNote(details?.status);
  const closedForGood = details?.status === "closed_for_good";
  const confirmed = !!details?.last_confirmed_at;
  // From the rider if we already know where they are (never asks), else the nearest hub town.
  const fix = lastKnownFix();
  const ride = lngLat ? rideFrom({ lng: lngLat[0], lat: lngLat[1] }, fix ? { lat: fix.lat, lng: fix.lng } : null) : null;
  const rideSub = ride ? [`About ${rideTimeLabel(ride.minutes).slice(1)}`, details?.road_note].filter(Boolean).join(". ") : null;

  return (
    <section aria-label="Cafe details" className="rounded-xl border border-border bg-card p-4 sm:p-5">
      {note && (
        <p
          className={cn(
            "mb-4 flex items-start gap-2 rounded-lg p-3 text-sm text-foreground",
            closedForGood ? "bg-danger/10" : "bg-brand/10",
          )}
          role="note"
        >
          <AlertTriangle className={cn("mt-0.5 h-4 w-4 shrink-0", closedForGood ? "text-danger" : "text-brand")} aria-hidden="true" />
          {note}
        </p>
      )}

      {(ride || hours || parking || details?.road_note) && (
        <ul className="mb-4 space-y-3">
          {ride ? (
            <Fact icon={Route} sub={rideSub}>
              <span className="font-medium">{distanceLine(ride)}</span>
            </Fact>
          ) : (
            details?.road_note && <Fact icon={Route}>{details.road_note}</Fact>
          )}
          {hours && <Fact icon={Clock}>{hours}</Fact>}
          {parking && <Fact icon={Bike}>{parking}</Fact>}
        </ul>
      )}

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {confirmed && <BadgeCheck className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />}
          {confirmedLine(details?.last_confirmed_at)}
        </p>
        {!closedForGood &&
          (user ? (
            <Button variant="outline" className="h-11 shrink-0 sm:h-9" onClick={() => setAsking(true)}>
              Still open?
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Been here lately?{" "}
              <Link to="/auth" className="font-medium text-primary hover:underline">
                Sign in
              </Link>{" "}
              to say if it's open.
            </p>
          ))}
      </div>

      {user && (
        <StillOpenSheet open={asking} onOpenChange={setAsking} destinationId={destinationId} cafeName={cafeName} />
      )}
    </section>
  );
};

export default CafeFacts;
