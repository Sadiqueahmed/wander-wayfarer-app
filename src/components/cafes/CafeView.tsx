/**
 * A cafe's page (R1.45j, v5 mockup screens 3, 4 and 6). Airbnb's photo mosaic
 * and serif name, Apple Maps' four actions, then the part made for riders: a
 * ride card with the road note and "open when you arrive", the rider-confirmed
 * trust box, the facts, rides going here (R1.45f) and other cafes nearby.
 * Phones get a sticky bar ("Arrive 8:40 · Open then" + Add as stop); desktop
 * a sticky ride panel.
 *
 * Shares ?from= and ?leave= with /cafes, so the ride a rider was looking at
 * carries over. No reviews or ratings, by design.
 *
 * In the app (R1.61a) it uses the app's frame like other place screens: the
 * bar floats over the photo with the one back and share, the tabs hide, and
 * the Add as stop bar is solid at the bottom.
 */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Check, Clock, Navigation, Share2, ShieldCheck, TriangleAlert, X } from "lucide-react";
import SEO from "@/components/SEO";
import PhotoCredit from "@/components/PhotoCredit";
import AreaPhotoChip from "@/components/cafes/AreaPhotoChip";
import SaveButton from "@/components/design/SaveButton";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import AddCafeStop, { actionTileClass } from "@/components/place/AddCafeStop";
import StillOpenSheet from "@/components/place/StillOpenSheet";
import CafeRides from "@/components/cafes/CafeRides";
import ClubEventDialog from "@/components/community/ClubEventDialog";
import { convoyExtras, useSaveConvoy } from "@/hooks/useConvoys";
import { eventDraftToRow, type EventDraft } from "@/lib/community/clubs";
import { ArrivalChip } from "@/components/cafes/RideStrip";
import { Skeleton } from "@/components/ui/skeleton";
import type { PhotoCreditInfo } from "@/data/placePhotos";
import { isAreaPhoto, realImages } from "@/data/placePhotos";
import { useAuth } from "@/hooks/useAuth";
import { useCafeDetails } from "@/hooks/useCafe";
import { useCafeList } from "@/hooks/useHomeCafes";
import type { Place as PlaceRow } from "@/hooks/usePlace";
import {
  cafeHoursLine,
  cafeStatusNote,
  closedDayPlural,
  confirmedShort,
  checkedMonth,
  isTeamChecked,
  formatCafeTime,
  hubBySlug,
  isLeaveChoice,
  istTimeLabel,
  leaveOptions,
  leaveTime,
  nearbyCafes,
  openNowLabel,
  openOnArrival,
  rideFrom,
  rideTimeShort,
  sameLeave,
  type LeaveChoice,
} from "@/lib/cafes";
import { googleMapsLink } from "@/lib/maps/googleLink";
import { lastKnownFix } from "@/lib/native/geo";
import { placePath } from "@/lib/places";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";
import { useAppChrome } from "@/lib/native/appChrome";

const PlaceMap = lazy(() => import("@/components/place/PlaceMap"));

interface Photo {
  src: string;
  credit?: PhotoCreditInfo;
}

interface Props {
  place: PlaceRow;
  photos: Photo[];
  onOpenPhoto: (index: number) => void;
  onShare: () => void;
}

const circleBtn =
  "flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-espresso shadow-[0_4px_12px_-4px_rgba(0,0,0,.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const card = "rounded-[1.25rem] border border-border bg-card";
const PARKING_SHORT: Record<string, string> = { plenty: "Plenty", few: "A few spots", none: "None" };

