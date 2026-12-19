/**
 * The Explore map's place card: photo, kind and state, the ride time from
 * where the rider rides from (the same time as the list), best season, Save,
 * and two actions: Plan a trip here (the planner with this place as the
 * destination) and View (the place page). On desktop it's rendered into the
 * Mapbox popup; on phones it fills a bottom sheet (layout "sheet", R1.53).
 * Same shape as the stays map card (StayPopupCard).
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, CalendarDays, Clock, Mountain, Navigation, Users, X } from "lucide-react";
import { SaveButton } from "@/components/design";
import PhotoCredit from "@/components/PhotoCredit";
import { useCafeDetails } from "@/hooks/useCafe";
import { cafeCardLine, confirmedLine, rideFrom, rideTimeLabel, type RideFrom } from "@/lib/cafes";
import { placeCardInfo } from "@/lib/explore/placeCard";
import { lastKnownFix } from "@/lib/native/geo";
import { cn } from "@/lib/utils";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";

const action =
  "inline-flex items-center justify-center gap-1 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** "~2h 10m ride from Shillong", "~25 min ride from your location". */
const rideLine = (r: RideFrom) => `${rideTimeLabel(r.minutes)} from ${r.fromName === "you" ? "your location" : r.fromName}`;

interface Props {
  place: ExplorePlace;
  /** The ride from the rider's "Riding from", as the list shows it. */
  ride?: RideFrom | null;
  /** "popup": the small desktop card. "sheet": fills a phone's bottom sheet, photo to the edges, 44px buttons. */
  layout?: "popup" | "sheet";
  /** Shows a close button over the photo. */
  onClose?: () => void;
  className?: string;
}

const PlacePopupCard = ({ place, ride = null, layout = "popup", onClose, className }: Props) => {
  const info = placeCardInfo(place);
  const sheet = layout === "sheet";
  return (
    <div
      className={cn("relative overflow-hidden bg-card text-foreground", sheet ? "w-full" : "w-64 rounded-xl", className)}
      data-testid="place-card"
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={cn(
            "absolute z-10 flex items-center justify-center rounded-full bg-paper/95 text-espresso shadow-[0_2px_8px_rgba(0,0,0,.3)] hover:bg-paper",
            sheet ? "right-3 top-3 h-11 w-11" : "right-2 top-2 h-8 w-8",
          )}
        >
          <X className={sheet ? "h-5 w-5" : "h-4 w-4"} aria-hidden="true" />
        </button>
      )}
      {sheet && (
        // The sheet's handle, over the photo so the card can start at the very top.
        <span className="absolute left-1/2 top-2 z-10 h-1.5 w-10 -translate-x-1/2 rounded-full bg-white/70 shadow-sm" aria-hidden="true" />
      )}
      {info.image ? (
        <div className={cn("relative bg-espresso", sheet ? "aspect-[16/9] max-h-[38dvh] w-full" : "aspect-[16/9]")}>
          {sheet ? (
            <SheetPhoto key={info.image.src} src={info.image.src} />
          ) : (
            <img src={info.image.src} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
          )}
          {info.image.credit && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/70 to-transparent px-2.5 pb-1 pt-5">
              <PhotoCredit photo={info.image.credit} light />
            </div>
          )}
        </div>
      ) : (
        <div className={cn("flex items-center justify-center bg-gradient-to-br from-muted to-primary/[0.06]", sheet ? "h-20" : "h-14")}>
          <Mountain className="h-5 w-5 text-muted-foreground/40" aria-hidden="true" />
        </div>
      )}
      <div className={cn(sheet ? "space-y-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4" : "space-y-2 p-3")}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-primary">{info.meta}</p>
            <p className={cn("font-display font-semibold leading-snug [overflow-wrap:anywhere]", sheet ? "text-xl" : "text-base")}>{place.name}</p>
          </div>
          <SaveButton kind="place" id={place.id} name={place.name} tone="card" className={cn("shrink-0", sheet && "h-11 w-11")} />
        </div>
        {ride && place.category !== "cafe" && (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground" data-testid="place-card-ride">
            <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {rideLine(ride)}
          </p>
        )}
        {place.category === "cafe" && <CafeLines place={place} ride={ride} />}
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
        <div className={cn("flex gap-2", sheet && "pt-1")}>
          <Link
            to={info.planHref}
            className={cn(action, "flex-1 bg-secondary text-secondary-foreground hover:opacity-90", sheet ? "h-11 px-4 text-sm" : "h-9 px-3 text-xs desk:h-8")}
          >
            <Navigation className={sheet ? "h-4 w-4" : "h-3.5 w-3.5"} aria-hidden="true" />
            Plan a trip here
          </Link>
          <Link
            to={info.viewHref}
            className={cn(action, "border border-border hover:bg-muted", sheet ? "h-11 px-5 text-sm" : "h-9 px-3 text-xs desk:h-8")}
          >
            View
            <ArrowRight className={sheet ? "h-4 w-4" : "h-3.5 w-3.5"} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};

/**
 * The sheet's photo: asked for at once (the sheet is already sliding up), and faded in when it arrives instead of
 * popping in. A photo the browser already has shows straight away.
 */
const SheetPhoto = ({ src }: { src: string }) => {
  const [shown, setShown] = useState(false);
  return (
    <img
      ref={(img) => {
        if (img?.complete && img.naturalWidth > 0) setShown(true);
      }}
      src={src}
      alt=""
      loading="eager"
      fetchPriority="high"
      decoding="async"
      onLoad={() => setShown(true)}
      className={cn(
        "h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none",
        shown ? "opacity-100" : "opacity-0",
      )}
    />
  );
};

/**
 * A cafe's card (R1.45d, mockup screen 3): ride time, opening time and when a rider confirmed it.
 * The ride is Explore's (from "Riding from"); without one, a rough one from the rider's last fix.
 */
const CafeLines = ({ place, ride: given }: { place: ExplorePlace; ride: RideFrom | null }) => {
  const { data: details } = useCafeDetails(place.id);
  const fix = given ? null : lastKnownFix();
  const ride =
    given ??
    (place.lngLat ? rideFrom({ lng: place.lngLat[0], lat: place.lngLat[1] }, fix ? { lat: fix.lat, lng: fix.lng } : null) : null);
  const hours = details ? cafeCardLine(details) : "";
  const first = [ride ? (given ? rideLine(ride) : rideTimeLabel(ride.minutes)) : null, hours || null].filter(Boolean).join(" · ");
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
