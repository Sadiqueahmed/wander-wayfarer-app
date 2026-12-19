/**
 * /explore/:slug (P3.2): one place. Photos with credits, facts, a map pin,
 * nearby places, real reviews and "Plan a trip here". Old /explore/<id>
 * links resolve and move to the slug URL.
 */
import { isNative, publicOrigin } from "@/lib/native/platform";
import { lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  CalendarDays,
  Clock,
  Gem,
  MapPin,
  MapPinOff,
  Mountain,
  Navigation,
  Share2,
  Star,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import PhotoCredit from "@/components/PhotoCredit";
import { EmptyState, MapPanel, PageHeader, PlaceCard, Section, StatPill } from "@/components/design";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import GoogleMapsButton from "@/components/maps/GoogleMapsButton";
import CafeView from "@/components/cafes/CafeView";
import CommunityStatus from "@/components/place/CommunityStatus";
import PlaceReviews from "@/components/place/PlaceReviews";
import { Button } from "@/components/ui/button";
import ImageLightbox from "@/components/ui/image-lightbox";
import { Skeleton } from "@/components/ui/skeleton";
import { creditAt, realImages, type PhotoCreditInfo } from "@/data/placePhotos";
import { useNearbyPlaces, usePlace, type Place as PlaceRow } from "@/hooks/usePlace";
import { isUuid, placePath, placeTypeLabel } from "@/lib/places";
import { communitiesForPlace, communityPath } from "@/data/communities";
import { planLink } from "@/lib/planner/prefill";
import { guideForState, stateGuidePath } from "@/data/stateGuides";
import { isTawangPlace } from "@/data/airServices";
import HelicopterCard from "@/components/guides/HelicopterCard";
import AppPlaceView from "@/components/app/AppPlaceView";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

interface Photo {
  src: string;
  credit?: PhotoCreditInfo;
}

/** Real photos only, each with the credit at its original index. */
function photosOf(place: Pick<PlaceRow, "images" | "image_credits">): Photo[] {
  const real = new Set(realImages(place.images));
  return (place.images ?? []).flatMap((src, i) => (real.has(src) ? [{ src, credit: creditAt(place.image_credits, i) }] : []));
}

const cardImage = (p: PlaceRow) => {
  const first = photosOf(p)[0];
  return first ? { src: first.src, alt: p.name, credit: first.credit } : null;
};

const planHref = (p: PlaceRow) => planLink({ to: p.name, lng: p.lngLat?.[0], lat: p.lngLat?.[1] });

const PlaceSkeleton = () => (
  <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12" aria-busy="true" aria-label="Loading place">
    <Skeleton className="mb-3 h-4 w-40" />
    <Skeleton className="mb-4 h-12 w-2/3" />
    <Skeleton className="mb-8 h-4 w-1/3" />
    <Skeleton className="aspect-[16/7] w-full rounded-2xl" />
  </div>
);

const Place = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: place, isLoading, isError, refetch } = usePlace(slug);
  const { data: around } = useNearbyPlaces(place);
  const [lightbox, setLightbox] = useState<number | null>(null);

  // Old id links (and /destinations/<id>) move to the permanent slug URL.
  useEffect(() => {
    if (place && isUuid(slug) && place.slug !== slug) navigate(placePath(place), { replace: true });
  }, [place, slug, navigate]);

  const photos = useMemo(() => (place ? photosOf(place) : []), [place]);

  // Stable, so the app bar's share button (P11.8 B3) isn't re-registered every render.
  const share = useCallback(async () => {
    if (!place) return;
    const url = `${publicOrigin()}${placePath(place)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: place.name, text: place.description ?? undefined, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied.");
      }
    } catch {
      // The share sheet was closed; nothing to do.
    }
  }, [place]);

  // Cafes too (R1.61a): their screen also starts its photo under the floating bar.
  const appPlace = isNative() && !!place;
  let content: React.ReactNode;
  if (isLoading) {
    content = <PlaceSkeleton />;
  } else if (isError) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="sr-only">Place unavailable</h1>
        <EmptyState
          icon={AlertTriangle}
          title="This place couldn't load"
          description="Check your connection and try again."
          action={{ label: "Try again", onClick: () => refetch() }}
        />
      </div>
    );
  } else if (!place) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <SEO title="Place not found — Ridgeloom" description="We couldn't find that place." />
        <h1 className="sr-only">Place not found</h1>
        <EmptyState
          icon={MapPinOff}
          title="We couldn't find that place"
          description="The link may be wrong, or the place was removed. Every place we list is on Explore."
          action={{ label: "Browse places", to: "/explore" }}
        />
      </div>
    );
  } else {
    content =
      place.category === "cafe" ? (
        <CafeView place={place} photos={photos} onOpenPhoto={setLightbox} onShare={share} />
      ) : isNative() ? (
        <AppPlaceView place={place} photos={photos} onOpenPhoto={setLightbox} onShare={share} around={around} />
      ) : (
        <PlaceView place={place} photos={photos} onOpenPhoto={setLightbox} onShare={share} around={around} />
      );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      {/* The app's place screen starts its photo under the floating bar (P11.8 B3). */}
      <div className={appPlace ? undefined : "pt-16 lg:pt-[4.5rem]"}>{content}</div>
      {photos.length > 0 && (
        <ImageLightbox
          images={photos.map((p, i) => ({
            src: p.src,
            alt: `${place?.name ?? "Place"}, photo ${i + 1}`,
            caption: p.credit ? `Photo: ${p.credit.author} · ${p.credit.license}` : undefined,
          }))}
          initialIndex={lightbox ?? 0}
          open={lightbox !== null}
          onOpenChange={(open) => !open && setLightbox(null)}
        />
      )}
      <Footer />
    </div>
  );
};

/** "Valley · Arunachal Pradesh", with the state linking to its guide (P3.5). */
function PlaceEyebrow({ kind, state }: { kind: string; state: string | null }) {
  const guide = guideForState(state);
  if (!state) return <>{kind}</>;
  return (
    <>
      {kind} ·{" "}
      {guide ? (
        <Link to={stateGuidePath(guide)} className="underline-offset-4 hover:underline" title={`${state} guide: permits, season and roads`}>
          {state}
        </Link>
      ) : (
        state
      )}
    </>
  );
}

interface ViewProps {
  place: PlaceRow;
  photos: Photo[];
  onOpenPhoto: (index: number) => void;
  onShare: () => void;
  around?: ReturnType<typeof useNearbyPlaces>["data"];
}

function PlaceView({ place, photos, onOpenPhoto, onShare, around }: ViewProps) {
  const kind = placeTypeLabel(place.category);
  const region = [place.location, place.state && !place.location.includes(place.state) ? place.state : null]
    .filter(Boolean)
    .join(", ");
  const hasRating = place.rating != null && (place.review_count ?? 0) > 0;
  const closed = place.discovery_status === "temporarily-closed";
  const hero = photos[0];
  const canonical = `${publicOrigin()}${placePath(place)}`;
  const people = communitiesForPlace(place.slug);

  return (
    <>
      <SEO
        title={`${place.name}, ${place.state ?? "Northeast India"} — ${kind} guide`}
        description={
          place.description ||
          `${kind} in ${region}. Best time: ${place.best_time ?? "year-round"}. Reviews and trip planning on Ridgeloom.`
        }
        canonical={canonical}
        image={hero?.src}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: place.name,
          url: canonical,
          description: place.description ?? undefined,
          image: hero?.src,
          address: {
            "@type": "PostalAddress",
            addressLocality: place.location,
            addressRegion: place.state ?? undefined,
            addressCountry: "IN",
          },
          geo: place.lngLat
            ? { "@type": "GeoCoordinates", latitude: place.lngLat[1], longitude: place.lngLat[0] }
            : undefined,
          // Only real reviews from place_reviews count (P3.2).
          aggregateRating: hasRating
            ? { "@type": "AggregateRating", ratingValue: place.rating, reviewCount: place.review_count, bestRating: 5 }
            : undefined,
        }}
      />

      <PageHeader
        entity
        back={{ to: "/explore", label: "All places" }}
        eyebrow={<PlaceEyebrow kind={kind} state={place.state} />}
        title={place.name}
        description={
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {region}
          </span>
        }
        actions={
          <div className="flex gap-2">
            <Button asChild>
              <Link to={planHref(place)}>
                <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
                Plan a trip here
              </Link>
            </Button>
            <Button variant="outline" size="icon" onClick={onShare} aria-label={`Share ${place.name}`}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </Button>
            <ModerationMenu
              targetType="place"
              targetId={place.id}
              ownerId={place.added_by}
              allowBlock={false}
              className="h-10 w-10 border border-input"
              label={`Report ${place.name}`}
            />
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          {hasRating && (
            <StatPill
              icon={Star}
              tone="amber"
              value={Number(place.rating).toFixed(1)}
              label={`${place.review_count} review${place.review_count === 1 ? "" : "s"}`}
            />
          )}
          {place.best_time && <StatPill icon={CalendarDays} tone="forest" value={place.best_time} label="Best time" />}
          {place.duration && <StatPill icon={Clock} tone="river" value={place.duration} label="Time to spend" />}
          {place.entry_fee && <StatPill icon={Ticket} value={place.entry_fee} label="Entry" />}
          {place.biker_friendly && <StatPill icon={Bike} tone="clay" value="Rider-friendly" label="Road" />}
          {place.discovery_status === "hidden-gem" && <StatPill icon={Gem} tone="river" value="Hidden gem" label="Fewer visitors" />}
        </div>
      </PageHeader>

      {place.added_by && (
        <div className="mx-auto mb-6 w-full max-w-6xl px-4 sm:px-6">
          <CommunityStatus place={place} />
        </div>
      )}

      {closed && (
        <div className="mx-auto mb-6 w-full max-w-6xl px-4 sm:px-6">
          <p className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-foreground" role="note">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            Marked as temporarily closed. Check locally before you ride out.
          </p>
        </div>
      )}

      {hero && (
        <figure className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onOpenPhoto(0)}
            className="block w-full overflow-hidden rounded-2xl bg-espresso"
            aria-label={`Open photos of ${place.name}`}
          >
            <img src={hero.src} alt={place.name} decoding="async" className="aspect-[16/7] w-full object-cover" />
          </button>
          {hero.credit && (
            <figcaption className="mt-1.5 text-right">
              <PhotoCredit photo={hero.credit} />
            </figcaption>
          )}
        </figure>
      )}

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-10 lg:col-span-2">
          {place.description && (
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="mb-3 font-display text-2xl text-foreground">
                About {place.name}
              </h2>
              <p className="text-base leading-relaxed text-foreground/90">{place.description}</p>
            </section>
          )}

          {people.map((c) => (
            <Link
              key={c.slug}
              to={communityPath(c)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
            >
              <span className="text-sm text-foreground/90">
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
              <h2 id="highlights-title" className="mb-4 font-display text-2xl text-foreground">
                Highlights
              </h2>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {place.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground">
                    <Mountain className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    {h}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {photos.length > 1 && (
            <section aria-labelledby="photos-title">
              <h2 id="photos-title" className="mb-4 font-display text-2xl text-foreground">
                Photos
              </h2>
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {photos.map((p, i) => (
                  <li key={p.src}>
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(i)}
                      className="block w-full overflow-hidden rounded-xl bg-muted"
                      aria-label={`Open photo ${i + 1} of ${photos.length}`}
                    >
                      <img src={p.src} alt="" loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
                    </button>
                    {p.credit && <PhotoCredit photo={p.credit} className="mt-1" />}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="reviews-title">
            <h2 id="reviews-title" className="mb-4 font-display text-2xl text-foreground">
              Reviews
            </h2>
            <PlaceReviews place={place} />
          </section>
        </div>

        <aside className="space-y-6" aria-label="Location and quick facts">
          {place.lngLat ? (
            <div className="space-y-2">
              <MapPanel title="Location" heightClassName="h-64">
                <PlaceMap name={place.name} lngLat={place.lngLat} />
              </MapPanel>
              <GoogleMapsButton lngLat={place.lngLat} label="Directions in Google Maps" />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
              <p className="mb-1 flex items-center gap-2 font-semibold text-foreground">
                <MapPinOff className="h-4 w-4" aria-hidden="true" />
                Not on the map yet
              </p>
              We haven't confirmed where exactly this is, so it has no pin yet.
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Quick facts</h2>
            <dl className="divide-y divide-border text-sm">
              {[
                ["Type", kind],
                ["Where", region],
                ["Best time", place.best_time],
                ["Time to spend", place.duration],
                ["Entry", place.entry_fee],
                ["Rider-friendly", place.biker_friendly ? "Yes" : null],
              ]
                .filter((row): row is [string, string] => !!row[1])
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-right font-medium text-foreground">{value}</dd>
                  </div>
                ))}
            </dl>
          </div>
        </aside>
      </div>

      {around && around.nearby.length > 0 && (
        <Section
          id="nearby"
          tone="muted"
          eyebrow="Within 100 km"
          title={`Near ${place.name}`}
          description="Straight-line distance; the road is usually longer in the hills."
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {around.nearby.map((n) => (
              <li key={n.id} className="flex">
                <PlaceCard
                  className="w-full"
                  name={n.name}
                  region={n.state ?? n.location}
                  kind={placeTypeLabel(n.category)}
                  season={n.best_time ?? undefined}
                  image={cardImage(n)}
                  tags={n.distanceKm != null ? [`About ${Math.max(1, Math.round(n.distanceKm))} km away`] : undefined}
                  to={placePath(n)}
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {around && around.sameState.length > 0 && place.state && (
        <Section
          id="more-in-state"
          eyebrow={place.state}
          title={`More in ${place.state}`}
          link={{ to: `/explore?state=${encodeURIComponent(place.state)}`, label: "All places in the state" }}
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {around.sameState.map((s) => (
              <li key={s.id} className="flex">
                <PlaceCard
                  className="w-full"
                  name={s.name}
                  kind={placeTypeLabel(s.category)}
                  season={s.best_time ?? undefined}
                  image={cardImage(s)}
                  to={placePath(s)}
                />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

export default Place;
