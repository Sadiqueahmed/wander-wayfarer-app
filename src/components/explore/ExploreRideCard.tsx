/**
 * A place on Explore (Explore step 1, trial B): one big photo with the ride
 * time from the rider on it, a serif name, what it is in one line, and
 * whether now is a good time to go. Built for one photo per place (most have
 * one), so there's no swiping. The whole card opens the place; Save is the
 * only button on it (R1.61c), bottom right of the photo.
 */
import { Link } from "react-router-dom";
import { Bike, Camera, ShieldCheck, Sun } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import AreaPhotoChip from "@/components/cafes/AreaPhotoChip";
import SaveButton from "@/components/design/SaveButton";
import { creditAt, isAreaPhoto, realImages } from "@/data/placePhotos";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { rideTimeShort, type RideFrom } from "@/lib/cafes";
import { seasonChip } from "@/lib/explore/ride";
import { placePath, placeTypeLabel } from "@/lib/places";
import { cn } from "@/lib/utils";

interface Props {
  place: ExplorePlace;
  ride: RideFrom | null;
  /** 0–11, for "Good now". */
  month: number;
  /** Position in the list: the first two photos load eagerly. */
  index: number;
  className?: string;
}

/** "Near Sohra, East Khasi Hills" → "Near Sohra". */
const town = (location: string | null | undefined) => location?.split(",")[0]?.trim() ?? "";

const ExploreRideCard = ({ place: p, ride, month, index, className }: Props) => {
  const images = realImages(p.images);
  const src = images[0];
  const credit = src ? creditAt(p.image_credits, p.images?.indexOf(src) ?? 0) : undefined;
  const season = seasonChip(p.best_time, month);
  const verified = p.verification !== "community";
  const what = [placeTypeLabel(p.category), p.description?.split(/[.(]/)[0]?.trim()].filter(Boolean).join(" · ");
  const to = placePath(p);

  return (
    <article data-testid="explore-ride-card" className={cn("group relative min-w-0", className)}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-muted lg:aspect-[16/10]">
        {src ? (
          <img
            src={src}
            alt=""
            loading={index < 2 ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[repeating-linear-gradient(135deg,hsl(var(--muted))_0_14px,hsl(var(--border))_14px_15px)] text-center text-muted-foreground">
            <Camera className="h-7 w-7" aria-hidden="true" />
            <span className="mt-1 text-sm font-semibold text-foreground">No photo yet</span>
            <span className="text-xs">Been here? Add the first one</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          {/* Trust and "this is the area, not the place" together at the top; the bottom keeps just the credit. */}
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            {verified && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1.5 text-xs font-bold text-espresso shadow-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-forest" strokeWidth={2.4} aria-hidden="true" />
                Verified
              </span>
            )}
            {isAreaPhoto(credit) && <AreaPhotoChip subject="place" className="px-2.5 py-1.5 text-xs" />}
          </span>
          {ride && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-espresso/55 px-2.5 py-1.5 text-xs font-extrabold tabular-nums text-white backdrop-blur-md">
              <Bike className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
              {rideTimeShort(ride.minutes)}
              <span className="sr-only"> ride from {ride.fromName}</span>
            </span>
          )}
        </div>
        {/* The licence needs the credit; it stays, small and quiet, on a soft shade so it reads on any photo. */}
        {credit && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/45 to-transparent px-3 pb-1.5 pt-6">
            <PhotoCredit photo={credit} light className="pointer-events-auto max-w-[75%] text-xs text-white/75" />
          </div>
        )}
        {/* z-[2] lifts it over the card's full-size link (after:inset-0), so a tap saves instead of opening. */}
        <SaveButton
          kind="place"
          id={p.id}
          name={p.name}
          className="absolute bottom-2 right-2 z-[2] h-11 w-11 bg-black/40 text-white shadow-none backdrop-blur-md hover:bg-black/55"
        />
      </div>

      <div className="px-0.5 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 truncate font-display text-[1.35rem] leading-tight text-foreground">
            <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:underline">
              {p.name}
            </Link>
          </h3>
          <span className="shrink-0 truncate text-xs text-muted-foreground">{town(p.location) || p.state}</span>
        </div>
        {what && <p className="mt-0.5 truncate text-sm text-muted-foreground">{what}</p>}
        {(season || p.biker_friendly) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {season && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                  season.good ? "bg-forest/10 text-forest" : "bg-muted text-foreground",
                )}
              >
                {season.good && <Sun className="h-3 w-3" aria-hidden="true" />}
                {season.label}
              </span>
            )}
            {p.biker_friendly && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">
                <Bike className="h-3 w-3" aria-hidden="true" />
                Rider-friendly
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export default ExploreRideCard;
