/**
 * A coffee-ride card on /cafes (R1.45i): Airbnb's big swipeable photo, a
 * serif name, and our own ride strip underneath. The whole card opens the
 * cafe; the photos swipe on their own without opening it.
 */
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bike, ShieldCheck } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import RideStrip from "@/components/cafes/RideStrip";
import AreaPhotoChip from "@/components/cafes/AreaPhotoChip";
import { creditAt, isAreaPhoto, realImages } from "@/data/placePhotos";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { bikeParkingLabel, confirmedLine, confirmedShort, isTeamChecked, rideTimeShort, type Arrival, type HomeCafe } from "@/lib/cafes";
import { placePath } from "@/lib/places";
import { cn } from "@/lib/utils";

interface Props {
  cafe: HomeCafe<ExplorePlace>;
  arrival: Arrival;
  index: number;
  active?: boolean;
  onHover?: (id: string | null) => void;
  /** "?from=shillong&leave=sun": the cafe page keeps the same ride. */
  search?: string;
}

/** "Near Sohra, East Khasi Hills" → "Near Sohra". */
const town = (location: string | null | undefined) => location?.split(",")[0]?.trim() ?? "";

const CafeRideCard = ({ cafe, arrival, index, active = false, onHover, search = "" }: Props) => {
  const { place: p, details, ride } = cafe;
  const images = realImages(p.images);
  const [shown, setShown] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const credit = creditAt(p.image_credits, p.images?.indexOf(images[shown]) ?? shown);
  const confirmed = confirmedShort(details.last_confirmed_at, undefined, details.confirmed_by);
  const team = isTeamChecked(details.confirmed_by);
  const parking = bikeParkingLabel(details.bike_parking);
  const sub = [p.description?.split(/[.(]/)[0]?.trim(), parking].filter(Boolean).join(" · ");
  const to = placePath(p) + search;

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    setShown(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };

  return (
    <article
      data-testid="cafe-ride-card"
      onMouseEnter={() => onHover?.(p.id)}
      onMouseLeave={() => onHover?.(null)}
      className="group"
    >
      <div
        className={cn(
          "relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-muted transition-shadow duration-150 lg:aspect-[16/10]",
          active && "ring-[3px] ring-primary",
        )}
      >
        {images.length > 0 && (
          <div
            ref={scroller}
            onScroll={onScroll}
            className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {images.map((src, i) => (
              <Link key={src} to={to} tabIndex={-1} aria-hidden="true" className="h-full w-full shrink-0 snap-center">
                <img
                  src={src}
                  alt=""
                  loading={i === 0 && index < 2 ? "eager" : "lazy"}
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                />
              </Link>
            ))}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          {confirmed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1.5 text-xs font-bold text-espresso shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-forest" strokeWidth={2.4} aria-hidden="true" />
              {team ? confirmedLine(details.last_confirmed_at, undefined, details.confirmed_by) : `Riders confirmed · ${confirmed}`}
            </span>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-espresso/55 px-2.5 py-1.5 text-xs font-extrabold tabular-nums text-white backdrop-blur-md">
            <Bike className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
            {rideTimeShort(ride.minutes)}
            <span className="sr-only"> ride from {ride.fromName}</span>
          </span>
        </div>
        {images.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {images.map((src, i) => (
              <span key={src} className={cn("h-1.5 w-1.5 rounded-full", i === shown ? "bg-white" : "bg-white/55")} />
            ))}
          </div>
        )}
        {isAreaPhoto(credit) && <AreaPhotoChip className="absolute bottom-7 left-3" />}
        {credit && <PhotoCredit photo={credit} light className="absolute bottom-2 left-3 max-w-[60%] drop-shadow" />}
      </div>

      <div className="relative px-0.5 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 truncate font-display text-[1.35rem] leading-tight text-foreground">
            <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:underline">
              {p.name}
            </Link>
          </h3>
          <span className="shrink-0 truncate text-xs text-muted-foreground">{town(p.location)}</span>
        </div>
        {sub && <p className="mt-0.5 truncate text-sm text-muted-foreground">{sub}</p>}
        <RideStrip km={ride.km} arrival={arrival} seed={index} className="mt-2.5" />
      </div>
    </article>
  );
};

export default CafeRideCard;
