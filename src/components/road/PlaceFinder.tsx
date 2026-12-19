/**
 * R2.4: Fuel and Dhaba inside Ride Mode (the owner's test ride, 2026-11-24:
 * the buttons used to open Google Maps in a new tab). Lists the pumps or
 * places to eat ahead on the route, nearest first. The leader can add one to
 * the route, a rider can suggest one to the leader, and anyone can hand off
 * to Google Maps.
 *
 * R1.46 (owner's ride, 2026-12-19: a long list with the map far below it):
 * a map on top with numbered pins, then the 3 nearest as numbered rows
 * (pin 1 is row 1), the rest one tap away. Tap a row and the map goes to its
 * pin; tap a pin and its row lights up. If the map can't start, the list
 * stands alone.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2, Navigation, Plus, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import OsmBadge from "@/components/road/OsmBadge";
import { useAddRideStop, useSuggestRideStop, type LiveRide } from "@/hooks/useLiveRide";
import { googleMapsNearbyLink } from "@/lib/maps/googleLink";
import { mapsLink } from "@/lib/sos";
import { liveRideErrorMessage } from "@/lib/liveRide";
import { placeKey, placeKmText, StopError, type FinderKind, type RidePlace } from "@/lib/rideStops";
import { aheadWord, type AheadMode } from "@/lib/ride";
import { isMapEngineConfigured } from "@/lib/map/engine";
import { EARTH } from "@/lib/palette";
import { cn } from "@/lib/utils";
import type { LatLng } from "@/types";

const PlacesMap = lazy(() => import("@/components/road/PlacesMap"));

/** Rows shown before "Show N more". */
const FIRST_ROWS = 3;

interface Props {
  kind: FinderKind;
  places: RidePlace[];
  /** Still fetching from OpenStreetMap. */
  loading: boolean;
  /** OpenStreetMap didn't answer, or there's no signal. */
  failed: boolean;
  mode: AheadMode | null;
  fix: { lat: number; lng: number } | null;
  /** The group ride this rider is in, if any. */
  ride: LiveRide | null;
  isLeader: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
  /** The route to draw (a saved trip's or the group's), if any. */
  line?: LatLng[] | null;
  /** Pumps before a long stretch without fuel (R1.35d): amber ring on the map. */
  lastFuelIds?: ReadonlySet<string>;
}

const TITLE: Record<FinderKind, string> = { fuel: "Fuel ahead", food: "Dhabas and food ahead" };
const GOOGLE_QUERY: Record<FinderKind, string> = { fuel: "petrol pump", food: "dhaba" };

const errorText = (e: unknown) => (e instanceof StopError ? e.message : liveRideErrorMessage(e));

