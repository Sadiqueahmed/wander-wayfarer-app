/**
 * /explore (P3.1) — every place in one map + list, replacing /destinations
 * and /northeast. Filters live in the URL so a filtered view can be shared:
 * ?q=&state=&type=&month=1-12&rider=1&view=map
 * On phones: a compact header, one chip row with a Filters sheet, and a floating Map button.
 */
import { lazy, useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Bike, CalendarDays, Coffee, MapPin, Mountain, Navigation, Plus, SlidersHorizontal, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, MapListPill, MapPanel, PageHeader, PlaceCard, type FilterOption } from "@/components/design";
import ExploreFilterSheet from "@/components/explore/ExploreFilterSheet";
import { chipClass } from "@/components/stays/stayDisplay";
import { useBreakpoint } from "@/hooks/useBreakpoint";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { placeImage } from "@/data/placePhotos";
import { PERMIT_LABEL, bestMonthsLabel, guideForState, stateGuidePath } from "@/data/stateGuides";
import { useExplorePlaces, type ExplorePlace } from "@/hooks/useExplorePlaces";
import { MONTH_NAMES, NE_STATES, PLACE_TYPES, isGoodInMonth, placePath, placeTypeLabel } from "@/lib/places";
import { planLink } from "@/lib/planner/prefill";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";
import AppExploreMap from "@/components/app/AppExploreMap";

const ExploreMap = lazy(() => import("@/components/explore/ExploreMap"));

const ANY = "all";

