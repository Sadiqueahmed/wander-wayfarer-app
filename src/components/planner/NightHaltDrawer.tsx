/**
 * NightHaltDrawer — homestays within a 10 km corridor of the calculated route,
 * in route order, with one-click "Add night halt" into the trip's stops.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { BedDouble, Bike, ShowerHead, Flame, Signal, Plus, Check, Route, ArrowUpRight } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStays } from "@/hooks/useStays";
import { withinCorridor } from "@/lib/geo/corridor";
import { isSamePlace } from "@/lib/geo/nightHalt";
import { STAY_TYPES, type Stay, type StayType } from "@/types/stay";
import type { RouteData, Waypoint } from "@/types";

export const CORRIDOR_KM = 10;

interface Props {
  waypoints: Waypoint[];
  routeData: RouteData;
  onAdd: (stay: Stay) => void;
}

const NightHaltDrawer = ({ waypoints, routeData, onAdd }: Props) => {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const { stays } = useStays();
  const line = routeData.coordinates;
  const hasRoute = !!line && line.length >= 2;

  const hits = useMemo(
    () =>
      hasRoute
        ? withinCorridor(
            stays,
            (s) => (s.latitude != null && s.longitude != null ? { lat: s.latitude, lng: s.longitude } : null),
            line!,
            CORRIDOR_KM,
          )
        : [],
    [stays, line, hasRoute],
  );

  const isAdded = (s: Stay) =>
    s.latitude != null && s.longitude != null && waypoints.some((w) => isSamePlace(w, { lat: s.latitude!, lng: s.longitude! }));

  const handleAdd = (s: Stay) => {
    onAdd(s);
    toast.success(`${s.is_demo ? s.village : s.name} added as a night halt`, {
      description: "Placed in route order. The route will recalculate.",
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          className="w-full flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors"
          style={{ background: "#FAF7F2", border: "1px solid rgba(20, 18, 15, 0.08)" }}
        >
          <span className="flex items-center gap-3">
            <span
              className="h-9 w-9 rounded-lg flex items-center justify-center"
              style={{ background: "rgba(217, 119, 6, 0.12)" }}
            >
              <BedDouble className="h-4 w-4" style={{ color: "#B45309" }} />
            </span>
            <span>
              <span className="block text-sm font-medium" style={{ color: "#14120F" }}>
                Night halts along your route
              </span>
              <span className="block text-xs" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                {hasRoute
                  ? `${hits.length} homestay${hits.length === 1 ? "" : "s"} within ${CORRIDOR_KM} km`
                  : "Set a start and end to search the route corridor"}
              </span>
            </span>
          </span>
          {hasRoute && (
            <span
              className="text-sm font-mono tabular-nums font-semibold px-2.5 py-1 rounded-md"
              style={{ background: "#14120F", color: "#FAF7F2" }}
            >
              {hits.length}
            </span>
          )}
        </button>
      </SheetTrigger>

      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={isMobile ? "max-h-[85vh] overflow-y-auto rounded-t-2xl" : "w-full sm:max-w-md overflow-y-auto"}
        style={{ background: "#FAF7F2" }}
      >
        <SheetHeader className="text-left">
          <SheetTitle style={{ fontFamily: "'DM Serif Display', serif", fontWeight: 400, color: "#14120F" }}>
            Night halts
          </SheetTitle>
          <SheetDescription>
            Homestays within {CORRIDOR_KM} km of your route, in the order you'll reach them.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          {!hasRoute ? (
            <EmptyState text="Add a start and an end point on the Route tab. Once the route is calculated, stays along it show up here." />
          ) : hits.length === 0 ? (
            <EmptyState text={`No homestays listed within ${CORRIDOR_KM} km of this route yet.`} />
          ) : (
            hits.map(({ item: s, distanceKm, alongKm }) => {
              const added = isAdded(s);
              return (
                <div
                  key={s.id}
                  className="rounded-xl p-4"
                  style={{ background: "#FFFFFF", border: "1px solid rgba(20, 18, 15, 0.08)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider" style={{ color: "#B45309" }}>
                        {STAY_TYPES[s.stay_type as StayType] ?? "Stay"}
                        {s.is_demo && " · DEMO"}
                      </p>
                      <p className="text-sm font-semibold truncate" style={{ color: "#14120F" }}>
                        {s.name}
                      </p>
                      <p className="text-xs" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        {s.village}, {s.state}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums text-[11px] leading-relaxed" style={{ color: "rgba(20, 18, 15, 0.55)" }}>
                      <div className="flex items-center justify-end gap-1">
                        <Route className="h-3 w-3" /> km {Math.round(alongKm)}
                      </div>
                      <div>{distanceKm < 1 ? "<1" : distanceKm.toFixed(1)} km off</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2" style={{ color: "rgba(20, 18, 15, 0.35)" }}>
                      {s.has_bike_parking && <Bike className="h-3.5 w-3.5" aria-label="Bike parking" />}
                      {s.has_hot_water && <ShowerHead className="h-3.5 w-3.5" aria-label="Hot water" />}
                      {s.has_fireplace && <Flame className="h-3.5 w-3.5" aria-label="Fireplace" />}
                      {s.network_reliability === "good" && <Signal className="h-3.5 w-3.5" aria-label="Good signal" />}
                      {s.price_min != null && (
                        <span className="text-xs font-mono tabular-nums" style={{ color: "#14120F" }}>
                          ₹{s.price_min.toLocaleString("en-IN")}+
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleAdd(s)}
                      disabled={added}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:cursor-default"
                      style={
                        added
                          ? { background: "rgba(5, 150, 105, 0.1)", color: "#047857" }
                          : { background: "#14120F", color: "#FAF7F2" }
                      }
                    >
                      {added ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> In your route
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Add night halt
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}

          <Link
            to="/stays"
            className="flex items-center justify-center gap-1 pt-2 text-xs underline-offset-2 hover:underline"
            style={{ color: "rgba(20, 18, 15, 0.5)" }}
          >
            Browse all stays <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="text-center py-10 px-4">
    <BedDouble className="h-7 w-7 mx-auto mb-3" style={{ color: "rgba(20, 18, 15, 0.2)" }} />
    <p className="text-sm" style={{ color: "rgba(20, 18, 15, 0.55)" }}>
      {text}
    </p>
  </div>
);

export default NightHaltDrawer;
