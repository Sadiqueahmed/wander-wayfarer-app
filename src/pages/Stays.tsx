/**
 * /stays (P5.2) — homestays, campsites and guesthouses on one list + map;
 * bike and car rentals behind the Stays | Bikes & cars switch (P5.8, ?show=rentals).
 * Filters live in the URL so a filtered view can be shared:
 * ?q=&state=&kind=homestay|camp|guesthouse&has=bike,hotwater,fire,signal&view=map
 * On phones (P5.8): a compact header, one chip row with a Filters sheet, and a floating Map button.
 * Each card opens the listing page (/stays/<name>-<id>).
 * "All states" with no filters shows a short row per state (StateRows); a state,
 * search or filter, or moving the desktop map, shows the full list instead.
 */
import BackToTripBar from "@/components/planner/BackToTripBar";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Bike, Car, Flame, Home, Info, Plus, SearchX, ShowerHead, SlidersHorizontal, Signal, Tent, TriangleAlert, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, MapListPill, MapPanel, PageHeader, type FilterOption } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import StayCard from "@/components/stays/StayCard";
import StateRows from "@/components/stays/StateRows";
import RoadStops, { RoadPanel } from "@/components/stays/RoadStops";
import { RoadRail, RoadStrip } from "@/components/stays/RoadProfile";
import { TAWANG_ROAD, groupByRoad } from "@/data/roads";
import { useRoadLows } from "@/hooks/useRoadLows";
import { useActiveStop } from "@/hooks/useActiveStop";
import { useOnline } from "@/hooks/useOnline";
import { ageText } from "@/lib/roadLows";
import { isNative } from "@/lib/native/platform";
import AddHomestayModal from "@/components/stays/AddHomestayModal";
import StaysFilterSheet from "@/components/stays/StaysFilterSheet";
import { chipClass } from "@/components/stays/stayDisplay";
import { useStays } from "@/hooks/useStays";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { NE_STATES } from "@/lib/places";
import { STAY_LISTING_TYPES } from "@/types/stay";
import {
  AMENITIES,
  AMENITY_LABELS,
  STAY_KIND_LABELS,
  filterStays,
  isStayKind,
  listingPath,
  parseAmenities,
  sameIds,
  staysView,
  type Amenity,
  type StayKind,
} from "@/lib/listings/stays";
import { cn } from "@/lib/utils";

// Mapbox GL is heavy; only load it when the map is on screen.
const StaysMap = lazy(() => import("@/components/stays/StaysMap"));
const TransportRentals = lazy(() => import("@/components/planner/TransportRentals"));

const ANY = "all";

const AMENITY_ICONS: Record<Amenity, React.ElementType> = { bike: Bike, hotwater: ShowerHead, fire: Flame, signal: Signal };
const KIND_ICONS: Record<StayKind, React.ElementType> = { homestay: Home, camp: Tent, guesthouse: Home };