/** The ride drawn as a line, start bottom-left, cafe top-right. Decorative: the numbers carry the meaning. */
const RideMap = ({ fromName, roadNote, className }: { fromName: string; roadNote: boolean; className?: string }) => (
  <div className={cn("relative overflow-hidden bg-[#E8EADF]", className)} aria-hidden="true">
    <svg viewBox="0 0 354 104" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <path d="M-10 30 C 80 10, 140 50, 220 24 S 330 10, 370 30" fill="none" stroke="rgba(80,90,60,.14)" strokeWidth="1.3" />
      <path d="M-10 70 C 90 50, 150 90, 230 64 S 330 50, 370 74" fill="none" stroke="rgba(80,90,60,.14)" strokeWidth="1.3" />
      <path d="M34 78 C 90 30, 140 92, 200 52 S 290 26, 318 34" fill="none" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {roadNote && (
        <path d="M282 32 C 296 30, 306 32, 318 34" fill="none" stroke="#B45309" strokeWidth="3.5" strokeDasharray="3 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
    <span className="absolute bottom-[18%] left-[9.6%] h-3.5 w-3.5 -translate-x-1/2 translate-y-1/2 rounded-full border-[3px] border-card bg-espresso" />
    <span className="absolute right-[10.2%] top-[32%] h-4 w-4 -translate-y-1/2 translate-x-1/2 rounded-full border-[3px] border-card bg-primary" />
    <span className="absolute bottom-1.5 left-3 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-[#6E7563]">
      {fromName === "you" ? "You" : fromName}
    </span>
  </div>
);

const CafeView = ({ place, photos, onOpenPhoto, onShare }: Props) => {
  const { user } = useAuth();
  const { data: details, isLoading } = useCafeDetails(place.id);
  const { cafes } = useCafeList();
  const [params, setParams] = useSearchParams();
  const [asking, setAsking] = useState(false);
  const [now] = useState(() => new Date());
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const saveRide = useSaveConvoy();
  const [startingRide, setStartingRide] = useState(false);
  const native = isNative();
  const chrome = useMemo(
    () => (native ? { photoHeader: { solidAfter: 260 }, onShare, hideTabs: true, title: place.name } : null),
    [native, onShare, place.name],
  );
  useAppChrome(chrome);

  const leaveParam = params.get("leave");
  const leave: LeaveChoice = isLeaveChoice(leaveParam) ? leaveParam : "now";
  const setLeave = (v: LeaveChoice) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (v === "now") next.delete("leave");
        else next.set("leave", v);
        return next;
      },
      { replace: true },
    );

  // From a town picked on /cafes, else the rider (if we already know where they are), else the nearest hub.
  const ride = useMemo(() => {
    if (!place.lngLat) return null;
    const cafe = { lng: place.lngLat[0], lat: place.lngLat[1] };
    const hub = hubBySlug(params.get("from"));
    if (hub) return rideFrom(cafe, hub, hub.name);
    const fix = lastKnownFix();
    return rideFrom(cafe, fix ? { lat: fix.lat, lng: fix.lng } : null);
  }, [place.lngLat, params]);

  const leaveAt = leaveTime(leave, now);
  const arrival = details && ride ? openOnArrival(details, leaveAt, ride.minutes) : null;
  const nowStatus = openNowLabel(details, now);
  const note = cafeStatusNote(details?.status);
  const closedForGood = details?.status === "closed_for_good";

  // Back from sign-in with "Start a cafe ride" asked for (?ride=start).
  useEffect(() => {
    if (params.get("ride") !== "start" || !user) return;
    if (!closedForGood) setStartingRide(true);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("ride");
        return next;
      },
      { replace: true },
    );
  }, [params, setParams, user, closedForGood]);

  const startRide = () => {
    if (user) return setStartingRide(true);
    const back = new URLSearchParams(params);
    back.set("ride", "start");
    navigate(`/auth?redirect=${encodeURIComponent(`${pathname}?${back}`)}`);
  };

  const onStartRide = (draft: EventDraft) =>
    saveRide.mutate(
      { fields: eventDraftToRow(draft), extras: convoyExtras(draft) },
      {
        onSuccess: () => {
          toast.success("Cafe ride started. You're going.");
          setStartingRide(false);
        },
        onError: (e: Error) => toast.error(e.message),
      },
    );
  const confirmed = confirmedShort(details?.last_confirmed_at, undefined, details?.confirmed_by);
  const team = isTeamChecked(details?.confirmed_by);
  const hours = details?.opens_at && details?.closes_at ? `${formatCafeTime(details.opens_at)} – ${formatCafeTime(details.closes_at)}` : cafeHoursLine(details);
  const nearby = useMemo(() => nearbyCafes(place, cafes), [place, cafes]);
  const directions = place.lngLat ? googleMapsLink(place.lngLat[1], place.lngLat[0]) : null;
  const region = [place.location?.split(",")[0]?.trim(), place.state].filter(Boolean).join(", ");
  const leaveChoices = leaveOptions(now);
  const leaveText = leave === "now" ? null : leaveChoices.find((o) => sameLeave(leave, o.value, now))?.label;
  const hero = photos[0];
  const fromLabel = ride ? (ride.fromName === "you" ? "from you" : `from ${ride.fromName}`) : "";

  const statusChip = nowStatus && (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full py-0.5 pl-1.5 pr-2.5 text-sm font-bold",
        nowStatus.open ? "bg-forest/10 text-forest" : "bg-muted text-muted-foreground",
      )}
    >
      {nowStatus.open ? <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" /> : <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
      {nowStatus.label}
    </span>
  );

  const actionRow = (withAddStop: boolean) => (
    <div className={cn("grid gap-2", withAddStop ? "grid-cols-4" : "grid-cols-3")}>
      {directions ? (
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(actionTileClass, "bg-gradient-to-b from-orange-500 to-primary text-primary-foreground hover:bg-primary")}
          aria-label={ride ? `Directions, about ${rideTimeShort(ride.minutes)} ride` : "Directions"}
        >
          <Navigation className="h-5 w-5" aria-hidden="true" />
          {ride ? rideTimeShort(ride.minutes) : "Directions"}
        </a>
      ) : (
        <span className={cn(actionTileClass, "opacity-50")}>
          <Navigation className="h-5 w-5" aria-hidden="true" />
          Directions
        </span>
      )}
      {withAddStop && <AddCafeStop cafe={place} variant="tile" />}
      <SaveButton kind="place" id={place.id} name={place.name} variant="pill" className={cn(actionTileClass, "border-0 shadow-none [&_svg]:h-5 [&_svg]:w-5")} />
      <button type="button" onClick={onShare} className={actionTileClass}>
        <Share2 className="h-5 w-5" aria-hidden="true" />
        Share
      </button>
    </div>
  );

  const leaveSwitch = (
    <div role="radiogroup" aria-label="When you leave" className="flex rounded-xl bg-muted p-[3px]">
      {leaveChoices.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={sameLeave(leave, o.value, now)}
          onClick={() => setLeave(o.value)}
          className={cn(
            "min-h-9 flex-1 whitespace-nowrap rounded-[0.6rem] px-1 text-xs font-semibold transition-colors",
            sameLeave(leave, o.value, now) ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );

  const rideCard = ride && (
    <section aria-label="The ride" className={cn(card, "overflow-hidden")}>
      <RideMap fromName={ride.fromName} roadNote={!!details?.road_note} className="h-[6.5rem] lg:h-[9rem]" />
      <div className="space-y-3 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-extrabold tracking-tight tabular-nums text-foreground lg:text-xl">{rideTimeShort(ride.minutes)} ride</p>
          <p className="text-sm tabular-nums text-muted-foreground">
            {ride.km} km {fromLabel}
          </p>
        </div>
        {leaveSwitch}
        {arrival && (
          <dl className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Arrive</dt>
              <dd className="font-bold tabular-nums text-foreground">{istTimeLabel(arrival.arrive)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">When you get there</dt>
              <dd>
                <ArrivalChip arrival={arrival} />
              </dd>
            </div>
          </dl>
        )}
        {details?.road_note && (
          <p className="flex gap-2 border-t border-border pt-3 text-sm leading-snug text-muted-foreground">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              {details.road_note}. <span className="text-muted-foreground/70">Rider note</span>
            </span>
          </p>
        )}
      </div>
    </section>
  );

  const trust = !closedForGood && (
    <section aria-label="Is it still open?" className={cn(card, "flex items-center gap-3 p-3.5")}>
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", confirmed ? "bg-forest/10 text-forest" : "bg-muted text-muted-foreground")}>
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-foreground">
          {confirmed ? (team ? "Checked by Ridgeloom" : "Confirmed open by riders") : "Not confirmed by a rider yet"}
        </p>
        <p className="text-xs text-muted-foreground">
          {confirmed && (team ? <>Checked {checkedMonth(details!.last_confirmed_at!)} · </> : <>Last checked {confirmed} · </>)}
          {user ? (
            <button type="button" onClick={() => setAsking(true)} className="min-h-6 font-semibold text-foreground underline underline-offset-[3px]">
              Still open?
            </button>
          ) : (
            <Link to="/auth" className="font-semibold text-foreground underline underline-offset-[3px]">
              Sign in to say if it's open
            </Link>
          )}
        </p>
      </div>
    </section>
  );

  const facts = details && (
    <dl className={cn(card, "grid grid-cols-2 overflow-hidden")}>
      {(
        [
          ["Hours", hours ?? "Not known"],
          ["Closed", closedDayPlural(details.closed_day) ?? "Open all week"],
          ["Bike parking", PARKING_SHORT[details.bike_parking ?? ""] ?? "Not known"],
          team && details.last_confirmed_at
            ? ["Checked by Ridgeloom", checkedMonth(details.last_confirmed_at)]
            : ["Last confirmed", confirmed ?? "Not yet"],
        ] as const
      ).map(([k, v], i) => (
        <div key={k} className={cn("min-w-0 px-4 py-3", i >= 2 && "border-t border-border", i % 2 === 0 && "border-r border-border")}>
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="truncate text-[0.95rem] font-bold text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  );

  const nearbyList = nearby.length > 0 && (
    <section aria-labelledby="nearby-cafes">
      <h2 id="nearby-cafes" className="mb-3 text-xs font-bold uppercase tracking-[0.09em] text-primary">
        More cafes nearby
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {nearby.map(({ place: p, km }) => {
          const img = realImages(p.images)[0];
          return (
            <li key={p.id} className="min-w-0">
              <Link to={placePath(p) + (params.toString() ? `?${params}` : "")} className="group block focus-visible:outline-none">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring">
                  {img && <img src={img} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
                  <span className="absolute right-2 top-2 rounded-full bg-espresso/55 px-2 py-0.5 text-xs font-bold tabular-nums text-white backdrop-blur-md">
                    {km} km
                  </span>
                </span>
                <span className="mt-1.5 block truncate text-sm font-semibold text-foreground group-hover:underline">{p.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{p.location?.split(",")[0]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );

  const rides = <CafeRides cafeId={place.id} cafeName={place.name} closed={closedForGood} onStart={startRide} />;

  const about = place.description && (
    <section aria-labelledby="about-cafe">
      <h2 id="about-cafe" className="mb-2 font-display text-xl text-foreground">
        About
      </h2>
      <p className="text-[0.95rem] leading-relaxed text-foreground/90">{place.description}</p>
    </section>
  );

  const location = place.lngLat && (
    <section aria-label="Location" className={cn(card, "overflow-hidden")}>
      <div className="h-48">
        <Suspense fallback={<div className="skeleton-shimmer h-full w-full" />}>
          <PlaceMap name={place.name} lngLat={place.lngLat} />
        </Suspense>
      </div>
    </section>
  );

  const report = (
    <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
      Something wrong here?
      <ModerationMenu
        targetType="place"
        targetId={place.id}
        ownerId={place.added_by}
        allowBlock={false}
        className="h-9 w-9 border border-input"
        label={`Report ${place.name}`}
      />
    </div>
  );

  const statusNote = note && (
    <p
      className={cn("flex items-start gap-2 rounded-xl p-3 text-sm text-foreground", closedForGood ? "bg-danger/10" : "bg-brand/10")}
      role="note"
    >
      <AlertTriangle className={cn("mt-0.5 h-4 w-4 shrink-0", closedForGood ? "text-danger" : "text-brand")} aria-hidden="true" />
      {note}
    </p>
  );

  const heading = (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.09em] text-primary">Cafe stop{region && ` · ${region}`}</p>
      <h1 className="mt-1.5 font-display text-[2.05rem] leading-[1.05] text-foreground lg:text-[2.7rem]">{place.name}</h1>
      {(statusChip || details?.closed_day) && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {statusChip}
          {details?.closed_day && <span>closed {closedDayPlural(details.closed_day)}</span>}
        </p>
      )}
    </div>
  );

  const mosaic = (images: Photo[], desktop: boolean) => {
    const shown = images.slice(0, desktop ? 5 : 3);
    if (shown.length === 0) return null;
    return (
      <div
        className={cn(
          "grid h-full gap-0.5 overflow-hidden lg:gap-2",
          shown.length === 1 ? "grid-cols-1" : desktop && shown.length >= 4 ? "grid-cols-[2fr_1fr_1fr] grid-rows-2" : "grid-cols-[2fr_1fr] grid-rows-2",
        )}
      >
        {shown.map((p, i) => (
          <button
            key={p.src}
            type="button"
            onClick={() => onOpenPhoto(i)}
            aria-label={i === 0 ? `Open photos of ${place.name}` : `Open photo ${i + 1} of ${photos.length}`}
            className={cn("relative h-full w-full overflow-hidden bg-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", i === 0 && shown.length > 1 && "row-span-2", shown.length === 2 && i === 1 && "row-span-2")}
          >
            <img src={p.src} alt={i === 0 ? place.name : ""} decoding="async" loading={i === 0 ? "eager" : "lazy"} className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]" />
            {i === 0 && isAreaPhoto(p.credit) && <AreaPhotoChip className={cn("absolute left-3", desktop ? "bottom-3" : "bottom-8")} />}
          </button>
        ))}
      </div>
    );
  };

  const stickyCta = (
    <AddCafeStop cafe={place} className="h-12 shrink-0 rounded-2xl px-5 text-[0.95rem] font-bold shadow-[0_10px_22px_-10px_rgba(194,65,12,.8)]" label="Add as stop" compact />
  );

  return (
    <>
      <SEO
        title={`${place.name}, ${place.state ?? "Northeast India"} — cafe stop for riders`}
        description={place.description || `A cafe worth the ride in ${region}. Hours, bike parking, the road in, and whether it's open when you arrive.`}
        image={hero?.src}
        type="article"
      />

      {/* ── Phones and tablets ── */}
      <div className="lg:hidden">
        <div className="relative h-[19rem] bg-espresso sm:h-[24rem]">
          {mosaic(photos, false)}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/35 to-transparent" aria-hidden="true" />
          {/* In the app the floating bar has the back and share (one of each). */}
          {!native && (
            <div className="absolute inset-x-4 top-3 flex justify-between">
              <Link to={`/cafes${params.toString() ? `?${params}` : ""}`} className={circleBtn} aria-label="All coffee rides">
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </Link>
              <button type="button" onClick={onShare} className={circleBtn} aria-label={`Share ${place.name}`}>
                <Share2 className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
              </button>
            </div>
          )}
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => onOpenPhoto(0)}
              className="absolute bottom-9 right-3 rounded-full bg-black/50 px-2.5 py-1 text-xs font-bold text-white"
            >
              1 / {photos.length}
            </button>
          )}
        </div>
        <main
          className={cn(
            "relative -mt-6 space-y-3.5 rounded-t-[1.75rem] bg-background px-4 pt-5 sm:px-6",
            native && !closedForGood ? "pb-[calc(6rem+env(safe-area-inset-bottom,0px))]" : "pb-6",
          )}
        >
          {statusNote}
          {heading}
          <div className="pt-1">{actionRow(true)}</div>
          {isLoading ? <Skeleton className="h-56 w-full rounded-[1.25rem]" /> : rideCard}
          {trust}
          {facts}
          {hero?.credit && <PhotoCredit photo={hero.credit} className="text-right" />}
          <div className="space-y-6 pt-4">
            {rides}
            {about}
            {nearbyList}
            {location}
            {report}
          </div>
        </main>
        {!closedForGood && (
          <div
            data-testid="cafe-actions"
            className={cn(
              "z-30 flex items-center gap-3 border-t border-border",
              native
                ? "fixed inset-x-0 bottom-0 bg-background px-4 pt-3 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)]"
                : "sticky bottom-[calc(3.5rem+max(env(safe-area-inset-bottom,0px),8px))] bg-background/95 py-3 pl-4 pr-[4.75rem] backdrop-blur-md sm:pl-6",
            )}
          >
            <div className="min-w-0 flex-1">
              {arrival ? (
                <>
                  <p className="text-[0.95rem] font-bold tabular-nums text-foreground">Arrive {istTimeLabel(arrival.arrive)}</p>
                  <p className={cn("flex items-center gap-1 truncate text-sm font-semibold", arrival.state === "open" ? "text-forest" : "text-muted-foreground")}>
                    {arrival.state === "open" ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} aria-hidden="true" /> : <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    {arrival.state === "open" ? "Open then" : arrival.label}
                    {leaveText && ` · leave ${leaveText.replace(/^(Today|Tomorrow|Sat|Sun) /, "")}`}
                  </p>
                </>
              ) : (
                <p className="text-sm font-semibold text-foreground">{ride ? `${rideTimeShort(ride.minutes)} ride ${fromLabel}` : place.name}</p>
              )}
            </div>
            {stickyCta}
          </div>
        )}
      </div>

      {/* ── Desktop ── */}
      <div className="mx-auto hidden w-full max-w-6xl px-8 pb-16 pt-6 lg:block">
        <div className="relative h-[21rem] overflow-hidden rounded-[1.4rem]">
          {mosaic(photos, true)}
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => onOpenPhoto(0)}
              className="absolute bottom-4 right-4 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-espresso shadow-md hover:bg-white/90"
            >
              Show all {photos.length} photos
            </button>
          )}
        </div>
        {hero?.credit && <PhotoCredit photo={hero.credit} className="mt-1.5 text-right" />}
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)_23rem] gap-12">
          <main className="min-w-0 space-y-5">
            <Link to={`/cafes${params.toString() ? `?${params}` : ""}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All coffee rides
            </Link>
            {statusNote}
            {heading}
            <div className="max-w-xl space-y-3.5">
              {trust}
              {facts}
            </div>
            <div className="space-y-8 pt-4">
              {rides}
              {about}
              {nearbyList}
              {location}
              {report}
            </div>
          </main>
          <aside aria-label="Ride there" className="relative">
            <div className="sticky top-[6rem] space-y-3">
              {isLoading ? <Skeleton className="h-80 w-full rounded-[1.25rem]" /> : rideCard}
              {!closedForGood && (
                <>
                  <AddCafeStop cafe={place} className="h-12 w-full rounded-2xl text-[0.95rem] font-bold" label="Add as stop to a trip" />
                  {actionRow(false)}
                </>
              )}
            </div>
          </aside>
        </div>
      </div>

      {user && !closedForGood && (
        <ClubEventDialog
          open={startingRide}
          onOpenChange={setStartingRide}
          saving={saveRide.isPending}
          onSubmit={onStartRide}
          fixedCafe={{ id: place.id, name: place.name }}
        />
      )}
      {user && <StillOpenSheet open={asking} onOpenChange={setAsking} destinationId={place.id} cafeName={place.name} />}
    </>
  );
};

export default CafeView;
