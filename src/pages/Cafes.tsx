/**
 * /cafes: Coffee rides (R1.45i). Apple Maps Guides' map and collections,
 * Airbnb's big photo cards, and the part neither has: every card shows the
 * ride from your town and whether the cafe is open when you get there.
 *
 * Not a nav tab: Home's cafe section and the Explore Cafes chip link here.
 * The URL holds the choices so a view can be shared:
 * ?from=you|<hub>&leave=now|tomorrow|sat|sun&guide=breakfast|near|long
 */
import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Coffee, LocateFixed, Loader2, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, Sheet } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import CafeGuides, { type GuideCard } from "@/components/cafes/CafeGuides";
import CafeRideCard from "@/components/cafes/CafeRideCard";
import type { CafeMapPin } from "@/components/cafes/CafesMap";
import { chipClass } from "@/components/stays/stayDisplay";
import { realImages } from "@/data/placePhotos";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { useCafeList } from "@/hooks/useHomeCafes";
import {
  CAFE_GUIDES,
  CAFE_HUBS,
  MIN_GUIDE_CAFES,
  busiestHub,
  homeCafes,
  hubBySlug,
  hubSlug,
  inCafeGuide,
  isCafeGuide,
  isLeaveChoice,
  leaveOptions,
  leaveTime,
  sameLeave,
  openOnArrival,
  rideTimeShort,
  type CafeGuideId,
  type LeaveChoice,
} from "@/lib/cafes";
import { getPosition, lastKnownFix, type GeoFix } from "@/lib/native/geo";
import { placePath } from "@/lib/places";
import { cn } from "@/lib/utils";

const CafesMap = lazy(() => import("@/components/cafes/CafesMap"));

/** Past this ride time a cafe is listed under "Farther away", and the first map view leaves it out. */
const FAR_MINUTES = 300;

