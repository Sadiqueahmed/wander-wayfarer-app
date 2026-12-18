/**
 * The Explore map's place card: photo, kind and state, best season, Save, and
 * two actions: Plan a trip here (the planner with this place as the
 * destination) and View (the place page). On desktop it's rendered into the
 * Mapbox popup; on phones and tablets it sits across the top of the map.
 * Same shape as the stays map card (StayPopupCard).
 */
import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, CalendarDays, Clock, Mountain, Navigation, Users, X } from "lucide-react";
import { SaveButton } from "@/components/design";
import PhotoCredit from "@/components/PhotoCredit";
import { useCafeDetails } from "@/hooks/useCafe";
import { cafeCardLine, confirmedLine, rideFrom, rideTimeLabel } from "@/lib/cafes";
import { placeCardInfo } from "@/lib/explore/placeCard";
import { lastKnownFix } from "@/lib/native/geo";
import { cn } from "@/lib/utils";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";

const action =
  "inline-flex h-9 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:h-8";

interface Props {
  place: ExplorePlace;
  /** Shows a close button (the phone card across the top of the map). */
  onClose?: () => void;
  className?: string;
}

const PlacePopupCard = ({ place, onClose, className }: Props) => {
  const info = placeCardInfo(place);
  return (
    <div className={cn("relative w-64 overflow-hidden rounded-xl bg-card text-foreground", className)} data-testid="place-card">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-espresso shadow-sm"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {info.image ? (
        <div className={cn("relative bg-espresso", onClose ? "aspect-[5/2]" : "aspect-[16/9]")}>
          <img src={info.image.src} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
          {info.image.credit && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/70 to-transparent px-2.5 pb-1 pt-5">
              <PhotoCredit photo={info.image.credit} light />
            </div>
          )}
        </div>
      ) : (
        <div className="flex h-14 items-center justify-center bg-gradient-to-br from-muted to-primary/[0.06]">
          <Mountain className="h-5 w-5 text-muted-foreground/40" aria-hidden="true" />
        </div>
      )}
      <div className="space-y-2 p-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-primary">{info.meta}</p>
            <p className="font-display text-base font-semibold leading-snug [overflow-wrap:anywhere]">{place.name}</p>
          </div>
          <SaveButton kind="place" id={place.id} name={place.name} className="shrink-0 border border-border bg-card" />
        </div>
        {place.category === "cafe" && <CafeLines place={place} />}
        {(info.season || info.community) && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {info.season && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {info.season}
              </span>
            )}
            {info.community && (
              <span className="inline-flex items-center gap-1 text-river">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Added by a rider
              </span>
            )}
          </p>
        )}
        <div className="flex gap-2">
          <Link to={info.planHref} className={`${action} flex-1 bg-secondary text-secondary-foreground hover:opacity-90`}>
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            Plan a trip here
          </Link>
          <Link to={info.viewHref} className={`${action} border border-border hover:bg-muted`}>
            View
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};

/** A cafe's card (R1.45d, mockup screen 3): ride time, opening time and when a rider confirmed it. */
const CafeLines = ({ place }: { place: ExplorePlace }) => {
  const { data: details } = useCafeDetails(place.id);
  const fix = lastKnownFix();
  const ride = place.lngLat
    ? rideFrom({ lng: place.lngLat[0], lat: place.lngLat[1] }, fix ? { lat: fix.lat, lng: fix.lng } : null)
    : null;
  const hours = details ? cafeCardLine(details) : "";
  const first = [ride ? rideTimeLabel(ride.minutes) : null, hours || null].filter(Boolean).join(" · ");
  return (
    <div className="space-y-1 text-xs text-muted-foreground" data-testid="cafe-lines">
      {first && (
        <p className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {first.charAt(0).toUpperCase() + first.slice(1)}
        </p>
      )}
      <p className="flex items-center gap-1">
        <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {confirmedLine(details?.last_confirmed_at, undefined, details?.confirmed_by)}
      </p>
    </div>
  );
};

export default PlacePopupCard;
