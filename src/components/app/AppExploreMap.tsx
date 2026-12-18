/**
 * Explore in the Android app opens on the map (P11.8 B4a, the 05-explore
 * mockup): the map fills the screen under the search and the state chips, and
 * a sheet at the foot says how many places are in view, with a sideways row of
 * them and a List button. The list (and the website) keep the existing page.
 *
 * "In view" follows the map as you pan. Until the map has reported (or when
 * it can't load), it's every place that matches the filters.
 */
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { List, MapPin, Mountain } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { placeImage } from "@/data/placePhotos";
import { guideForState } from "@/data/stateGuides";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { NE_STATES, placePath, placeTypeLabel } from "@/lib/places";
import { cn } from "@/lib/utils";

const ExploreMap = lazy(() => import("@/components/explore/ExploreMap"));

const stateLabel = (state: string) => NE_STATES.find((s) => s.value === state)?.label ?? state;

/** "Meghalaya and Assam", "Meghalaya, Assam and 2 more". */
function statesLine(places: Pick<ExplorePlace, "state">[]): string {
  const states = [...new Set(places.map((p) => p.state).filter((s): s is string => !!s))].map(stateLabel);
  if (states.length === 0) return "";
  if (states.length === 1) return states[0];
  if (states.length === 2) return `${states[0]} and ${states[1]}`;
  return `${states[0]}, ${states[1]} and ${states.length - 2} more`;
}

const PERMIT_SHORT = { ilp: "ILP needed", areas: "Permit in some areas", none: "No permit" } as const;

interface Props {
  places: ExplorePlace[];
  isLoading: boolean;
  /** The search field and chip rows, laid over the top of the map. */
  controls: ReactNode;
  onList: () => void;
}

const AppExploreMap = ({ places, isLoading, controls, onList }: Props) => {
  const [inView, setInView] = useState<Set<string> | null>(null);
  const shown = useMemo(() => (inView ? places.filter((p) => inView.has(p.slug)) : places), [places, inView]);
  const count = shown.length;

  // The guide button floats above the sheet here, not just above the tabs (src/index.css).
  useEffect(() => {
    document.documentElement.dataset.mapSheet = "";
    return () => {
      delete document.documentElement.dataset.mapSheet;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 bg-background" data-testid="app-explore-map" data-no-pull>
      <div className="absolute inset-0">
        <Suspense fallback={<Skeleton className="h-full w-full rounded-none" />}>
          <ExploreMap places={places} fullScreen onViewChange={setInView} />
        </Suspense>
      </div>

      {/* Search and chips over the map, on a fade so they read against any tiles. */}
      <div
        className="absolute inset-x-0 top-0 z-10 px-4 pb-6 pt-[calc(3.5rem+0.5rem)]"
        style={{ background: "linear-gradient(180deg, hsl(var(--background)) 0%, hsl(var(--background) / 0.85) 55%, hsl(var(--background) / 0) 100%)" }}
      >
        {controls}
      </div>

      {/* The sheet: how many places are in view, a row of them, and List. */}
      <section
        aria-labelledby="in-view-title"
        className="absolute inset-x-0 bottom-[calc(4.5rem+max(env(safe-area-inset-bottom,0px),8px))] z-10 rounded-t-[1.75rem] border-t border-border bg-popover pb-4 pt-2 shadow-[0_-12px_32px_rgba(0,0,0,0.35)]"
        data-testid="explore-sheet"
      >
        <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/40" />
        <div className="mb-3 flex items-center justify-between gap-3 px-5">
          <div className="min-w-0">
            <h2 id="in-view-title" className="font-display text-[1.2rem] text-foreground" aria-live="polite">
              {isLoading ? "Loading places…" : `${count} ${count === 1 ? "place" : "places"} ${inView ? "in view" : "to explore"}`}
            </h2>
            {!isLoading && count > 0 && <p className="truncate text-[0.8125rem] text-muted-foreground">{statesLine(shown)}</p>}
          </div>
          <button
            type="button"
            onClick={onList}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-border px-4 text-[0.95rem] font-semibold text-foreground active:bg-muted"
          >
            <List className="h-4 w-4" aria-hidden="true" />
            List
          </button>
        </div>

        {isLoading ? (
          <div className="flex gap-3 overflow-hidden px-5">
            <Skeleton className="h-[5.75rem] w-[18rem] shrink-0 rounded-[1.125rem]" />
            <Skeleton className="h-[5.75rem] w-[18rem] shrink-0 rounded-[1.125rem]" />
          </div>
        ) : count === 0 ? (
          <p className="flex items-center gap-2 px-5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            No places here. Zoom out, or change the filters.
          </p>
        ) : (
          <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 [scrollbar-width:none]" aria-label="Places in view">
            {shown.map((p) => {
              const img = placeImage(p);
              const permit = guideForState(p.state)?.permits.indians;
              return (
                <li key={p.id} className="shrink-0 snap-start">
                  <Link to={placePath(p)} className="flex w-[18rem] items-center gap-3 rounded-[1.125rem] bg-card p-2 active:bg-muted" data-testid="in-view-card">
                    <span className="relative h-[4.75rem] w-[4.75rem] shrink-0 overflow-hidden rounded-xl bg-muted">
                      {img ? (
                        <img src={img.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : (
                        <Mountain className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-muted-foreground/50" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[0.95rem] font-semibold text-foreground">{p.name}</b>
                      <small className="block truncate text-[0.8125rem] text-muted-foreground">
                        {[placeTypeLabel(p.category), p.state && stateLabel(p.state)].filter(Boolean).join(" · ")}
                      </small>
                      {permit && (
                        <span className={cn("mt-1.5 inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold", permit === "none" ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary")}>
                          {PERMIT_SHORT[permit]}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

export default AppExploreMap;
