/**
 * A stay or rental in the Android app (P11.8 B3b, the 08-stay mockup with the
 * v2.1 wording). The website keeps `ListingView` in src/pages/StayListing.tsx.
 *
 * Honest trust line (v2.1): "Checked by Ridgeloom" when our team added and
 * reviewed it, "Listed by host" when a host added or claimed it, plus
 * "Verified host" only when we checked the host. Feature tiles come from the
 * real amenity fields (unreported ones say "ask the host"). Contact stays shut
 * until a listing is verified, as on the website. The bottom bar replaces the
 * tabs: the price (or "Ask the host"), Call, WhatsApp host.
 *
 * Stays S3: stays show their facts as a grid of four (parking, hot water,
 * signal, price) and tonight's low on the road; the dock carries the trip's
 * line (date · nights · riders · bikes, Add to trip), Ask on WhatsApp and
 * Call. WhatsApp opens Ask the host (AskHostSheet). Rentals keep the old dock.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Home, Info, MapPinOff, MessageCircle, Pencil, Phone, ShieldCheck } from "lucide-react";
import GoogleMapsButton from "@/components/maps/GoogleMapsButton";
import PhotoCard from "@/components/app/PhotoCard";
import SaveButton from "@/components/design/SaveButton";
import AskRentalSheet from "@/components/rentals/AskRentalSheet";
import AskHostSheet from "@/components/stays/AskHostSheet";
import { StayFactsGrid, TonightCard } from "@/components/stays/StayFacts";
import { roadLine } from "@/lib/listings/stayFacts";
import { useAskHost } from "@/hooks/useAskHost";
import { detailsLine } from "@/lib/listings/askHost";
import { toast } from "sonner";
import ListingReviews from "@/components/stays/ListingReviews";
import { stayFeatures, unreportedAmenities } from "@/components/stays/stayDisplay";
import { Button } from "@/components/ui/button";
import ImageLightbox from "@/components/ui/image-lightbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useContactHost, useMyEnquiries } from "@/hooks/useEnquiries";
import { recordListingView } from "@/hooks/useHost";
import { useStays } from "@/hooks/useStays";
import { formatEnquiryDate } from "@/lib/listings/enquiry";
import { listingPhotos, verifiedHostLine } from "@/lib/listings/host";
import { DRIVE_MODE_LABELS, toRentalAgency, vehiclesLabel, type DriveMode, type RentalVehicle } from "@/lib/listings/rentals";
import { addressLine, canContact, listingPath, safeWebsite, stayTrustLine, trustOf, websiteLabel } from "@/lib/listings/stays";
import { useAppChrome } from "@/lib/native/appChrome";
import { formatPriceRange } from "@/lib/format";
import { planLink } from "@/lib/planner/prefill";
import { isStayListing, stayLabel, type Stay } from "@/types/stay";
import { cn } from "@/lib/utils";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

const Heading = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="mb-3 scroll-mt-20 font-display text-lg text-foreground">
    {children}
  </h2>
);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

const AppStayView = ({ stay, onShare }: { stay: Stay; onShare: () => void }) => {
  const kind = stayLabel(stay);
  const isStay = isStayListing(stay.listing_type);
  const isRental = stay.listing_type === "vehicle_rental";
  const trust = trustOf(stay);
  const contact = canContact(stay);
  const { phone, whatsapp, onCall } = useContactHost(stay);
  // Rentals ask through Ask the agency (S4).
  const agency = useMemo(() => (isRental ? toRentalAgency(stay) : null), [isRental, stay]);
  const [enquiring, setEnquiring] = useState(false);
  const [asking, setAsking] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const { data: mine = [] } = useMyEnquiries(stay.id);
  const { user } = useAuth();
  const isHost = !!user && stay.owner_id === user.id;
  const photos = listingPhotos(stay);
  const hostCheck = trust === "verified" ? verifiedHostLine(stay) : null;
  const trustLine = stayTrustLine(stay);
  const website = contact ? safeWebsite(stay.website) : null;
  const lngLat: [number, number] | null = stay.latitude != null && stay.longitude != null ? [stay.longitude, stay.latitude] : null;
  const price = formatPriceRange(stay.price_min, stay.price_max);

  useEffect(() => {
    if (stay.status === "verified") recordListingView(stay.id);
  }, [stay.id, stay.status]);

  const { stays } = useStays();
  const more = useMemo(
    () => (isStay ? stays.filter((s) => s.id !== stay.id && s.state === stay.state && s.status === "verified").slice(0, 6) : []),
    [stays, stay, isStay],
  );

  // Save sits on the bar (08-stay); rentals aren't saved.
  const barAction = useCallback(
    (cls: string) => (isRental ? null : <SaveButton kind="stay" id={stay.id} name={stay.name} className={cn(cls, "shadow-none")} />),
    [isRental, stay.id, stay.name],
  );
  const chrome = useMemo(
    () => ({ photoHeader: { solidAfter: 260 }, onShare, hideTabs: true, title: stay.name, barAction }),
    [onShare, stay.name, barAction],
  );
  useAppChrome(chrome);

  // Rentals keep the amenity tiles; stays get the facts grid (S3).
  const features = isStay ? [] : stayFeatures(stay);
  const facts = (
    [
      ["Type", kind],
      ["Address", stay.address],
      ["Hours", stay.hours],
      ["Season", stay.season_note],
      ["Vehicles", isRental && stay.vehicles?.length ? vehiclesLabel(stay.vehicles as RentalVehicle[]) : null],
      ["Driving", isRental && stay.drive_mode ? DRIVE_MODE_LABELS[stay.drive_mode as DriveMode] : null],
    ] as [string, string | null][]
  ).filter((r): r is [string, string] => !!r[1]);

  return (
    <div className="pb-[calc(6rem+env(safe-area-inset-bottom,0px))]" data-testid="app-stay">
      <div className="relative h-[min(320px,46svh)] overflow-hidden bg-card">
        {photos[0] ? (
          <button type="button" onClick={() => setLightbox(0)} className="absolute inset-0 block" aria-label={`Open photos of ${stay.name}`}>
            <img src={photos[0]} alt="" className="h-full w-full object-cover" decoding="async" {...{ fetchpriority: "high" }} />
          </button>
        ) : (
          <Home className="absolute left-1/2 top-1/3 h-12 w-12 -translate-x-1/2 text-muted-foreground/40" aria-hidden="true" />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(14,13,12,0.5) 0%, rgba(14,13,12,0) 30%, rgba(14,13,12,0) 60%, hsl(var(--background)) 100%)" }}
        />
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => setLightbox(0)}
            className="absolute bottom-14 right-4 inline-flex h-9 items-center rounded-full bg-black/60 px-3.5 text-sm font-semibold tabular-nums text-white"
          >
            1 / {photos.length} photos
          </button>
        )}
      </div>

      <div className="relative -mt-9 space-y-7 px-5">
        <header>
          <div className="flex flex-wrap gap-2" data-testid="stay-trust">
            {trust === "pending" ? (
              <span className="inline-flex h-8 items-center rounded-full bg-primary/15 px-3 text-sm font-semibold text-primary">Awaiting review</span>
            ) : (
              <span className="inline-flex h-8 items-center gap-2 rounded-full bg-safe/15 px-3 text-sm font-semibold text-safe">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-safe" />
                {trustLine}
              </span>
            )}
            {hostCheck && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-card px-3 text-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-safe" aria-hidden="true" />
                Verified host
              </span>
            )}
          </div>
          <h1 className="mt-2.5 font-display text-[1.875rem] leading-[1.08] tracking-[-0.035em] text-foreground">{stay.name}</h1>
          <p className="mt-1 text-[0.92rem] text-muted-foreground">{[kind, addressLine(stay), isStay ? roadLine(stay) : null].filter(Boolean).join(" · ")}</p>
          {stay.rating != null && stay.review_count > 0 && (
            <a href="#reviews-title" className="mt-1 inline-flex h-9 items-center text-sm font-semibold text-foreground">
              ★ {Number(stay.rating).toFixed(1)}{" "}
              <span className="ml-1 font-normal text-muted-foreground">
                ({stay.review_count} review{stay.review_count === 1 ? "" : "s"})
              </span>
            </a>
          )}
          {mine.length > 0 && (
            <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
              You {mine[0].channel === "call" ? "called" : "messaged"} them on {formatEnquiryDate(mine[0].created_at.slice(0, 10))}
              {mine[0].channel !== "call" && <> · ref {mine[0].reference}</>}
            </p>
          )}
        </header>

        {trust === "pending" && (
          <p className="flex items-start gap-2 rounded-2xl bg-primary/10 p-4 text-sm text-foreground" role="note">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            Only you can see this listing while we check it. Call and WhatsApp open for everyone once it's verified.
          </p>
        )}

        {isHost && (
          <Link to={`/host/listings/${stay.id}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 text-[0.95rem] font-semibold text-foreground active:bg-muted">
            <Pencil className="h-5 w-5 text-primary" aria-hidden="true" />
            Edit your listing
          </Link>
        )}

        {isStay && (
          <section aria-label="What riders need to know" className="space-y-2">
            <StayFactsGrid stay={stay} />
            <TonightCard stay={stay} />
          </section>
        )}

        {features.length > 0 && (
          <section aria-labelledby="truth-title">
            <Heading id="truth-title">Biker truth</Heading>
            <ul className="grid grid-cols-3 gap-2" data-testid="stay-features">
              {features.map(({ icon: FIcon, label, available = true }) => (
                <li key={label} className={cn("flex min-h-[5.5rem] flex-col gap-1.5 rounded-2xl border border-border bg-card p-3", !available && "opacity-60")}>
                  <FIcon className={cn("h-5 w-5", available ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                  <span className={cn("text-[0.8125rem] font-semibold leading-snug", available ? "text-foreground" : "text-muted-foreground line-through")}>
                    {!available && <span className="sr-only">No </span>}
                    {label}
                  </span>
                </li>
              ))}
            </ul>
            {(unreportedAmenities(stay).length > 0 || stay.network_reliability === "unknown") && (
              <p className="mt-2 text-sm text-muted-foreground">
                Not reported yet:{" "}
                {[...unreportedAmenities(stay), ...(stay.network_reliability === "unknown" ? ["Phone signal"] : [])].join(", ").toLowerCase()}. Ask the host.
              </p>
            )}
          </section>
        )}

        <section aria-labelledby="about-title">
          <Heading id="about-title">About this {isRental ? "rental" : kind.toLowerCase()}</Heading>
          <p className="text-[0.95rem] leading-relaxed text-foreground/85">
            {stay.description || (isRental ? "The agency hasn't added a description yet. Call to ask what's available." : "The host hasn't added a description yet.")}
          </p>
        </section>

        {stay.host_name && (
          <section aria-labelledby="host-title">
            <Heading id="host-title">Your host</Heading>
            <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-safe/20 font-bold text-safe" aria-hidden="true">
                {initials(stay.host_name)}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[0.95rem] font-semibold text-foreground">{stay.host_name}</b>
                <small className="block text-[0.8125rem] text-muted-foreground">
                  {[stay.host_community, contact ? (whatsapp ? "Call or WhatsApp them, and pay them directly" : phone ? "Call them, and pay them directly" : null) : null].filter(Boolean).join(" · ")}
                </small>
              </span>
            </div>
            {hostCheck && <p className="mt-2 text-sm text-muted-foreground">{hostCheck}, so you know who you're dealing with.</p>}
          </section>
        )}

        {/* What riders said (S3): hidden with no reviews, unless this rider contacted the host and can write one. */}
        {trust === "verified" && (stay.review_count > 0 || mine.length > 0) && (
          <section aria-labelledby="reviews-title">
            <Heading id="reviews-title">What riders said</Heading>
            <ListingReviews listing={stay} kind={isRental ? "rental" : kind.toLowerCase()} myEnquiries={mine} />
          </section>
        )}

        <section aria-labelledby="where-title">
          <Heading id="where-title">Where it is</Heading>
          {lngLat ? (
            <div className="space-y-2">
              <div className="h-52 overflow-hidden rounded-2xl bg-card">
                <Suspense fallback={<Skeleton className="h-full w-full" />}>
                  <PlaceMap name={stay.name} lngLat={lngLat} zoom={15} />
                </Suspense>
              </div>
              <GoogleMapsButton lngLat={lngLat} label="Directions in Google Maps" />
            </div>
          ) : (
            <div className="rounded-2xl bg-card p-4 text-sm text-muted-foreground">
              <p className="flex items-start gap-2">
                <MapPinOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                No exact pin yet. {phone ? "Ask the host for a location share." : "Use the address above."}
              </p>
              <GoogleMapsButton query={[stay.name, stay.address, stay.village, stay.state].filter(Boolean).join(", ")} className="mt-3" />
            </div>
          )}
          <Link to={planLink({ to: [stay.village, stay.state].filter(Boolean).join(", "), lat: stay.latitude, lng: stay.longitude })} className="mt-2 inline-flex h-11 items-center text-sm font-bold text-primary">
            Plan a route here
          </Link>
        </section>

        {(facts.length > 0 || website) && (
          <section aria-labelledby="facts-title">
            <Heading id="facts-title">Good to know</Heading>
            <dl className="overflow-hidden rounded-2xl bg-card">
              {facts.map(([label, value]) => (
                <div key={label} className="flex min-h-12 justify-between gap-4 border-b border-border px-4 py-3 text-sm last:border-0">
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-foreground">{value}</dd>
                </div>
              ))}
              {website && (
                <div className="flex min-h-12 justify-between gap-4 px-4 py-3 text-sm">
                  <dt className="shrink-0 text-muted-foreground">Website</dt>
                  <dd className="min-w-0 break-words text-right">
                    <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-primary">
                      {websiteLabel(website)}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {trust === "verified" && !stay.owner_id && (
          <p className="text-sm text-muted-foreground">
            Is this your place?{" "}
            <Link to={`/host?claim=${stay.id}`} className="font-semibold text-primary">
              Claim it for free
            </Link>{" "}
            to add photos and keep prices and dates up to date.
          </p>
        )}

        {more.length > 0 && (
          <section aria-labelledby="more-stays-title">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="more-stays-title" className="font-display text-lg text-foreground">
                More stays in {stay.state}
              </h2>
              <Link to={`/stays?state=${encodeURIComponent(stay.state)}`} className="-mr-2 inline-flex h-11 items-center px-2 text-sm font-semibold text-foreground">
                See all
              </Link>
            </div>
            <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto scroll-px-5 px-5 [scrollbar-width:none]">
              {more.map((s) => {
                const src = listingPhotos(s)[0];
                return (
                  <li key={s.id} className="shrink-0 snap-start">
                    <PhotoCard to={listingPath(s)} name={s.name} sub={s.village} image={src ? { src } : null} className="h-52 w-40" />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {whatsapp && agency && <AskRentalSheet agency={agency} open={enquiring} onOpenChange={setEnquiring} />}
      {contact && isStay && (phone || whatsapp) && <AskHostSheet stay={stay} open={asking} onOpenChange={setAsking} />}

      {photos.length > 0 && (
        <ImageLightbox
          images={photos.map((src, i) => ({ src, alt: `${stay.name}, photo ${i + 1}` }))}
          initialIndex={lightbox ?? 0}
          open={lightbox !== null}
          onOpenChange={(open) => !open && setLightbox(null)}
        />
      )}

      {isStay ? (
        <StayDock stay={stay} contact={contact} phone={phone} whatsapp={whatsapp} onCall={onCall} onAsk={() => setAsking(true)} />
      ) : (
      /* The bottom bar in place of the tabs (08-stay): price, Call, WhatsApp host. */
      <div
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-border bg-background/[0.97] px-5 pt-3 pb-[max(env(safe-area-inset-bottom,0px),14px)]"
        data-testid="stay-actions"
      >
        <div className="min-w-0 flex-1">
          {isStay && price ? (
            <p className="truncate">
              <b className="text-lg tabular-nums text-foreground">{price}</b>
              {/* Narrow phones: "a night" moves to the second line so nothing is cut. */}
              <span className="hidden text-[0.8125rem] text-muted-foreground min-[380px]:inline"> a night</span>
            </p>
          ) : (
            <p className="truncate text-[0.95rem] font-semibold text-foreground">{isStay ? "Ask for prices" : "Ask for rates"}</p>
          )}
          <small className="block truncate text-[0.78rem] text-muted-foreground">
            {/* Narrow phones keep just "a night"; "you pay the host directly" is in the host section too. */}
            {isStay && price && <span className="min-[380px]:hidden">a night</span>}
            <span className={cn(isStay && price && "hidden min-[380px]:inline")}>{contact ? "You pay the host directly" : "Contact opens once checked"}</span>
          </small>
        </div>
        {contact && phone && (
          <a
            href={`tel:+${phone}`}
            onClick={onCall}
            aria-label={`Call ${stay.host_name || "the host"}`}
            className={cn(
              "flex h-[3.25rem] shrink-0 items-center justify-center rounded-2xl border border-border text-foreground active:bg-muted",
              whatsapp ? "w-[3.25rem]" : "gap-2 px-5 font-bold",
            )}
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
            {!whatsapp && "Call"}
          </a>
        )}
        {contact && whatsapp && (
          <Button className="h-[3.25rem] shrink-0 rounded-2xl px-4 text-base font-bold min-[380px]:px-5" onClick={() => setEnquiring(true)}>
            WhatsApp host
          </Button>
        )}
      </div>
      )}
    </div>
  );
};

/**
 * The stay's dock (S3): the trip's line with Add to trip when the night is one
 * of its days, then Ask on WhatsApp (opens the sheet) and Call.
 */
function StayDock({
  stay,
  contact,
  phone,
  whatsapp,
  onCall,
  onAsk,
}: {
  stay: Stay;
  contact: boolean;
  phone: string | null;
  whatsapp: string | null;
  onCall: () => void;
  onAsk: () => void;
}) {
  const { initial, daysFor, addNight } = useAskHost(stay);
  const [adding, setAdding] = useState(false);
  const line = detailsLine(initial);
  const canAdd = contact && !!daysFor(initial)?.length;
  const add = async () => {
    setAdding(true);
    try {
      const n = await addNight(initial);
      toast.success(`Added to day ${n.join(", ")} of your trip`);
    } catch {
      toast.error("Couldn't add it to your trip", { description: "Try again with signal." });
    } finally {
      setAdding(false);
    }
  };
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/[0.97] px-5 pt-2.5 pb-[max(env(safe-area-inset-bottom,0px),14px)]"
      data-testid="stay-actions"
    >
      {(line || canAdd) && (
        <p className="mb-2 flex min-h-6 items-center justify-between gap-3 text-[0.8125rem] text-muted-foreground">
          <span className="min-w-0 truncate tabular-nums">{line ?? "Your trip"}</span>
          {canAdd && (
            <button type="button" onClick={add} disabled={adding} className="-my-2 inline-flex h-10 shrink-0 items-center font-bold text-primary disabled:opacity-60">
              {adding ? "Adding…" : "Add to trip"}
            </button>
          )}
        </p>
      )}
      {contact && (phone || whatsapp) ? (
        <div className={cn("grid gap-2", phone && whatsapp ? "grid-cols-[1.4fr_1fr]" : "grid-cols-1")}>
          {whatsapp && (
            <Button className="h-[3.25rem] rounded-2xl bg-forest text-base font-bold text-forest-foreground hover:bg-forest/90" onClick={onAsk}>
              <MessageCircle className="mr-2 h-5 w-5" aria-hidden="true" />
              Ask on WhatsApp
            </Button>
          )}
          {phone && (
            <a
              href={`tel:+${phone}`}
              onClick={onCall}
              aria-label={`Call ${stay.host_name || "the host"}`}
              className="flex h-[3.25rem] items-center justify-center gap-2 rounded-2xl border border-border text-base font-bold text-foreground active:bg-muted"
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
              Call
            </a>
          )}
        </div>
      ) : (
        <p className="py-3 text-center text-sm text-muted-foreground">{contact ? "No contact details listed yet" : "Contact opens once checked"}</p>
      )}
    </div>
  );
}

export default AppStayView;
