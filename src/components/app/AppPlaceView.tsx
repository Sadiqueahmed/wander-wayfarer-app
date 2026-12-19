/**
 * A place in the Android app (P11.8 B3, the 06-place mockup). The website keeps
 * `PlaceView` in src/pages/Place.tsx; cafes keep `CafeView` in both.
 *
 * A full-bleed photo under the floating bar (back, share), the name over its
 * foot, real chips only (the state's permit from its guide, best time, time to
 * spend, entry, rider-friendly, reviews when there are some), the description
 * with Read more, "Before you ride" from the state guide, then the sections the
 * website has, and a bottom bar in place of the tabs: Save, Stays nearby, Plan
 * a trip.
 */
import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Bookmark, CalendarDays, FileCheck2, MapPinOff, Mountain } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import PhotoCard from "@/components/app/PhotoCard";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import GoogleMapsButton from "@/components/maps/GoogleMapsButton";
import CommunityStatus from "@/components/place/CommunityStatus";
import PlaceReviews from "@/components/place/PlaceReviews";
import HelicopterCard from "@/components/guides/HelicopterCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { placeImage, type PhotoCreditInfo } from "@/data/placePhotos";
import { communitiesForPlace, communityPath } from "@/data/communities";
import { guideForState, stateGuidePath } from "@/data/stateGuides";
import { isTawangPlace } from "@/data/airServices";
import type { Place, useNearbyPlaces } from "@/hooks/usePlace";
import { useSaved } from "@/hooks/useSaved";
import { buzz } from "@/lib/native/haptics";
import { useAppChrome } from "@/lib/native/appChrome";
import { planLink } from "@/lib/planner/prefill";
import { NE_STATES, placePath, placeTypeLabel } from "@/lib/places";
import { cn } from "@/lib/utils";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

interface Photo {
  src: string;
  credit?: PhotoCreditInfo;
}

const stateLabel = (state: string) => NE_STATES.find((s) => s.value === state)?.label ?? state;

/** The permit chip, from the state guide: "Arunachal ILP", "Permit for some areas", or nothing. */
function permitChip(state: string | null): string | null {
  const guide = guideForState(state);
  if (!guide || !state) return null;
  if (guide.permits.indians === "ilp") return `${stateLabel(state)} ILP`;
  if (guide.permits.indians === "areas") return "Permit for some areas";
  return null;
}

const Chip = ({ children, warn }: { children: React.ReactNode; warn?: boolean }) => (
  <span
    className={cn(
      "inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-semibold tabular-nums",
      warn ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-card text-foreground",
    )}
  >
    {children}
  </span>
);

const Heading = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="mb-3 font-display text-lg text-foreground">
    {children}
  </h2>
);

interface Props {
  place: Place;
  photos: Photo[];
  onOpenPhoto: (index: number) => void;
  onShare: () => void;
  around?: ReturnType<typeof useNearbyPlaces>["data"];
}

