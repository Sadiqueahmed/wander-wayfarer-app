/**
 * /stays (P5.2) — homestays, campsites and guesthouses on one list + map,
 * with bike and car rentals below. Filters live in the URL so a filtered view
 * can be shared: ?q=&state=&kind=homestay|camp|guesthouse&has=bike,hotwater,fire,signal&view=map
 * Each card opens the listing page (/stays/<name>-<id>).
 */
import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Bike, Car, Flame, Home, Info, List, Map as MapIcon, Plus, SearchX, ShowerHead, Signal, Tent, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, MapPanel, PageHeader, type FilterOption } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import StayCard from "@/components/stays/StayCard";
import AddHomestayModal from "@/components/stays/AddHomestayModal";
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
  type Amenity,
} from "@/lib/listings/stays";
import { cn } from "@/lib/utils";

// Mapbox GL is heavy; only load it when the map is on screen.
const StaysMap = lazy(() => import("@/components/stays/StaysMap"));
const TransportRentals = lazy(() => import("@/components/planner/TransportRentals"));

const ANY = "all";

const AMENITY_ICONS: Record<Amenity, React.ElementType> = { bike: Bike, hotwater: ShowerHead, fire: Flame, signal: Signal };
const KIND_ICONS = { homestay: Home, camp: Tent, guesthouse: Home } as const;

const chipClass = (active: boolean) =>
  cn(
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
    active ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-card text-foreground hover:border-foreground/30",
  );

const Stays = () => {
  const navigate = useNavigate();
  const desktop = useBreakpoint() === "desktop";
  const [params, setParams] = useSearchParams();
  const { stays, tableReady, isLoading, error } = useStays();
  const [addOpen, setAddOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null);

  const q = params.get("q") ?? "";
  const stateParam = params.get("state");
  const state = stateParam && NE_STATES.some((s) => s.value === stateParam) ? stateParam : null;
  const kindParam = params.get("kind");
  const kind = isStayKind(kindParam) ? kindParam : null;
  const amenities = parseAmenities(params.get("has"));
  const view = params.get("view") === "map" ? "map" : "list";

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
  const unmapped = filtered.filter((s) => s.latitude == null || s.longitude == null).length;
  const mappedOutOfView = desktop && visibleIds ? filtered.length - unmapped - listed.length : 0;
  // Stays with no pin can't be "in view", so on desktop they're listed after the ones that are.
  const listedWithUnmapped = useMemo(
    () => (desktop && visibleIds ? [...listed, ...filtered.filter((s) => s.latitude == null || s.longitude == null)] : listed),
    [desktop, visibleIds, listed, filtered],
  );

  const filtersOn = q !== "" || state != null || kind != null || amenities.length > 0;
  const clearAll = () =>
    setParams((prev) => (prev.get("view") ? new URLSearchParams({ view: prev.get("view")! }) : new URLSearchParams()), { replace: true });

  const stateCount = new Set(stays.map((s) => s.state)).size;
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

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Northeast homestays, campsites and bike rentals — Ridgeloom"
        description="Family homestays, bamboo huts, campsites and guesthouses across Northeast India, plus bike and car rentals. Contact hosts directly, with no booking platform and no commission."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Stays"
          title="Sleep where the road runs out"
          description={
            stays.length > 0
              ? `${stays.length} ${stays.length === 1 ? "stay" : "stays"} across ${stateCount} ${stateCount === 1 ? "state" : "states"}. Call or WhatsApp the host directly: no booking platform, no commission.`
              : "Family homestays, bamboo huts and campsites across the eight states. Contact the host directly: no booking platform, no commission."
          }
          actions={
            <div className="flex items-center gap-4">
              <a href="#transport" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <Car className="h-4 w-4" aria-hidden="true" />
                Bikes & cars ↓
              </a>
              <Link to="/host" className="text-sm font-medium text-primary hover:underline">
                Run a homestay?
              </Link>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add a homestay
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <FilterBar
              label="Filter by state"
              options={stateOptions}
              value={state ?? ANY}
              onChange={(v) => setParam("state", v)}
              search={{ value: q, onChange: (v) => setParam("q", v), placeholder: "Search stays, villages, hosts" }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Kind of stay" className="flex flex-wrap gap-2">
                {STAY_LISTING_TYPES.map((k) => {
                  const Icon = KIND_ICONS[k];
                  const n = forKinds.filter((s) => s.listing_type === k).length;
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
                      <span className={cn("tabular-nums text-xs", kind === k ? "text-secondary-foreground/70" : "text-muted-foreground")}>{n}</span>
                    </button>
                  );
                })}
              </div>
              <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
              <div role="group" aria-label="Amenities" className="flex flex-wrap gap-2">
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
              </div>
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
              <div role="group" aria-label="View" className="ml-auto flex rounded-full border border-border bg-card p-0.5 lg:hidden">
                {(["list", "map"] as const).map((v) => {
                  const Icon = v === "list" ? List : MapIcon;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={view === v}
                      onClick={() => setParam("view", v === "list" ? null : "map")}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium capitalize",
                        view === v ? "bg-secondary text-secondary-foreground" : "text-muted-foreground",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {v}
                    </button>
                  );
                })}
              </div>
            </div>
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

        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <section aria-labelledby="stays-results" className={cn(view === "map" && "hidden lg:block")}>
            <h2 id="stays-results" className="mb-4 text-sm text-muted-foreground" aria-live="polite">
              {isLoading && stays.length === 0
                ? "Loading stays…"
                : `${filtered.length} ${filtered.length === 1 ? "stay" : "stays"}`}
              {mappedOutOfView > 0 && ` · ${mappedOutOfView} outside the map view`}
              {unmapped > 0 && ` · ${unmapped} not on the map yet`}
            </h2>
            {list}
          </section>

          <aside aria-label="Map" className={cn("lg:block", view === "list" && "hidden")}>
            <div className="lg:sticky lg:top-[5.5rem]">
              {mapShown && (
                <MapPanel heightClassName="h-[70vh] lg:h-[calc(100vh-7.5rem)]">
                  <StaysMap stays={filtered} onVisibleChange={setVisibleIds} onOpen={openStay} />
                </MapPanel>
              )}
              {unmapped > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {unmapped} {unmapped === 1 ? "stay doesn't" : "stays don't"} have a map location yet. {desktop ? "They're at the end of the list." : "They're in the list."}
                </p>
              )}
            </div>
          </aside>
        </div>

        {/* Bikes, cars and drivers: vehicle_rental listings since P5.1. */}
        <section id="transport" aria-label="Bike and car rentals" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pb-16 sm:px-6">
          <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
            <TransportRentals />
          </Suspense>
        </section>
      </div>

      <AddHomestayModal open={addOpen} onOpenChange={setAddOpen} />
      <Footer />
    </div>
  );
};

export default Stays;