const PlaceFinder = ({ kind, places, loading, failed, mode, fix, ride, isLeader, selectedId, onSelect, onClose, line = null, lastFuelIds }: Props) => {
  const [showAll, setShowAll] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  // A pin past the first rows: open the rest so its row can light up.
  const selectedIndex = places.findIndex((p) => p.id === selectedId);
  useEffect(() => {
    if (selectedIndex >= FIRST_ROWS) setShowAll(true);
  }, [selectedIndex]);
  useEffect(() => {
    if (selectedId) rowRefs.current.get(selectedId)?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [selectedId, showAll]);
  const shown = showAll ? places : places.slice(0, FIRST_ROWS);
  const withMap = isMapEngineConfigured && !mapFailed && places.length > 0;

  const add = useAddRideStop(ride);
  const suggest = useSuggestRideStop(ride?.id ?? null);
  const stopKeys = new Set((ride?.stops ?? []).map(placeKey));
  const busyId = add.isPending ? (add.variables && placeKey(add.variables)) : suggest.isPending ? suggest.variables && placeKey(suggest.variables) : null;

  const onAdd = (p: RidePlace) =>
    add.mutate(
      { name: p.name, lat: p.lat, lng: p.lng },
      {
        onSuccess: () => toast.success(`${p.name} is on the route. The group has been told.`),
        onError: (e) => toast.error(errorText(e)),
      },
    );
  const onSuggest = (p: RidePlace) =>
    suggest.mutate(
      { lat: p.lat, lng: p.lng },
      {
        onSuccess: (r) => toast.success(r?.duplicate ? "Already suggested to your lead." : "Sent to your lead."),
        onError: (e) => toast.error(errorText(e)),
      },
    );

  return (
    <section aria-label={TITLE[kind]} className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{TITLE[kind]}</h2>
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
      {withMap && (
        <div className="relative mt-3 h-60 overflow-hidden rounded-2xl border border-border bg-muted">
          <Suspense fallback={<Skeleton className="absolute inset-0" />}>
            <PlacesMap
              line={line}
              me={fix}
              places={places}
              selectedId={selectedId}
              onSelect={(id) => onSelect(id)}
              lastFuelIds={lastFuelIds}
              onFailed={() => setMapFailed(true)}
            />
          </Suspense>
        </div>
      )}
      {ride && places.length > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {isLeader ? "Add one and the route goes through it." : "Suggest one and your lead can add it."}
        </p>
      )}

      {loading && places.length === 0 ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : places.length === 0 ? (
        <p className="mt-3 text-base text-foreground">
          {failed
            ? "OpenStreetMap isn't answering, or there's no signal. Try Google Maps below."
            : `Nothing on OpenStreetMap ${mode === "nearby" || !mode ? "near you" : "ahead"}. Google Maps may know more.`}
        </p>
      ) : (
        <>
        <ul className="mt-3 space-y-2">
          {shown.map((p, i) => {
            const key = placeKey(p);
            const onRoute = stopKeys.has(key);
            const busy = busyId === key;
            const nav = mapsLink(p.lat, p.lng);
            return (
              <li
                key={p.id}
                ref={(el) => {
                  if (el) rowRefs.current.set(p.id, el);
                  else rowRefs.current.delete(p.id);
                }}
                className={cn("rounded-2xl border p-3", selectedId === p.id ? "border-primary bg-primary/5" : "border-border bg-background")}
              >
                <button
                  type="button"
                  onClick={() => onSelect(selectedId === p.id ? null : p.id)}
                  aria-pressed={selectedId === p.id}
                  aria-label={`${i + 1}. ${p.name}${withMap ? ", show on the map" : ""}`}
                  className="-m-1 flex w-[calc(100%+0.5rem)] items-start gap-3 rounded-xl p-1 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white",
                      lastFuelIds?.has(p.id) && "ring-4 ring-travel-warning",
                    )}
                    style={{ background: kind === "fuel" ? EARTH.slate : EARTH.clay }}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">{p.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {[p.detail, lastFuelIds?.has(p.id) ? "Last fuel for a long stretch" : null, onRoute ? "On the route" : null].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {p.km !== null && (
                    <span className="shrink-0 text-right">
                      <span className="block font-display text-xl font-semibold tabular-nums text-foreground">{placeKmText(p.km)}</span>
                      {p.km >= 0.5 && mode && <span className="text-xs text-muted-foreground">{aheadWord(mode)}</span>}
                    </span>
                  )}
                </button>
                <div className="mt-2 flex flex-wrap gap-2 pl-11">
                  {ride && isLeader && !onRoute && (
                    <Button type="button" size="sm" onClick={() => onAdd(p)} disabled={add.isPending}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                      Add to route
                    </Button>
                  )}
                  {ride && !isLeader && !onRoute && (
                    <Button type="button" size="sm" variant="outline" onClick={() => onSuggest(p)} disabled={suggest.isPending}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                      Suggest to lead
                    </Button>
                  )}
                  {nav && (
                    <Button asChild size="sm" variant="ghost">
                      <a href={nav} target="_blank" rel="noreferrer">
                        <Navigation className="h-4 w-4" aria-hidden="true" />
                        Navigate
                      </a>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {!showAll && places.length > FIRST_ROWS && (
          <Button type="button" variant="outline" className="mt-2 h-12 w-full text-base" onClick={() => setShowAll(true)}>
            <ChevronDown className="h-5 w-5" aria-hidden="true" />
            Show {places.length - FIRST_ROWS} more
          </Button>
        )}
        </>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <OsmBadge />
        <a
          href={googleMapsNearbyLink(GOOGLE_QUERY[kind], fix)}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-primary underline underline-offset-2"
        >
          More in Google Maps
        </a>
      </div>
    </section>
  );
};

export default PlaceFinder;