const Stays = () => {
  const navigate = useNavigate();
  const desktop = useBreakpoint() === "desktop";
  const [params, setParams] = useSearchParams();
  const { stays, tableReady, isLoading, error, savedAt } = useStays();
  const online = useOnline();
  const app = isNative();
  const { data: lows } = useRoadLows(TAWANG_ROAD);
  const railRef = useRef<HTMLDivElement>(null);
  const { hash } = useLocation();
  const [addOpen, setAddOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null);
  // The map reports the stays in view after every move; skip the update when they're the same.
  const onVisibleChange = useCallback((ids: Set<string>) => setVisibleIds((cur) => (sameIds(cur, ids) ? cur : ids)), []);
  // Set when the person pans or zooms the desktop map: the list then follows the map.
  const [mapMoved, setMapMoved] = useState(false);

  const q = params.get("q") ?? "";
  const stateParam = params.get("state");
  const state = stateParam && NE_STATES.some((s) => s.value === stateParam) ? stateParam : null;
  const kindParam = params.get("kind");
  const kind = isStayKind(kindParam) ? kindParam : null;
  // Memoised on the raw param: a new array each render made the filtered list (and the map) churn.
  const hasParam = params.get("has");
  const amenities = useMemo(() => parseAmenities(hasParam), [hasParam]);
  const view = params.get("view") === "map" ? "map" : "list";
  const show = staysView(params.get("show"), hash);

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

  const toggleAmenity = (a: Amenity) => {
    const next = amenities.includes(a) ? amenities.filter((x) => x !== a) : [...amenities, a];
    setParam("has", next.length ? AMENITIES.filter((x) => next.includes(x)).join(",") : null);
  };

  // Everything except the state, so the state chips can show honest counts.
  const base = useMemo(() => filterStays(stays, { q, state: null, kind, amenities }), [stays, q, kind, amenities]);
  const filtered = useMemo(() => (state ? base.filter((s) => s.state === state) : base), [base, state]);
  // Same again without the kind, for the kind chip counts.
  const forKinds = useMemo(() => filterStays(stays, { q, state, kind: null, amenities }), [stays, q, state, amenities]);

  const stateOptions: FilterOption[] = useMemo(
    () => [
      { value: ANY, label: "All states", count: base.length },
      ...NE_STATES.map((s) => ({ value: s.value, label: s.label, count: base.filter((x) => x.state === s.value).length })),
    ],
    [base],
  );

  // The map is only mounted when it's on screen: beside the list on desktop, or in map view on phones.
  const mapShown = desktop || view === "map";
  // On desktop the list follows the map: only stays inside the current view.
  const listed = useMemo(
    () => (desktop && visibleIds ? filtered.filter((s) => visibleIds.has(s.id)) : filtered),
    [desktop, visibleIds, filtered],
  );
  // Stays with no pin can't be "in view", so on desktop they're listed after the ones that are.
  const listedWithUnmapped = useMemo(
    () => (desktop && visibleIds ? [...listed, ...filtered.filter((s) => s.latitude == null || s.longitude == null)] : listed),
    [desktop, visibleIds, listed, filtered],
  );

  const filtersOn = q !== "" || state != null || kind != null || amenities.length > 0;
  // Rows per state for looking around; the full list once someone is searching or using the map.
  const grouped = !filtersOn && !(desktop && mapMoved);
  const filterKey = `${q}|${state}|${kind}|${amenities.join(",")}`;
  useEffect(() => setMapMoved(false), [filterKey]);
  const seeAllOf = (s: string) => {
    // A new history entry, so Back returns to the rows.
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("state", s);
      return next;
    });
    document.getElementById("stays-results")?.scrollIntoView({ block: "start" });
  };
  // Kind and amenities live in the Filters sheet on phones; this is its badge.
  const sheetFilters = (kind ? 1 : 0) + amenities.length;
  const kindCounts = useMemo(
    () => Object.fromEntries(STAY_LISTING_TYPES.map((k) => [k, forKinds.filter((s) => s.listing_type === k).length])) as Record<StayKind, number>,
    [forKinds],
  );
  const clearAll = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams();
        for (const k of ["view", "show"]) if (prev.get(k)) next.set(k, prev.get(k)!);
        return next;
      },
      { replace: true },
    );
  const clearSheet = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("kind");
        next.delete("has");
        return next;
      },
      { replace: true },
    );
  const setShow = (next: "stays" | "rentals") => {
    // Old #transport links: drop the hash once the switch is used.
    if (hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setParam("show", next === "rentals" ? "rentals" : null);
  };

  const stateCount = new Set(stays.map((s) => s.state)).size;
  // S1: with no filters, the Tawang road first (stops in riding order), then the rest by state.
  const road = useMemo(() => groupByRoad(filtered), [filtered]);
  const onRoad = road.groups.some((g) => g.checked.length + g.listed.length > 0);
  const roadShown = grouped && onRoad;
  const activeStop = useActiveStop(roadShown ? road.groups.length : 0);
  const openStay = useCallback(
    (id: string) => {
      const stay = stays.find((s) => s.id === id);
      if (stay) navigate(listingPath(stay));
    },
    [stays, navigate],
  );

  const shown = listedWithUnmapped;
  const list =
    isLoading && stays.length === 0 ? (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-80 rounded-2xl" />
        ))}
      </div>
    ) : error ? (
      <EmptyState icon={Home} title="Stays didn't load" description="Check your connection and try again." action={{ label: "Reload", onClick: () => window.location.reload() }} />
    ) : stays.length === 0 ? (
      <EmptyState
        icon={Home}
        title="No stays listed yet"
        description="We only list stays someone has checked, so this starts empty. Know a family homestay or a campsite on your route? Add it and we'll verify it."
        action={{ label: "Add a homestay", onClick: () => setAddOpen(true) }}
      />
    ) : grouped && filtered.length > 0 ? (
      onRoad ? (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-5 sm:gap-6">
            <RoadRail road={TAWANG_ROAD} groups={road.groups} lows={lows} active={activeStop} railRef={railRef} />
            <RoadStops groups={road.groups} lows={lows} />
          </div>
          {road.off.length > 0 && (
            <div>
              <h3 className="mb-1 font-display text-xl font-semibold text-foreground">Off the {TAWANG_ROAD.name}</h3>
              <p className="mb-4 text-sm text-muted-foreground">More as hosts join.</p>
              <StateRows stays={road.off} onSeeAll={seeAllOf} />
            </div>
          )}
        </div>
      ) : (
        <StateRows stays={filtered} onSeeAll={seeAllOf} />
      )
    ) : shown.length === 0 ? (
      <EmptyState
        icon={SearchX}
        title={filtered.length > 0 ? "No stays in this part of the map" : "No stays match these filters"}
        description={filtered.length > 0 ? "Zoom out or pan the map to see more." : "Try another state or fewer amenities. Know one that fits? Add it."}
        action={filtersOn && filtered.length === 0 ? { label: "Clear filters", onClick: clearAll } : undefined}
      />
    ) : (
      <ul className="grid gap-4 sm:grid-cols-2">
        {shown.map((stay) => (
          <li key={stay.id} className="flex">
            <StayCard stay={stay} />
          </li>
        ))}
      </ul>
    );

  const summary =
    stays.length > 0
      ? `${stays.length} ${stays.length === 1 ? "stay" : "stays"} · Call or WhatsApp the host. No commission.`
      : "Call or WhatsApp the host directly. No commission.";

  const switcher = (
    <div role="tablist" aria-label="Show" className="flex w-full rounded-full border border-border bg-card p-0.5 sm:w-auto sm:self-start sm:p-1">
      {(
        [
          ["stays", "Stays", Home],
          ["rentals", "Bikes & cars", Car],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={show === id}
          onClick={() => setShow(id)}
          className={cn(
            "inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors desk:h-9 sm:flex-none",
            show === id ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );

  const filtersButton = (
    <button
      type="button"
      onClick={() => setFiltersOpen(true)}
      aria-label={sheetFilters ? `Filters, ${sheetFilters} on` : "Filters"}
      className={cn(chipClass(sheetFilters > 0), "lg:hidden")}
    >
      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
      Filters
      {sheetFilters > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
          {sheetFilters}
        </span>
      )}
    </button>
  );

  /* Kind and amenity chips inline on desktop, where they fit on one line. */
  const desktopChips = (
    <div className="hidden flex-wrap items-center gap-2 lg:flex">
      {STAY_LISTING_TYPES.filter((k) => kindCounts[k] > 0 || kind === k).map((k) => {
        const Icon = KIND_ICONS[k];
        return (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setParam("kind", kind === k ? null : k)}
            className={chipClass(kind === k)}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {STAY_KIND_LABELS[k]}
            <span className={cn("tabular-nums text-xs", kind === k ? "text-secondary-foreground/70" : "text-muted-foreground")}>{kindCounts[k]}</span>
          </button>
        );
      })}
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      {AMENITIES.map((a) => {
        const Icon = AMENITY_ICONS[a];
        const on = amenities.includes(a);
        return (
          <button key={a} type="button" aria-pressed={on} onClick={() => toggleAmenity(a)} className={chipClass(on)}>
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {AMENITY_LABELS[a]}
          </button>
        );
      })}
      {filtersOn && (
        <button
          type="button"
          onClick={clearAll}
          className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Clear
        </button>
      )}
    </div>
  );

  /* The two host actions, at the end of the list rather than above it. */
  const forHosts = (
    <aside aria-label="For hosts" className="mt-6 grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0">
      <Link to="/host" className="group flex min-h-16 items-center gap-3 p-3 hover:bg-muted">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Home className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Run a homestay?</span>
          <span className="block text-xs text-muted-foreground">List it free and talk to riders directly.</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
      <button type="button" onClick={() => setAddOpen(true)} className="group flex min-h-16 items-center gap-3 p-3 text-left hover:bg-muted">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Plus className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Know one we're missing?</span>
          <span className="block text-xs text-muted-foreground">Add a homestay and we'll check it.</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </aside>
  );

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Northeast homestays, campsites and bike rentals — Ridgeloom"
        description="Family homestays, bamboo huts, campsites and guesthouses across Northeast India, plus bike and car rentals. Contact hosts directly, with no booking platform and no commission."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <BackToTripBar />
        <PageHeader
          eyebrow="Stays"
          title="Sleep where the road runs out"
          compact={{ title: "Stays", summary }}
          description={
            stays.length > 0
              ? `${stays.length} ${stays.length === 1 ? "stay" : "stays"} across ${stateCount} ${stateCount === 1 ? "state" : "states"}. Call or WhatsApp the host directly: no booking platform, no commission.`
              : "Family homestays, bamboo huts and campsites across the eight states. Contact the host directly: no booking platform, no commission."
          }
          actions={
            <>
              <Link
                to="/host"
                className="inline-flex h-10 desk:h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:border-foreground/30"
              >
                For hosts
              </Link>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex h-10 desk:h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:border-foreground/30"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add a homestay
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-2 sm:gap-3">
            {switcher}
            {show === "stays" && (
              <>
                <FilterBar
                  label="Filter by state"
                  options={stateOptions}
                  value={state ?? ANY}
                  onChange={(v) => setParam("state", v)}
                  hideEmpty
                  leading={filtersButton}
                  search={{ value: q, onChange: (v) => setParam("q", v), placeholder: "Search stays or villages" }}
                />
                {desktopChips}
              </>
            )}
          </div>
        </PageHeader>

        {!tableReady && (
          <div className="mx-auto mb-6 w-full max-w-6xl px-4 sm:px-6">
            <p className="flex items-start gap-2 rounded-xl bg-primary/10 px-4 py-3 text-xs leading-relaxed text-primary">
              <Info className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              Stay listings and community submissions open once the stays database goes live.
            </p>
          </div>
        )}

        {show === "stays" ? (
          <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:pb-10">
            <section aria-labelledby="stays-results" className={cn(view === "map" && "hidden lg:block")}>
              {(!online || savedAt != null) && stays.length > 0 && (
                <p role="status" className="mb-3 flex items-start gap-2.5 rounded-xl bg-travel-warning/10 px-3.5 py-2.5 text-[0.82rem] text-foreground" data-testid="no-signal-bar">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-travel-warning" aria-hidden="true" />
                  <span>
                    <b className="font-semibold">No signal{savedAt != null ? ` · list saved ${ageText(savedAt)}` : ""}</b>
                    <span className="block text-muted-foreground">Calls still work. WhatsApp messages send when you're back online.</span>
                  </span>
                </p>
              )}
              <h2 id="stays-results" className="mb-3 text-sm text-muted-foreground sm:mb-4" aria-live="polite">
                {isLoading && stays.length === 0
                  ? "Loading stays…"
                  : `${filtered.length} ${filtered.length === 1 ? "stay" : "stays"}`}
                {grouped && stateCount > 1 && ` in ${stateCount} states`}
                {!filtersOn && !grouped && (
                  <button type="button" onClick={() => setMapMoved(false)} className="ml-2 font-semibold text-primary hover:underline">
                    Show by state
                  </button>
                )}
              </h2>
              {list}
              {stays.length > 0 && forHosts}
            </section>

            <aside aria-label="Map" className={cn("lg:block", view === "list" && "hidden")}>
              <div className={cn("flex flex-col gap-4", !(desktop && grouped && onRoad) && "lg:sticky lg:top-[5.5rem]")}>
                {desktop && grouped && onRoad && <RoadPanel groups={road.groups} road={TAWANG_ROAD} lows={lows} />}
                {mapShown && (
                  <MapPanel heightClassName={desktop && grouped && onRoad ? "h-[28rem]" : "h-[70vh] lg:h-[calc(100vh-7.5rem)]"}>
                    <StaysMap stays={filtered} onVisibleChange={onVisibleChange} onUserMove={() => setMapMoved(true)} onOpen={openStay} />
                  </MapPanel>
                )}
              </div>
            </aside>
          </div>
        ) : (
          /* Bikes, cars and drivers: vehicle_rental listings since P5.1. */
          <section id="transport" aria-label="Bike and car rentals" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
            <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
              <TransportRentals />
            </Suspense>
          </section>
        )}
      </div>

      {show === "stays" && roadShown && view === "list" && !desktop && (
        <RoadStrip road={TAWANG_ROAD} groups={road.groups} lows={lows} active={activeStop} railRef={railRef} app={app} />
      )}

      {/* Phones: one floating button flips between the list and the map. */}
      {show === "stays" && stays.length > 0 && !desktop && (
        <MapListPill view={view} onToggle={() => setParam("view", view === "map" ? null : "map")} />
      )}

      <StaysFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        kind={kind}
        kindCounts={kindCounts}
        kindIcons={KIND_ICONS}
        onKind={(k) => setParam("kind", k)}
        amenities={amenities}
        amenityIcons={AMENITY_ICONS}
        onToggleAmenity={toggleAmenity}
        resultCount={filtered.length}
        onClear={clearSheet}
      />
      <AddHomestayModal open={addOpen} onOpenChange={setAddOpen} />
      <Footer />
    </div>
  );
};

export default Stays;
