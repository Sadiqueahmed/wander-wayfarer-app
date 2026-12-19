/**
 * /stays/:slug (P5.2) — one listing of any type: homestay, campsite,
 * guesthouse or bike/car rental. The URL is /stays/<name>-<id>; the id is what
 * counts, so an old or renamed slug moves to the current one.
 * Contact (call, WhatsApp) goes straight to the host and only opens once the
 * listing is verified. Pending listings are visible only to whoever added them.
 */
import { isNative, publicOrigin } from "@/lib/native/platform";
import { lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, BadgeCheck, History, Home, Info, MapPin, MapPinOff, MessageCircle, Navigation, Pencil, Phone, Share2, ShieldCheck, Star } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import GoogleMapsButton from "@/components/maps/GoogleMapsButton";
import { EmptyState, MapPanel, PageHeader, Section, TrustBadge, VerifiedHostBadge } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import StayCard from "@/components/stays/StayCard";
import EnquiryDialog from "@/components/stays/EnquiryDialog";
import { useContactHost, useMyEnquiries } from "@/hooks/useEnquiries";
import { recordListingView } from "@/hooks/useHost";
import { useAuth } from "@/hooks/useAuth";
import { listingPhotos, verifiedHostLine } from "@/lib/listings/host";
import ListingReviews from "@/components/stays/ListingReviews";
import { formatEnquiryDate } from "@/lib/listings/enquiry";
import { stayFeatures, unreportedAmenities } from "@/components/stays/stayDisplay";
import { useStay, useStays } from "@/hooks/useStays";
import { formatPriceRange } from "@/lib/format";
import { planLink } from "@/lib/planner/prefill";
import SaveButton from "@/components/design/SaveButton";
import { guideForState, stateGuidePath } from "@/data/stateGuides";
import { DRIVE_MODE_LABELS, vehiclesLabel, type DriveMode, type RentalVehicle } from "@/lib/listings/rentals";
import { addressLine, canContact, listingIdFromParam, listingPath, placeLine, safeWebsite, trustOf, websiteLabel } from "@/lib/listings/stays";
import { isStayListing, stayLabel, type Stay } from "@/types/stay";
import { cn } from "@/lib/utils";
import AppStayView from "@/components/app/AppStayView";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

const ListingSkeleton = () => (
  <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12" aria-busy="true" aria-label="Loading listing">
    <Skeleton className="mb-3 h-4 w-40" />
    <Skeleton className="mb-4 h-12 w-2/3" />
    <Skeleton className="mb-8 h-4 w-1/3" />
    <Skeleton className="aspect-[16/7] w-full rounded-2xl" />
  </div>
);

