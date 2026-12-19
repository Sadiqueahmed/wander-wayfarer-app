/**
 * /explore (P3.1) — every place in one map + list, replacing /destinations
 * and /northeast. Since Explore step 2 (trial B): "How far do you want to
 * ride?", places grouped into ride rings by road time from your town, with
 * search and one Filters sheet (state, type, month, rider).
 * The URL holds the view so it can be shared:
 * ?from=<hub>&ring=day|weekend|long|unmapped&q=&state=&type=&month=1-12&rider=1
 * Phones (web and app): one map. A strip on top, the list in a sheet over its
 * edge; drag it down (or tap Map) for the map, up (or List) for the list.
 * (An old ?view=map link opens with the map down. R1.53: the separate full
 * map went, the dragged-down sheet is the full map.) Desktop: the list beside
 * a sticky map.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Coffee, List, Loader2, LocateFixed, Map as MapIcon, MapPin, Mountain, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, Sheet, type FilterOption } from "@/components/design";
import ExploreRings, { RingHeader } from "@/components/explore/ExploreRings";
import ExploreRideCard from "@/components/explore/ExploreRideCard";
import ExploreFilterSheet from "@/components/explore/ExploreFilterSheet";
import { chipClass } from "@/components/stays/stayDisplay";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMIT_LABEL, bestMonthsLabel, guideForState, stateGuidePath } from "@/data/stateGuides";
import { useExplorePlaces, type ExplorePlace } from "@/hooks/useExplorePlaces";
import { NE_STATES, PLACE_TYPES, isGoodInMonth } from "@/lib/places";
import { CAFE_HUBS, hubSlug } from "@/lib/cafes";
import { groupByRing, isRingId } from "@/lib/explore/rings";
import { nearestFirst } from "@/lib/explore/ride";
import { useExploreRides } from "@/hooks/useExploreRides";
import { OVERLAP, useMapSheet, type SheetFollower } from "@/hooks/useMapSheet";
import { pullProgress } from "@/lib/explore/sheetSnap";
import { getPosition, lastKnownFix, type GeoFix } from "@/lib/native/geo";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";

const ExploreMap = lazy(() => import("@/components/explore/ExploreMap"));

const ANY = "all";

const Explore = () => {
  const [params, setParams] = useSearchParams();
  const { data: places = [], isLoading, isError, refetch } = useExplorePlaces();
  const breakpoint = useBreakpoint();
  const desktop = breakpoint === "desktop";
  const follower = useRef<SheetFollower>(null);
  const sheet = useMapSheet(!desktop, follower);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = params.get("q") ?? "";
  const state = params.get("state") ?? ANY;
  const type = params.get("type") ?? ANY;
  const monthParam = Number(params.get("month"));
  const month = monthParam >= 1 && monthParam <= 12 ? monthParam - 1 : null;
  const rider = params.get("rider") === "1";
  const app = isNative();
  const ringParam = params.get("ring");
  const ring = isRingId(ringParam) ? ringParam : null;
  const thisMonth = new Date().getMonth();

  // An old "Full map" link (?view=map): open with the map pulled down, then drop the param.
  const wantsMap = useRef(params.get("view") === "map");
  const { snapTo } = sheet;
  useEffect(() => {
    if (!wantsMap.current) return;
    wantsMap.current = false;
    if (!desktop) snapTo("down");
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("view");
        return next;
      },
      { replace: true },
    );
  }, [desktop, snapTo, setParams]);

  const setParam = useCallback(
    (key: string, value: string | null) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value == null || value === "" || value === ANY) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Everything except the state filter, so the state chips can show honest counts.
  const matchesExceptState = useCallback(
    (p: ExplorePlace) => {
      const needle = q.trim().toLowerCase();
      if (needle && ![p.name, p.location, p.description, p.state].some((f) => f?.toLowerCase().includes(needle))) return false;
      if (type !== ANY && p.category !== type) return false;
      if (month != null && !isGoodInMonth(p.best_time, month)) return false;
      if (rider && !p.biker_friendly) return false;
      return true;
    },
    [q, type, month, rider],
  );

  const base = useMemo(() => places.filter(matchesExceptState), [places, matchesExceptState]);
  const filtered = useMemo(() => (state === ANY ? base : base.filter((p) => p.state === state)), [base, state]);

  // Ride times: a town the rider picked, else the rider when the phone already knows where they are, else the
  // busiest town. The fix is read once per visit, so the list doesn't reorder under the rider.
  const [fix, setFix] = useState<GeoFix | null>(() => lastKnownFix());
  const [fromOpen, setFromOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState(false);
  const { origin, rideOf } = useExploreRides(places, fix, params.get("from"));
  const ordered = useMemo(() => nearestFirst(filtered, rideOf), [filtered, rideOf]);
  const groups = useMemo(() => groupByRing(ordered, (p) => isGoodInMonth(p.best_time, thisMonth)), [ordered, thisMonth]);
  const openRing = ring ? groups.find((g) => g.ring.id === ring) : undefined;

  // Opening "See all" or going back to the rings starts at the top of the places, not halfway down the old view.
  const placesRef = useRef<HTMLElement>(null);
  const lastRing = useRef(ring);
  useEffect(() => {
    if (lastRing.current === ring) return;
    lastRing.current = ring;
    const el = placesRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  }, [ring]);

  // Stable, so the memoised rings don't re-render when only the phone sheet moves.
  const openRingById = useCallback((id: string) => setParam("ring", id), [setParam]);

  const locate = async () => {
    setLocating(true);
    setLocateError(false);
    try {
      setFix(await getPosition({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 }));
      setParam("from", null);
    } catch {
      setLocateError(true);
    } finally {
      setLocating(false);
    }
  };

  const stateOptions: FilterOption[] = useMemo(
    () => [
      { value: ANY, label: "All states", count: base.length },
      ...NE_STATES.map((s) => ({ value: s.value, label: s.label, count: base.filter((p) => p.state === s.value).length })),
    ],
    [base],
  );

  // Only offer types that exist, plus whatever is selected (so a shared link never shows a blank select).
  const typeOptions = useMemo(() => {
    const present = new Set(places.map((p) => p.category));
    return PLACE_TYPES.filter((t) => present.has(t.value) || t.value === type);
  }, [places, type]);

  // Cafes (R1.45d) get their own chip beside the search, so riders notice them at a glance.
  const hasCafes = typeOptions.some((t) => t.value === "cafe");

  const filtersOn = q !== "" || state !== ANY || type !== ANY || month != null || rider;
  // State, type, month and rider live in the Filters sheet; this is its badge.
  const sheetFilters = (state !== ANY ? 1 : 0) + (type !== ANY ? 1 : 0) + (month != null ? 1 : 0) + (rider ? 1 : 0);
  const clearSheet = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const k of ["state", "type", "month", "rider"]) next.delete(k);
        return next;
      },
      { replace: true },
    );
  const clearAll = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams();
        const from = prev.get("from");
        if (from) next.set("from", from);
        return next;
      },
      { replace: true },
    );
  const guide = state === ANY ? undefined : guideForState(state);

  // Search, Filters and Cafes, one row (the state chips moved into Filters, so the top stays calm).
  const controls = (
    <div className="flex items-center gap-2">
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">Search places</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setParam("q", e.target.value)}
          placeholder="Search places"
          className="h-11 w-full rounded-full border border-border bg-card pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <button
        type="button"
        onClick={() => setFiltersOpen(true)}
        aria-label={sheetFilters ? `Filters, ${sheetFilters} on` : "Filters"}
        className={cn(chipClass(sheetFilters > 0), "h-11 shrink-0")}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Filters</span>
        {sheetFilters > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
            {sheetFilters}
          </span>
        )}
      </button>
      {hasCafes && (
        <button
          type="button"
          aria-pressed={type === "cafe"}
          onClick={() => setParam("type", type === "cafe" ? ANY : "cafe")}
          className={cn(chipClass(type === "cafe"), "h-11 shrink-0")}
        >
          <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
          Cafes
        </button>
      )}
    </div>
  );

  const fromLabel = origin.name === "you" ? "Riding from your location" : `Riding from ${origin.name}`;
  const fromPill = (
    <button
      type="button"
      onClick={() => setFromOpen(true)}
      className="flex h-14 w-full min-w-0 items-center gap-3 rounded-full border border-border bg-card pl-4 pr-1.5 text-left shadow-[0_18px_40px_-22px_rgba(40,25,10,.45)] transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:max-w-[26rem]"
    >
      <MapPin className="h-5 w-5 shrink-0 text-foreground" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-foreground">{fromLabel}</span>
        <span className="block truncate text-xs text-muted-foreground">Ride times start here</span>
      </span>
      {/* "Change", not a sliders icon: Filters sits right below and has that one. */}
      <span className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-primary pl-4 pr-3 text-sm font-semibold text-primary-foreground">
        Change
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );

  const extras = (
    <>
      {type === "cafe" && (
        <Link
          to="/cafes"
          className="group mb-6 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
        >
          <span className="min-w-0">
            <span className="block font-display text-lg text-foreground">Coffee rides</span>
            <span className="block text-sm text-muted-foreground">Ride time from your town, and whether it's open when you get there</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
      {guide && (
        <Link
          to={stateGuidePath(guide)}
          className="group mb-6 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
        >
          <span className="min-w-0">
            <span className="block font-display text-lg text-foreground">{guide.state} guide</span>
            <span className="block text-sm text-muted-foreground">
              {PERMIT_LABEL[guide.permits.indians]} · Best {bestMonthsLabel(guide.season.months)} · Road notes
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    </>
  );

  const results = isLoading ? (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="aspect-[4/3] w-[78%] shrink-0 rounded-[1.25rem] sm:w-[46%] lg:w-[32%]" />
      ))}
    </div>
  ) : isError ? (
    <EmptyState
      icon={Mountain}
      title="Places didn't load"
      description="Check your connection and try again."
      action={{ label: "Try again", onClick: () => refetch() }}
    />
  ) : filtered.length === 0 ? (
    q.trim() ? (
      <EmptyState
        icon={MapPin}
        title={`"${q.trim()}" isn't on Ridgeloom yet`}
        description="If you know where it is, add it for the next rider. Or clear the filters to see every place."
        action={{ label: `Add "${q.trim()}"`, to: `/explore/add?name=${encodeURIComponent(q.trim())}` }}
      />
    ) : (
      <EmptyState
        icon={MapPin}
        title="No places match these filters"
        description="Try another month or state, or clear the filters to see every place."
        action={filtersOn ? { label: "Clear filters", onClick: clearAll } : undefined}
      />
    )
  ) : openRing ? (
    // "See all": the whole ring as a list of big cards, nearest first.
    <section aria-labelledby="ring-open">
      <button
        type="button"
        onClick={() => setParam("ring", null)}
        className="mb-2 inline-flex h-11 items-center gap-1.5 text-sm font-bold text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All ride times
      </button>
      <RingHeader group={openRing} big id="ring-open" />
      <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-7 sm:grid-cols-2">
        {openRing.items.map(({ place: p, ride }, i) => (
          <li key={p.id}>
            <ExploreRideCard place={p} ride={ride} month={thisMonth} index={i} />
          </li>
        ))}
      </ul>
    </section>
  ) : (
    <ExploreRings groups={groups} month={thisMonth} onSeeAll={openRingById} />
  );

  const seo = (
    <SEO
      title="Explore Northeast India — valleys, passes, villages and waterfalls"
      description="Every place on Ridgeloom across Assam, Meghalaya, Arunachal Pradesh, Nagaland, Manipur, Mizoram, Tripura and Sikkim, grouped by how long the ride is from your town. Filter by state, type, season and rider-friendly roads."
    />
  );
  const statesWithPlaces = stateOptions.flatMap((o) => (o.value !== ANY && o.count ? [{ value: o.value, label: o.label, count: o.count }] : []));
  const filterSheet = (
    <ExploreFilterSheet
      open={filtersOpen}
      onOpenChange={setFiltersOpen}
      states={statesWithPlaces}
      state={state === ANY ? null : state}
      onState={(s) => setParam("state", s)}
      types={typeOptions}
      type={type === ANY ? null : type}
      onType={(t) => setParam("type", t)}
      month={month}
      thisMonth={thisMonth}
      onMonth={(m) => setParam("month", m == null ? null : String(m + 1))}
      rider={rider}
      onRider={(on) => setParam("rider", on ? "1" : null)}
      resultCount={filtered.length}
      onClear={clearSheet}
    />
  );
  const fromSheet = (
    <Sheet
      open={fromOpen}
      onOpenChange={setFromOpen}
      title="Where do you ride from?"
      description="Ride times are road times from here."
      footer={
        <button
          type="button"
          onClick={() => setFromOpen(false)}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          Show {filtered.length} {filtered.length === 1 ? "place" : "places"}
        </button>
      }
    >
      <div className="flex flex-wrap gap-2">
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
    </Sheet>
  );

  // The strip map's place under the sheet: the canvas starts `lift` px above the strip (room to
  // slide down with the sheet) and runs past the bottom resting point (rubber band, spring).
  const lift = sheet.snaps ? Math.ceil((sheet.snaps.down - sheet.snaps.up) / 2) + 8 : 0;
  const sheetView = useMemo(
    () =>
      sheet.snaps && sheet.height !== undefined
        ? {
            lift,
            visible: sheet.height - OVERLAP,
            fullVisible: sheet.snaps.down - OVERLAP,
            progress: pullProgress(sheet.height, sheet.snaps),
          }
        : undefined,
    [lift, sheet.snaps, sheet.height],
  );

  // A soft shimmer in the strip until the map fades in (the opening glide waits for its tiles).
  const [mapShown, setMapShown] = useState(false);
  const onMapShown = useCallback(() => setMapShown(true), []);

  const map = (strip = false) => (
    <Suspense fallback={<div className="skeleton-shimmer h-full w-full" aria-hidden="true" />}>
      <ExploreMap
        places={filtered}
        strip={strip}
        freeGestures={strip && sheet.open}
        rideOf={rideOf}
        ref={strip ? follower : undefined}
        sheetView={strip ? sheetView : undefined}
        onShown={strip ? onMapShown : undefined}
      />
    </Suspense>
  );
  // The strip's pill: Map pulls the sheet down, List brings it back up.
  const mapDown = sheet.snap === "down";

  return (
    <div className="min-h-screen bg-background">
      {seo}
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
          <div className="min-w-0">
            {/* Phones: the map strip on top, the list in a sheet over its edge (as on Coffee rides). */}
            {!desktop && (
              <div
                ref={sheet.stripRef}
                className={cn(
                  "relative h-56 overflow-hidden bg-muted sm:h-72",
                  "transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                )}
                style={sheet.height !== undefined ? { height: sheet.height } : undefined}
                data-testid="explore-map-strip"
                data-snap={sheet.snap}
              >
                {!mapShown && <div className="skeleton-shimmer absolute inset-0" aria-hidden="true" />}
                {/* Drawn once, taller than the strip; the strip only clips it, so moving the sheet never
                    resizes the map. It slides and leans in with the sheet (R1.54). */}
                <div
                  className="explore-strip-map absolute inset-x-0"
                  style={
                    sheet.snaps
                      ? ({ top: -lift, height: lift + sheet.snaps.down + 64, "--strip-lift": `${lift + 8}px` } as React.CSSProperties)
                      : { top: 0, height: "calc(100dvh - 4rem)" }
                  }
                >
                  {map(true)}
                </div>
                {/* A soft top edge: the map melts into the header (a gradient; no blur over a live map). */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-4 bg-gradient-to-b from-background/80 to-transparent" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => sheet.snapTo(mapDown ? "up" : "down")}
                  aria-expanded={mapDown}
                  className="absolute bottom-9 right-3 z-10 inline-flex h-11 min-w-[5.5rem] items-center justify-center rounded-full bg-card px-4 text-sm font-bold text-foreground shadow-[0_4px_14px_rgba(0,0,0,.25)] transition-transform active:scale-95 motion-reduce:transition-none"
                  data-testid="explore-map-toggle"
                >
                  {/* Same width either way; the new word fades in. */}
                  <span key={mapDown ? "list" : "map"} className="inline-flex items-center gap-1.5 duration-150 animate-in fade-in-0 motion-reduce:animate-none">
                    {mapDown ? <List className="h-4 w-4" aria-hidden="true" /> : <MapIcon className="h-4 w-4" aria-hidden="true" />}
                    {mapDown ? "List" : "Map"}
                  </span>
                </button>
              </div>
            )}
            <main
              className={cn(
                "relative bg-background px-4 pb-24 sm:px-6 lg:px-8 lg:pb-12 lg:pt-7",
                !desktop && "-mt-6 rounded-t-[1.75rem] pt-2 shadow-[0_-10px_30px_-18px_rgba(0,0,0,.35)]",
              )}
            >
              {/* Phones: the handle and the title are the grip; drag down for more map, up for the list. */}
              <div {...(!desktop ? sheet.gripProps : {})} className={cn(!desktop && "-mx-4 cursor-grab select-none px-4 active:cursor-grabbing sm:-mx-6 sm:px-6")}>
                {!desktop && (
                  <button
                    type="button"
                    onClick={sheet.toggle}
                    aria-label={sheet.snap === "up" ? "Show more map" : "Show the list"}
                    aria-expanded={sheet.snap !== "up"}
                    className="-mt-2 flex h-8 w-full items-center justify-center"
                    data-testid="explore-sheet-grip"
                  >
                    <span className="h-1.5 w-10 rounded-full bg-border" aria-hidden="true" />
                  </button>
                )}
              {/* The app's top bar already says Explore. */}
              {!app && <p className="text-xs font-bold uppercase tracking-[0.09em] text-primary">Explore</p>}
              <h1 className="mt-1 font-display text-[1.9rem] leading-[1.05] text-foreground lg:text-[2.4rem]">How far do you want to ride?</h1>
              <p className="mt-1.5 pb-1 text-sm text-muted-foreground">
                {/* The town is on the pill just below, so it isn't repeated here. */}
                {isLoading || filtered.length === 0
                  ? "Every place across the Northeast, grouped by ride time."
                  : filtersOn
                    ? `${filtered.length} ${filtered.length === 1 ? "place matches" : "places match"}, grouped by ride time.`
                    : `${filtered.length} places across the Northeast, grouped by ride time.`}
              </p>
              </div>
              <div className="mt-4 flex flex-col gap-3">
                {fromPill}
                {controls}
                {filtersOn && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="inline-flex h-9 items-center gap-1 self-start rounded-full px-1 text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear filters
                  </button>
                )}
              </div>
              <section ref={placesRef} aria-label="Places" className="mt-7 scroll-mt-20" aria-live="polite">
                {extras}
                {results}
              </section>
              {!isLoading && places.length > 0 && (
                <aside aria-label="More" className="mt-10 grid gap-3 rounded-2xl border border-dashed border-border p-4 sm:grid-cols-2">
                  <Link to="/explore/add" className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Plus className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">Know a place riders should see?</span>
                      <span className="block text-xs text-muted-foreground">Add it. Riders confirm it, then it's verified.</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                  <Link to="/festivals" className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <CalendarDays className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">Festival calendar</span>
                      <span className="block text-xs text-muted-foreground">Plan the ride around a festival.</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </aside>
              )}
              <p className="mt-8 text-center text-xs text-muted-foreground">Ride times are road times, a rough guide: add stops, weather and slow stretches.</p>
            </main>
          </div>
          {desktop && (
            <aside className="sticky top-[4.5rem] h-[calc(100dvh-4.5rem)] border-l border-border" aria-label="Map">
              {map()}
            </aside>
          )}
        </div>
        <Footer />
      </div>
      {filterSheet}
      {fromSheet}
    </div>
  );
};

export default Explore;