const Explore = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: places = [], isLoading, isError, refetch } = useExplorePlaces();
  const breakpoint = useBreakpoint();
  const desktop = breakpoint === "desktop";
  // Phones get a short row card (thumbnail beside the text) so 49 places isn't a 19,000px scroll.
  const phone = breakpoint === "mobile";
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = params.get("q") ?? "";
  const state = params.get("state") ?? ANY;
  const type = params.get("type") ?? ANY;
  const monthParam = Number(params.get("month"));
  const month = monthParam >= 1 && monthParam <= 12 ? monthParam - 1 : null;
  const rider = params.get("rider") === "1";
  // The app opens on the map (P11.8 B4a, 05-explore); the website opens on the list.
  const app = isNative();
  const view = app ? (params.get("view") === "list" ? "list" : "map") : params.get("view") === "map" ? "map" : "list";
  const thisMonth = new Date().getMonth();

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
  // Type, month and rider live in the Filters sheet on phones; this is its badge.
  const sheetFilters = (type !== ANY ? 1 : 0) + (month != null ? 1 : 0) + (rider ? 1 : 0);
  const clearSheet = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const k of ["type", "month", "rider"]) next.delete(k);
        return next;
      },
      { replace: true },
    );
  const clearAll = () => setParams((prev) => (prev.get("view") ? new URLSearchParams({ view: prev.get("view")! }) : new URLSearchParams()), { replace: true });

  const stateCount = new Set(places.map((p) => p.state).filter(Boolean)).size;
  const guide = state === ANY ? undefined : guideForState(state);

  // Search, Filters, the state chips and Cafes: above the list, or over the app's map.
  const filterBar = (
    <FilterBar
      label="Filter by state"
      options={stateOptions}
      value={state}
      onChange={(v) => setParam("state", v)}
      hideEmpty
      leading={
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
      }
      trailingBesideSearch
      trailing={
        hasCafes ? (
          <button
            type="button"
            aria-pressed={type === "cafe"}
            onClick={() => setParam("type", type === "cafe" ? ANY : "cafe")}
            className={chipClass(type === "cafe")}
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
            Cafes
          </button>
        ) : undefined
      }
      search={{ value: q, onChange: (v) => setParam("q", v), placeholder: "Search places" }}
    />
  );

  const list = isLoading ? (
    <div className="grid gap-4 sm:grid-cols-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />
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
  ) : (
    <ul className={cn("grid sm:grid-cols-2", phone ? "gap-3" : "gap-4")}>
      {filtered.map((p) => (
        <li key={p.id} className="flex">
          <PlaceCard
            className="w-full"
            layout={phone ? "row" : "grid"}
            name={p.name}
            region={p.state ?? p.location}
            kind={placeTypeLabel(p.category)}
            season={p.best_time ?? undefined}
            description={p.description ?? undefined}
            image={placeImage(p)}
            tags={p.biker_friendly ? ["Rider-friendly"] : undefined}
            trust={p.verification === "community" ? "community" : undefined}
            to={placePath(p)}
            actions={
              <Link
                to={planLink({ to: p.name, lng: p.lngLat?.[0], lat: p.lngLat?.[1] })}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium text-foreground hover:border-foreground/30 desk:h-8 desk:px-3 sm:text-xs"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                Plan a trip
              </Link>
            }
          />
        </li>
      ))}
    </ul>
  );

  const seo = (
    <SEO
      title="Explore Northeast India — valleys, passes, villages and waterfalls"
      description="Every place on Ridgeloom across Assam, Meghalaya, Arunachal Pradesh, Nagaland, Manipur, Mizoram, Tripura and Sikkim, on one map. Filter by state, type, season and rider-friendly roads."
    />
  );
  const filterSheet = (
    <ExploreFilterSheet
      open={filtersOpen}
      onOpenChange={setFiltersOpen}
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

  if (app && view === "map") {
    return (
      <>
        {seo}
        <Header />
        <AppExploreMap places={filtered} isLoading={isLoading} controls={filterBar} onList={() => setParam("view", "list")} />
        {filterSheet}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {seo}
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Explore"
          title="Places across the Northeast"
          compact={{
            title: "Explore",
            // The live count sits right above the list, so it isn't repeated here.
            summary: "Filter by month and how you ride.",
          }}
          description={
            places.length > 0
              ? `${places.length} places across ${stateCount} states, from living root bridges to high passes. Filter by when you're going and how you travel.`
              : "Living root bridges, high passes, river islands and villages across the eight states."
          }
          actions={
            <>
              <Link
                to="/festivals"
                className="inline-flex h-10 desk:h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:border-foreground/30"
              >
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Festivals
              </Link>
              <Link
                to="/explore/add"
                className="inline-flex h-10 desk:h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:border-foreground/30"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add a place
              </Link>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            {filterBar}
            {/* Desktop: the selects fit inline. Phones use the Filters sheet. */}
            <div className="hidden flex-wrap items-center gap-2 lg:flex">
              <Select value={type} onValueChange={(v) => setParam("type", v)}>
                <SelectTrigger className="h-10 desk:h-9 w-auto min-w-[9.5rem] rounded-full bg-card" aria-label="Place type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All types</SelectItem>
                  {typeOptions.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={month == null ? ANY : String(month + 1)} onValueChange={(v) => setParam("month", v)}>
                <SelectTrigger className="h-10 desk:h-9 w-auto min-w-[9.5rem] rounded-full bg-card" aria-label="Good to visit in">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Any month</SelectItem>
                  {MONTH_NAMES.map((name, i) => (
                    <SelectItem key={name} value={String(i + 1)}>
                      {i === thisMonth ? `${name} (this month)` : name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button type="button" aria-pressed={rider} onClick={() => setParam("rider", rider ? null : "1")} className={chipClass(rider)}>
                <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                Rider-friendly
              </button>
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
          </div>
        </PageHeader>

        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:pb-16">
          <section aria-labelledby="explore-results" className={cn(view === "map" && "hidden lg:block")}>
            <h2 id="explore-results" className="mb-4 text-sm text-muted-foreground" aria-live="polite">
              {isLoading ? "Loading places…" : `${filtered.length} ${filtered.length === 1 ? "place" : "places"}`}
            </h2>
            {type === "cafe" && (
              <Link
                to="/cafes"
                className="group mb-4 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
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
                className="group mb-4 flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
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
            {list}
            {!isLoading && places.length > 0 && (
              <aside aria-label="More" className="mt-6 grid gap-3 rounded-2xl border border-dashed border-border p-4 sm:grid-cols-2">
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
          </section>

          <aside aria-label="Map" className={cn("lg:block", view === "list" && "hidden")}>
            <div className="lg:sticky lg:top-[5.5rem]">
              <MapPanel heightClassName="h-[70vh] lg:h-[calc(100vh-7.5rem)]">
                <ExploreMap places={filtered} />
              </MapPanel>
              {filtered.some((p) => p.verification === "community" && p.lngLat) && (
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-paper" aria-hidden="true" />
                    Listed by Ridgeloom or confirmed by riders
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-river ring-2 ring-paper" aria-hidden="true" />
                    Community-added, unverified
                  </span>
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
      {(!desktop || app) && places.length > 0 && (
        <MapListPill view={view} onToggle={() => setParam("view", app ? (view === "list" ? null : "list") : view === "map" ? null : "map")} />
      )}
      {filterSheet}
      <Footer />
    </div>
  );
};

export default Explore;