const StayListing = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const id = listingIdFromParam(slug);
  const { data: stay, isLoading, isError, refetch } = useStay(id);

  // A missing or out-of-date name in the URL moves to the current one.
  useEffect(() => {
    if (stay && `/stays/${slug}` !== listingPath(stay)) navigate(listingPath(stay), { replace: true });
  }, [stay, slug, navigate]);

  // The app bar's share button (P11.8 B3b); stable so it isn't re-registered every render.
  const share = useCallback(async () => {
    if (!stay) return;
    const url = `${publicOrigin()}${listingPath(stay)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: stay.name, text: stay.description ?? undefined, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied.");
      }
    } catch {
      // The share sheet was closed; nothing to do.
    }
  }, [stay]);

  let content: React.ReactNode;
  if (id && isLoading) {
    content = <ListingSkeleton />;
  } else if (isError) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="sr-only">Listing unavailable</h1>
        <EmptyState
          icon={AlertTriangle}
          title="This listing couldn't load"
          description="Check your connection and try again."
          action={{ label: "Try again", onClick: () => refetch() }}
        />
      </div>
    );
  } else if (!stay) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <SEO title="Listing not found — Ridgeloom" description="We couldn't find that stay or rental." />
        <h1 className="sr-only">Listing not found</h1>
        <EmptyState
          icon={MapPinOff}
          title="We couldn't find that listing"
          description="The link may be wrong, or the listing was removed. Every stay and rental we list is on the Stays page."
          action={{ label: "Browse stays", to: "/stays" }}
        />
      </div>
    );
  } else {
    content = isNative() ? <AppStayView stay={stay} onShare={share} /> : <ListingView stay={stay} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      {/* The app's stay screen starts its photo under the floating bar (P11.8 B3b). */}
      <div className={isNative() && stay ? undefined : "pt-16 lg:pt-[4.5rem]"}>{content}</div>
      <Footer />
    </div>
  );
};

function ListingView({ stay }: { stay: Stay }) {
  const kind = stayLabel(stay);
  const isStay = isStayListing(stay.listing_type);
  const isRental = stay.listing_type === "vehicle_rental";
  const trust = trustOf(stay);
  const contact = canContact(stay);
  const { phone, whatsapp, signedIn, openWhatsApp, onCall } = useContactHost(stay);
  const [enquiring, setEnquiring] = useState(false);
  const { data: mine = [] } = useMyEnquiries(stay.id);
  const { user } = useAuth();
  const isHost = !!user && stay.owner_id === user.id;
  const photos = listingPhotos(stay);
  const hostCheck = trust === "verified" ? verifiedHostLine(stay) : null;

  useEffect(() => {
    if (stay.status === "verified") recordListingView(stay.id);
  }, [stay.id, stay.status]);
  const website = contact ? safeWebsite(stay.website) : null;
  const where = placeLine(stay);
  const lngLat: [number, number] | null =
    stay.latitude != null && stay.longitude != null ? [stay.longitude, stay.latitude] : null;
  const price = formatPriceRange(stay.price_min, stay.price_max);
  const canonical = `${publicOrigin()}${listingPath(stay)}`;
  const guide = guideForState(stay.state);

  const { stays } = useStays();
  const more = useMemo(
    () => (isStay ? stays.filter((s) => s.id !== stay.id && s.state === stay.state && s.status === "verified").slice(0, 3) : []),
    [stays, stay, isStay],
  );

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: stay.name, text: stay.description ?? undefined, url: canonical });
      } else {
        await navigator.clipboard.writeText(canonical);
        toast.success("Link copied.");
      }
    } catch {
      // The share sheet was closed; nothing to do.
    }
  };

  const facts: [string, React.ReactNode][] = (
    [
      ["Type", kind],
      ["Where", where],
      ["Address", stay.address],
      [isStay ? "Per night" : null, price ?? "Ask the host"],
      ["Hours", stay.hours],
      ["Season", stay.season_note],
      ["Vehicles", isRental && stay.vehicles?.length ? vehiclesLabel(stay.vehicles as RentalVehicle[]) : null],
      ["Driving", isRental && stay.drive_mode ? DRIVE_MODE_LABELS[stay.drive_mode as DriveMode] : null],
      [stay.host_name ? "Host" : null, stay.host_community ? `${stay.host_name} · ${stay.host_community}` : stay.host_name],
      [
        website ? "Website" : null,
        website && (
          <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline-offset-4 hover:underline">
            {websiteLabel(website)}
          </a>
        ),
      ],
    ] as [string | null, React.ReactNode][]
  ).filter((row): row is [string, React.ReactNode] => !!row[0] && row[1] != null && row[1] !== "");

  return (
    <>
      <SEO
        title={`${stay.name}, ${where} — ${kind}`}
        description={stay.description || `${kind} in ${where}. Contact the host directly on Ridgeloom, with no booking platform and no commission.`}
        canonical={canonical}
        image={stay.image_url ?? undefined}
        type="article"
        jsonLd={
          trust === "verified"
            ? {
                "@context": "https://schema.org",
                "@type": isStay ? "LodgingBusiness" : "LocalBusiness",
                name: stay.name,
                url: canonical,
                description: stay.description ?? undefined,
                image: stay.image_url ?? undefined,
                telephone: phone ? `+${phone}` : undefined,
                priceRange: price ?? undefined,
                address: {
                  "@type": "PostalAddress",
                  streetAddress: stay.address ?? undefined,
                  addressLocality: stay.village,
                  addressRegion: stay.state,
                  addressCountry: "IN",
                },
                geo: lngLat ? { "@type": "GeoCoordinates", latitude: lngLat[1], longitude: lngLat[0] } : undefined,
                // Only real reviews from listing_reviews count (P5.6).
                aggregateRating:
                  stay.rating != null && stay.review_count > 0
                    ? { "@type": "AggregateRating", ratingValue: stay.rating, reviewCount: stay.review_count, bestRating: 5 }
                    : undefined,
              }
            : undefined
        }
      />

      <PageHeader
        entity
        back={{ to: isRental ? "/stays?show=rentals" : "/stays", label: isRental ? "All rentals" : "All stays" }}
        eyebrow={
          <>
            {kind} ·{" "}
            {guide ? (
              <Link to={stateGuidePath(guide)} className="underline-offset-4 hover:underline" title={`${stay.state} guide: permits, season and roads`}>
                {stay.state}
              </Link>
            ) : (
              stay.state
            )}
          </>
        }
        title={stay.name}
        description={
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {addressLine(stay)}
          </span>
        }
        actions={
          <>
            {isHost && (
              <Button asChild variant="outline">
                <Link to={`/host/listings/${stay.id}`}>
                  <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
                  Edit your listing
                </Link>
              </Button>
            )}
            {phone && (
              <Button asChild>
                <a href={`tel:+${phone}`} onClick={onCall}>
                  <Phone className="mr-2 h-4 w-4" aria-hidden="true" />
                  Call
                </a>
              </Button>
            )}
            {whatsapp && (
              <Button className="bg-forest text-forest-foreground hover:bg-forest/90" onClick={() => setEnquiring(true)}>
                <MessageCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                WhatsApp
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to={planLink({ to: where, lat: stay.latitude, lng: stay.longitude })}>
                <Navigation className="mr-2 h-4 w-4" aria-hidden="true" />
                Plan a route
              </Link>
            </Button>
            {!isRental && <SaveButton kind="stay" id={stay.id} name={stay.name} variant="pill" />}
            <Button variant="outline" size="icon" onClick={share} aria-label={`Share ${stay.name}`}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge status={trust} />
          {hostCheck && <VerifiedHostBadge detail={hostCheck} />}
          {stay.rating != null && stay.review_count > 0 && (
            <a href="#reviews-title" className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline">
              <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
              {Number(stay.rating).toFixed(1)}
              <span className="font-normal text-muted-foreground">
                ({stay.review_count} review{stay.review_count === 1 ? "" : "s"})
              </span>
            </a>
          )}
          {contact && <span className="text-xs text-muted-foreground">Direct to the host · 0% commission</span>}
        </div>
        {mine.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground" aria-live="polite">
            <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You {mine[0].channel === "call" ? "called" : "messaged"} them on {formatEnquiryDate(mine[0].created_at.slice(0, 10))}
              {mine[0].channel !== "call" && (
                <>
                  {" "}· ref <span className="font-mono font-medium text-foreground">{mine[0].reference}</span>
                </>
              )}
              {mine[0].start_date && <> · for {formatEnquiryDate(mine[0].start_date)}</>}
              {mine.length > 1 && <> · {mine.length - 1} earlier</>}
            </span>
          </p>
        )}
      </PageHeader>

      {whatsapp && (
        <EnquiryDialog listing={stay} open={enquiring} onOpenChange={setEnquiring} signedIn={signedIn} onSend={openWhatsApp} />
      )}

      {trust === "pending" && (
        <div className="mx-auto mb-6 w-full max-w-6xl px-4 sm:px-6">
          <p className="flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm text-foreground" role="note">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            Only you can see this listing while we check it. Call and WhatsApp buttons appear for everyone once it's verified.
          </p>
        </div>
      )}

      {/* No photo, no placeholder: an empty tile says nothing. */}
      {photos.length > 0 && <Gallery name={stay.name} photos={photos} />}

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-10 lg:col-span-2">
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="mb-3 font-display text-2xl text-foreground">
              About this {isRental ? "rental" : kind.toLowerCase()}
            </h2>
            <p className="text-base leading-relaxed text-foreground/90">
              {stay.description || (isRental ? "The agency hasn't added a description yet. Call to ask what's available." : "The host hasn't added a description yet.")}
            </p>
          </section>

          {isStay && (
            <section aria-labelledby="truth-title">
              <h2 id="truth-title" className="mb-1 font-display text-2xl text-foreground">
                Biker truth
              </h2>
              <p className="mb-4 text-sm text-muted-foreground">What a rider needs to know before arriving at dusk. Crossed out means it isn't there; anything not reported yet, ask the host when you call.</p>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {stayFeatures(stay).map(({ icon: FIcon, label, available = true }) => (
                  <li
                    key={label}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm",
                      available ? "text-foreground" : "text-muted-foreground line-through",
                    )}
                  >
                    <FIcon className={cn("h-4 w-4 shrink-0", available ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                    {available ? label : <><span className="sr-only">No </span>{label}</>}
                  </li>
                ))}
                {unreportedAmenities(stay).length > 0 && (
                  <li className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground sm:col-span-2">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Not reported yet: {unreportedAmenities(stay).join(", ").toLowerCase()}. Ask the host.
                  </li>
                )}
                {stay.network_reliability === "unknown" && (
                  <li className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Phone signal not reported yet
                  </li>
                )}
              </ul>
            </section>
          )}

          {trust === "verified" && (
            <section aria-labelledby="reviews-title">
              <h2 id="reviews-title" className="mb-4 scroll-mt-24 font-display text-2xl text-foreground">
                Reviews
              </h2>
              <ListingReviews listing={stay} kind={isRental ? "rental" : kind.toLowerCase()} myEnquiries={mine} />
            </section>
          )}

          {contact && !phone && !whatsapp && !website && (
            <p className="text-sm text-muted-foreground">No contact details listed yet.</p>
          )}
        </div>

        <aside className="space-y-6" aria-label="Location and quick facts">
          {lngLat ? (
            <div className="space-y-2">
              <MapPanel title="Location" heightClassName="h-64">
                <PlaceMap name={stay.name} lngLat={lngLat} zoom={15} />
              </MapPanel>
              <GoogleMapsButton lngLat={lngLat} label="Directions in Google Maps" />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
              <p className="mb-1 flex items-center gap-2 font-semibold text-foreground">
                <MapPinOff className="h-4 w-4" aria-hidden="true" />
                Not on the map yet
              </p>
              We don't have an exact pin for this {isRental ? "agency" : "stay"}. {phone ? "Ask the host for directions or a location share." : "Use the address above."}
              <GoogleMapsButton query={[stay.name, stay.address, stay.village, stay.state].filter(Boolean).join(", ")} className="mt-3" />
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Quick facts</h2>
            <dl className="divide-y divide-border text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2">
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {trust === "verified" && !stay.owner_id && (
            <p className="flex items-start gap-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              <Home className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Is this your place?{" "}
                <Link to={`/host?claim=${stay.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                  Claim it for free
                </Link>{" "}
                to add photos and keep prices and dates up to date.
              </span>
            </p>
          )}

          {hostCheck && (
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
              <span>
                <span className="font-medium text-foreground">Verified host.</span> {hostCheck}, so you know who you're dealing with.
              </span>
            </p>
          )}

          {trust === "verified" && (
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <BadgeCheck className="mt-px h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
              Verified means the Ridgeloom team reviewed this listing. Prices, {isRental ? "vehicles" : "rooms"} and hours change, so confirm when you get in touch.
            </p>
          )}
        </aside>
      </div>

      {more.length > 0 && (
        <Section
          id="more-stays"
          tone="muted"
          eyebrow={stay.state}
          title={`More stays in ${stay.state}`}
          link={{ to: `/stays?state=${encodeURIComponent(stay.state)}`, label: "All stays in the state" }}
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((s) => (
              <li key={s.id} className="flex">
                <StayCard stay={s} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

/** Cover photo, with the rest as thumbnails that swap in. */
function Gallery({ name, photos }: { name: string; photos: string[] }) {
  const [active, setActive] = useState(0);
  const current = photos[Math.min(active, photos.length - 1)];
  return (
    <div className="mx-auto w-full max-w-6xl space-y-2 px-4 sm:px-6">
      <img src={current} alt={`${name}, photo ${active + 1} of ${photos.length}`} decoding="async" className="aspect-[16/9] w-full rounded-2xl bg-espresso object-cover sm:aspect-[16/7]" />
      {photos.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="More photos">
          {photos.map((src, i) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === active}
                className={cn("block overflow-hidden rounded-lg ring-offset-2 ring-offset-background", i === active ? "ring-2 ring-primary" : "opacity-80 hover:opacity-100")}
              >
                <img src={src} alt="" loading="lazy" decoding="async" className="h-16 w-24 object-cover sm:h-20 sm:w-28" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default StayListing;