const Cafes = () => {
  const navigate = useNavigate();
  const desktop = useBreakpoint() === "desktop";
  const [params, setParams] = useSearchParams();
  const { cafes, details, isLoading, error } = useCafeList();
  const [fix, setFix] = useState<GeoFix | null>(() => lastKnownFix());
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  // One "now" per visit, so times don't shift under the rider while they read.
  const [now] = useState(() => new Date());

  const leaveParam = params.get("leave");
  const leave: LeaveChoice = isLeaveChoice(leaveParam) ? leaveParam : "now";
  const guideParam = params.get("guide");
  const guide: CafeGuideId | null = isCafeGuide(guideParam) ? guideParam : null;
  const fromParam = params.get("from");

  const setParam = useCallback(
    (key: string, value: string | null) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value == null) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const coords = useMemo(
    () => cafes.flatMap((c) => (c.lngLat ? [{ lng: c.lngLat[0], lat: c.lngLat[1] }] : [])),
    [cafes],
  );
  // Where the ride starts: the rider (when we know where they are), a chosen town, or the town with most cafes nearby.
  const origin = useMemo(() => {
    const hub = hubBySlug(fromParam);
    if (hub) return { lat: hub.lat, lng: hub.lng, name: hub.name };
    if (fix) return { lat: fix.lat, lng: fix.lng, name: "you" };
    const best = busiestHub(coords);
    return { lat: best.lat, lng: best.lng, name: best.name };
  }, [fromParam, fix, coords]);

  const leaveAt = useMemo(() => leaveTime(leave, now), [leave, now]);
  const all = useMemo(() => {
    const list = homeCafes(cafes, details, now, origin, origin.name);
    return list.map((c) => ({ ...c, arrival: openOnArrival(c.details, leaveAt, c.ride.minutes) }));
  }, [cafes, details, now, origin, leaveAt]);

  const guides: GuideCard[] = useMemo(
    () =>
      CAFE_GUIDES.flatMap((g) => {
        const inIt = all.filter((c) => inCafeGuide(g.id, c.ride.minutes, c.details));
        if (inIt.length < MIN_GUIDE_CAFES) return [];
        const images = inIt.flatMap((c) => realImages(c.place.images).slice(0, 1)).slice(0, 3);
        return [{ ...g, count: inIt.length, images }];
      }),
    [all],
  );
  // A guide from a shared link that has no cafes from this town shows everything.
  const activeGuide = guide && guides.some((g) => g.id === guide) ? guide : null;
  const listed = useMemo(
    () => (activeGuide ? all.filter((c) => inCafeGuide(activeGuide, c.ride.minutes, c.details)) : all),
    [all, activeGuide],
  );
  const near = listed.filter((c) => c.ride.minutes <= FAR_MINUTES);
  const far = listed.filter((c) => c.ride.minutes > FAR_MINUTES);

  const pins: CafeMapPin[] = useMemo(
    () =>
      listed.map((c) => ({
        id: c.place.id,
        name: c.place.name,
        lngLat: c.place.lngLat!,
        image: realImages(c.place.images)[0] ?? null,
        time: rideTimeShort(c.ride.minutes),
      })),
    [listed],
  );
  const fitIds = useMemo(() => near.map((c) => c.place.id), [near]);
  // The cafe page keeps the town and leave time (the guide stays here).
  const rideSearch = (() => {
    const q = new URLSearchParams();
    if (origin.name !== "you") q.set("from", hubSlug(origin.name));
    if (leave !== "now") q.set("leave", leave);
    const s = q.toString();
    return s ? `?${s}` : "";
  })();

  const openCafe = useCallback(
    (id: string) => {
      const c = all.find((x) => x.place.id === id);
      if (c) navigate(placePath(c.place) + rideSearch);
    },
    [all, navigate, rideSearch],
  );

  const locate = async () => {
    setLocating(true);
    setLocateError(false);
    try {
      const f = await getPosition({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 });
      setFix(f);
      setParam("from", null);
    } catch {
      setLocateError(true);
    } finally {
      setLocating(false);
    }
  };

  const fromLabel = origin.name === "you" ? "Riding from your location" : `Riding from ${origin.name}`;
  const leaveChoices = leaveOptions(now);
  const leaveText = leaveChoices.find((o) => sameLeave(leave, o.value, now))?.label ?? "Now";
  const whenLabel = leave === "now" ? "Leaving now" : `Leaving ${leaveText}`;
  const pageTitle = origin.name === "you" ? "Coffee rides near you" : `Coffee rides from ${origin.name}`;

  const fromPill = (
    <button
      type="button"
      onClick={() => setSheetOpen(true)}
      className="flex h-14 w-full min-w-0 items-center gap-3 rounded-full border border-border bg-card pl-4 pr-1.5 text-left shadow-[0_18px_40px_-22px_rgba(40,25,10,.45)] transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-12 lg:w-auto lg:min-w-[22rem] lg:shadow-none"
    >
      <Search className="h-5 w-5 shrink-0 text-foreground" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-foreground">{fromLabel}</span>
        <span className="block truncate text-xs text-muted-foreground">{whenLabel}</span>
      </span>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground lg:h-9 lg:w-9">
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Change where and when</span>
      </span>
    </button>
  );

  const map = (
    <Suspense fallback={<div className="skeleton-shimmer h-full w-full" aria-hidden="true" />}>
      <CafesMap pins={pins} fitIds={fitIds} origin={origin} activeId={hovered} onHover={setHovered} onOpen={openCafe} />
    </Suspense>
  );

  const cardGrid = (items: typeof listed, offset = 0) => (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-7 sm:grid-cols-2">
      {items.map((c, i) => (
        <li key={c.place.id}>
          <CafeRideCard
            cafe={c}
            arrival={c.arrival}
            index={i + offset}
            active={hovered === c.place.id}
            onHover={desktop ? setHovered : undefined}
            search={rideSearch}
          />
        </li>
      ))}
    </ul>
  );

  const body =
    isLoading && all.length === 0 ? (
      <div className="grid gap-6 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/3] rounded-[1.25rem]" />
        ))}
      </div>
    ) : error ? (
      <EmptyState icon={Coffee} title="Cafes didn't load" description="Check your connection and try again." action={{ label: "Reload", onClick: () => window.location.reload() }} />
    ) : all.length === 0 ? (
      <EmptyState
        icon={Coffee}
        title="Cafe stops are on their way"
        description="We list a cafe only after a rider has been there and we have our own photos, so this starts small. Know one worth the ride? Add it on Explore."
        action={{ label: "Add a place", to: "/explore/add" }}
      />
    ) : (
      <>
        <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.09em] text-primary" aria-live="polite">
          {activeGuide ? (
            <span className="inline-flex items-center gap-2">
              {CAFE_GUIDES.find((g) => g.id === activeGuide)?.title} · {listed.length}
              <button
                type="button"
                onClick={() => setParam("guide", null)}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-muted px-2.5 text-xs font-semibold normal-case tracking-normal text-foreground hover:bg-muted/70"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Show all
              </button>
            </span>
          ) : (
            `${all.length} ${all.length === 1 ? "cafe" : "cafes"} · nearest first`
          )}
        </h2>
        {near.length > 0 && cardGrid(near)}
        {far.length > 0 && (
          <>
            <h2 className={cn("mb-3 text-xs font-bold uppercase tracking-[0.09em] text-muted-foreground", near.length > 0 && "mt-10")}>
              Farther away · over {Math.round(FAR_MINUTES / 60)} hours
            </h2>
            {cardGrid(far, near.length)}
          </>
        )}
        <p className="mt-10 text-center text-xs text-muted-foreground">
          Ride times are a rough guide at hill-road pace, stops included. Hours are as riders last confirmed them.
        </p>
      </>
    );

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Coffee rides in Northeast India — Ridgeloom"
        description="Cafes worth the ride across Northeast India, with the ride time from your town and whether they're open when you get there."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
          <div className="min-w-0">
            {/* Phones: the map on top, the list in a sheet over its edge (Apple Maps). */}
            {!desktop && <div className="relative h-64 overflow-hidden bg-muted sm:h-80">{map}</div>}
            <main
              className={cn(
                "relative bg-background px-4 pb-24 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7",
                !desktop && "-mt-6 rounded-t-[1.75rem] pt-2 shadow-[0_-10px_30px_-18px_rgba(0,0,0,.35)]",
              )}
            >
              {!desktop && <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border" aria-hidden="true" />}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.09em] text-primary">Cafe stops</p>
                  <h1 className="mt-1 font-display text-[1.9rem] leading-[1.05] text-foreground lg:text-[2.4rem]">{pageTitle}</h1>
                </div>
                {fromPill}
              </div>
              <CafeGuides guides={guides} active={activeGuide} onPick={(id) => setParam("guide", id)} className="mt-5" />
              <section aria-label="Cafes" className="mt-6">
                {body}
              </section>
            </main>
          </div>
          {desktop && (
            <aside className="sticky top-[4.5rem] h-[calc(100dvh-4.5rem)] border-l border-border" aria-label="Map">
              {map}
            </aside>
          )}
        </div>
        <Footer />
      </div>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Plan your coffee ride"
        description="Ride times and opening hours follow where you start and when you leave."
        footer={
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
          >
            Show {all.length} {all.length === 1 ? "cafe" : "cafes"}
          </button>
        }
      >
        <h3 className="text-sm font-semibold text-foreground">Riding from</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={locate} disabled={locating} aria-pressed={origin.name === "you"} className={chipClass(origin.name === "you")}>
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />}
            My location
          </button>
          {CAFE_HUBS.map((h) => (
            <button
              key={h.name}
              type="button"
              aria-pressed={origin.name === h.name}
              onClick={() => setParam("from", hubSlug(h.name))}
              className={chipClass(origin.name === h.name)}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {h.name}
            </button>
          ))}
        </div>
        {locateError && (
          <p className="mt-2 text-xs text-destructive" role="alert">
            Couldn't get your location. Pick a town instead.
          </p>
        )}
        <h3 className="mt-6 text-sm font-semibold text-foreground">Leaving</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {leaveChoices.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={sameLeave(leave, o.value, now)}
              onClick={() => setParam("leave", o.value === "now" ? null : o.value)}
              className={chipClass(sameLeave(leave, o.value, now))}
            >
              {o.label}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
};

export default Cafes;