const AppPlaceView = ({ place, photos, onOpenPhoto, onShare, around }: Props) => {
  // Report sits in the bar beside Share (R1.61d), not on the title's line over the photo.
  const barAction = useCallback(
    (iconClassName: string) => (
      <ModerationMenu
        targetType="place"
        targetId={place.id}
        ownerId={place.added_by}
        allowBlock={false}
        className={cn(iconClassName, "p-0 hover:bg-transparent [&_svg]:h-5 [&_svg]:w-5")}
        label={`More for ${place.name}`}
      />
    ),
    [place.id, place.added_by, place.name],
  );
  const chrome = useMemo(
    () => ({ photoHeader: { solidAfter: 300 }, onShare, hideTabs: true, title: place.name, barAction }),
    [onShare, place.name, barAction],
  );
  useAppChrome(chrome);
  const [more, setMore] = useState(false);
  const { isSaved, toggle } = useSaved();
  const saved = isSaved("place", place.id);

  const kind = placeTypeLabel(place.category);
  const where = [place.location, place.state && !place.location.includes(place.state) ? place.state : null].filter(Boolean).join(", ");
  const hero = photos[0];
  const guide = guideForState(place.state);
  const permit = permitChip(place.state);
  const hasRating = place.rating != null && (place.review_count ?? 0) > 0;
  const closed = place.discovery_status === "temporarily-closed";
  const people = communitiesForPlace(place.slug);
  const longText = (place.description?.length ?? 0) > 220;
  const planHref = planLink({ to: place.name, lng: place.lngLat?.[0], lat: place.lngLat?.[1] });

  return (
    <div className="pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]" data-testid="app-place">
      {/* The photo, under the floating bar. */}
      <div className="relative h-[min(370px,52svh)] overflow-hidden bg-card">
        {hero ? (
          <button type="button" onClick={() => onOpenPhoto(0)} className="absolute inset-0 block" aria-label={`Open photos of ${place.name}`}>
            <img src={hero.src} alt="" className="h-full w-full object-cover" decoding="async" {...{ fetchpriority: "high" }} />
          </button>
        ) : (
          <Mountain className="absolute left-1/2 top-1/3 h-12 w-12 -translate-x-1/2 text-muted-foreground/40" aria-hidden="true" />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(14,13,12,0.5) 0%, rgba(14,13,12,0) 26%, rgba(14,13,12,0) 55%, hsl(var(--background)) 100%)" }}
        />
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onOpenPhoto(0)}
            className="absolute bottom-16 right-4 inline-flex h-9 items-center rounded-full bg-black/60 px-3.5 text-sm font-semibold tabular-nums text-white"
          >
            1 / {photos.length} photos
          </button>
        )}
      </div>

      <div className="relative -mt-11 space-y-8 px-5">
        <header>
          <h1 className="font-display text-[2.25rem] leading-[1.05] tracking-[-0.04em] text-foreground">{place.name}</h1>
          <p className="mt-1 text-[0.92rem] text-muted-foreground">{[kind, where].filter(Boolean).join(" · ")}</p>
          {hero?.credit && <PhotoCredit photo={hero.credit} className="mt-1 text-[0.6875rem]" />}

          <div className="mt-4 flex flex-wrap gap-2" data-testid="place-chips">
            {permit && <Chip warn>{permit}</Chip>}
            {place.best_time && <Chip>{place.best_time}</Chip>}
            {place.duration && <Chip>{place.duration}</Chip>}
            {place.entry_fee && <Chip>Entry {place.entry_fee}</Chip>}
            {place.biker_friendly && <Chip>Rider-friendly</Chip>}
            {place.discovery_status === "hidden-gem" && <Chip>Hidden gem</Chip>}
            {hasRating && (
              <Chip>
                ★ {Number(place.rating).toFixed(1)} · {place.review_count} review{place.review_count === 1 ? "" : "s"}
              </Chip>
            )}
          </div>

          {closed && (
            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-danger/10 p-4 text-sm text-foreground" role="note">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              Marked as temporarily closed. Check locally before you ride out.
            </p>
          )}

          {place.description && (
            <>
              <p className={cn("mt-4 text-[0.95rem] leading-relaxed text-foreground/85", longText && !more && "line-clamp-4")}>{place.description}</p>
              {longText && (
                <button type="button" onClick={() => setMore((m) => !m)} className="mt-1 h-11 text-sm font-bold text-primary" aria-expanded={more}>
                  {more ? "Show less" : "Read more"}
                </button>
              )}
            </>
          )}
        </header>

        {place.added_by && <CommunityStatus place={place} />}

        {guide && (
          <section aria-labelledby="before-ride-title">
            <Heading id="before-ride-title">Before you ride</Heading>
            <ul className="space-y-2">
              <li>
                <Link to="/permits" className="flex items-start gap-3 rounded-2xl bg-card p-4 text-[0.92rem] text-foreground active:bg-muted">
                  <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex-1">{guide.permits.summary}</span>
                </Link>
              </li>
              <li>
                <Link to={stateGuidePath(guide)} className="flex items-start gap-3 rounded-2xl bg-card p-4 text-[0.92rem] text-foreground active:bg-muted">
                  <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex-1">
                    Best months: {guide.season.summary} <span className="font-semibold text-primary">{stateLabel(guide.state)} guide</span>
                  </span>
                </Link>
              </li>
            </ul>
          </section>
        )}

        {people.map((c) => (
          <Link key={c.slug} to={communityPath(c)} className="flex items-center gap-3 rounded-2xl bg-card p-4 text-sm text-foreground/90 active:bg-muted">
            <span className="flex-1">
              <span className="font-semibold text-foreground">Home of the {c.name}.</span> Who they are, their festivals, and how to visit as a guest.
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ))}

        {isTawangPlace(place) && (
          <HelicopterCard
            title="Getting here by helicopter"
            intro="From Guwahati the road over Sela is two riding days for most people. When it's snowed in, or you're short on time, there's a helicopter."
          />
        )}

        {place.highlights && place.highlights.length > 0 && (
          <section aria-labelledby="highlights-title">
            <Heading id="highlights-title">Highlights</Heading>
            <ul className="overflow-hidden rounded-2xl bg-card">
              {place.highlights.map((h) => (
                <li key={h} className="flex min-h-14 items-center gap-3 border-b border-border px-4 py-3 text-[0.92rem] text-foreground last:border-0">
                  <Mountain className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {h}
                </li>
              ))}
            </ul>
          </section>
        )}

        {photos.length > 1 && (
          <section aria-labelledby="photos-title">
            <Heading id="photos-title">Photos</Heading>
            <ul className="-mx-5 flex snap-x gap-2.5 overflow-x-auto scroll-px-5 px-5 [scrollbar-width:none]">
              {photos.map((p, i) => (
                <li key={p.src} className="w-56 shrink-0 snap-start">
                  <button type="button" onClick={() => onOpenPhoto(i)} className="block w-full overflow-hidden rounded-2xl bg-card" aria-label={`Open photo ${i + 1} of ${photos.length}`}>
                    <img src={p.src} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
                  </button>
                  {p.credit && <PhotoCredit photo={p.credit} className="mt-1 text-[0.6875rem]" />}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="where-title">
          <Heading id="where-title">Where it is</Heading>
          {place.lngLat ? (
            <div className="space-y-2">
              <div className="h-52 overflow-hidden rounded-2xl bg-card">
                <Suspense fallback={<Skeleton className="h-full w-full" />}>
                  <PlaceMap name={place.name} lngLat={place.lngLat} />
                </Suspense>
              </div>
              <GoogleMapsButton lngLat={place.lngLat} label="Directions in Google Maps" />
            </div>
          ) : (
            <p className="flex items-start gap-2 rounded-2xl bg-card p-4 text-sm text-muted-foreground">
              <MapPinOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              We haven't confirmed where exactly this is, so it has no pin yet.
            </p>
          )}
        </section>

        <section aria-labelledby="reviews-title">
          <Heading id="reviews-title">Reviews</Heading>
          <PlaceReviews place={place} />
        </section>

        {around && around.nearby.length > 0 && (
          <PlaceRail
            id="nearby"
            title={`Near ${place.name}`}
            places={around.nearby.map((n) => ({ ...n, sub: n.distanceKm != null ? `About ${Math.max(1, Math.round(n.distanceKm))} km away` : n.state }))}
          />
        )}
        {around && around.sameState.length > 0 && place.state && (
          <PlaceRail
            id="more-in-state"
            title={`More in ${stateLabel(place.state)}`}
            link={`/explore?state=${encodeURIComponent(place.state)}`}
            places={around.sameState.map((s) => ({ ...s, sub: placeTypeLabel(s.category) }))}
          />
        )}
      </div>

      {/* The bottom bar in place of the tabs (06-place). */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-border bg-background/[0.97] px-5 pt-3 pb-[max(env(safe-area-inset-bottom,0px),14px)]"
        data-testid="place-actions"
      >
        <button
          type="button"
          onClick={() => {
            toggle("place", place.id, place.name);
            buzz("light");
          }}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${place.name} from saved` : `Save ${place.name}`}
          className={cn("flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center rounded-2xl border border-border", saved ? "text-primary" : "text-foreground")}
        >
          <Bookmark className={cn("h-5 w-5", saved && "fill-current")} aria-hidden="true" />
        </button>
        {place.state && (
          <Link
            to={`/stays?state=${encodeURIComponent(place.state)}`}
            className="flex h-[3.25rem] shrink-0 items-center rounded-2xl border border-border px-3.5 text-[0.95rem] font-semibold text-foreground active:bg-muted"
          >
            Stays nearby
          </Link>
        )}
        <Button asChild className="h-[3.25rem] min-w-0 flex-1 rounded-2xl text-base font-bold">
          <Link to={planHref}>Plan a trip</Link>
        </Button>
      </div>
    </div>
  );
};

/** A sideways row of photo cards under the place. */
const PlaceRail = ({ id, title, link, places }: { id: string; title: string; link?: string; places: (Place & { sub: string | null })[] }) => (
  <section aria-labelledby={`${id}-title`}>
    <div className="mb-3 flex items-center justify-between">
      <h2 id={`${id}-title`} className="font-display text-lg text-foreground">
        {title}
      </h2>
      {link && (
        <Link to={link} className="-mr-2 inline-flex h-11 items-center px-2 text-sm font-semibold text-foreground">
          See all
        </Link>
      )}
    </div>
    <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto scroll-px-5 px-5 [scrollbar-width:none]">
      {places.map((p) => (
        <li key={p.id} className="shrink-0 snap-start">
          <PhotoCard to={placePath(p)} name={p.name} sub={p.sub} image={placeImage(p)} className="h-52 w-40" />
        </li>
      ))}
    </ul>
  </section>
);

export default AppPlaceView;
