/**
 * NightHaltDrawer — homestays within a 10 km corridor of the calculated route,
 * in route order, with one-click "Add night halt" into the trip's stops.
 * Stays near the end point are listed separately: they're where you sleep on
 * arrival, so they get contact actions instead of being inserted as a stop.
 */
import { useMemo, useState } from "react";
import { useBackToHere } from "@/lib/planner/backToTrip";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { BedDouble, Bike, ShowerHead, Flame, Signal, Plus, Check, Route, ArrowUpRight, Flag, Phone, MessageCircle } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStays } from "@/hooks/useStays";
import { haversineKm, withinCorridor } from "@/lib/geo/corridor";
import { digitsOnly } from "@/components/planner/stayLayer";
import { isSamePlace } from "@/lib/geo/nightHalt";
import { stayLabel, type Stay } from "@/types/stay";
import type { RouteData, Waypoint } from "@/types";

export const CORRIDOR_KM = 10;
/** Straight-line radius around the end point; hill roads make this ~45 min. */
export const DESTINATION_KM = 25;

interface Props {
  waypoints: Waypoint[];
  routeData: RouteData;
  onAdd: (stay: Stay) => void;
}

const NightHaltDrawer = ({ waypoints, routeData, onAdd }: Props) => {
  const backHere = useBackToHere();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const { stays } = useStays();
  const line = routeData.coordinates;
  const hasRoute = !!line && line.length >= 2;

  const end = waypoints.find((w) => w.type === "end" && !(w.lat === 0 && w.lng === 0));
  const endLabel = end ? (end.name || end.address || "your destination").split(",")[0] : "";

  const nearEnd = useMemo(() => {
    if (!end) return [];
    return stays
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => ({ item: s, distanceKm: haversineKm(end, { lat: s.latitude!, lng: s.longitude! }) }))
      .filter((h) => h.distanceKm <= DESTINATION_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [stays, end?.lat, end?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const corridorHits = useMemo(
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
  // A stay near the destination is listed once, in the destination section.
  const hits = useMemo(() => {
    const nearIds = new Set(nearEnd.map((h) => h.item.id));
    return corridorHits.filter((h) => !nearIds.has(h.item.id));
  }, [corridorHits, nearEnd]);

  const isAdded = (s: Stay) =>
    s.latitude != null && s.longitude != null && waypoints.some((w) => isSamePlace(w, { lat: s.latitude!, lng: s.longitude! }));

  const handleAdd = (s: Stay) => {
    onAdd(s);
    toast.success(`${s.name} added as a night halt`, {
      description: "Placed in route order. The route will recalculate.",
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          className="w-full flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors"
          style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--foreground) / 0.08)" }}
        >
          <span className="flex items-center gap-3">
            <span
              className="h-9 w-9 rounded-lg flex items-center justify-center"
              style={{ background: "hsl(var(--brand) / 0.12)" }}
            >
              <BedDouble className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            </span>
            <span>
              <span className="block text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
                Night halts along your route
              </span>
              <span className="block text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                {hasRoute
                  ? `${hits.length} along the route` + (end ? ` · ${nearEnd.length} near ${endLabel}` : "")
                  : end
                    ? `${nearEnd.length} near ${endLabel}`
                    : "Set a start and end to search the route corridor"}
              </span>
            </span>
          </span>
          {hasRoute && (
            <span
              className="text-sm font-mono tabular-nums font-semibold px-2.5 py-1 rounded-md"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
            >
              {hits.length + nearEnd.length}
            </span>
          )}
        </button>
      </SheetTrigger>

      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={isMobile ? "max-h-[85vh] overflow-y-auto rounded-t-2xl" : "w-full sm:max-w-md overflow-y-auto"}
        style={{ background: "hsl(var(--background))" }}
      >
        <SheetHeader className="text-left">
          <SheetTitle style={{ fontFamily: "'DM Serif Display', serif", fontWeight: 400, color: "hsl(var(--foreground))" }}>
            Night halts
          </SheetTitle>
          <SheetDescription>
            Homestays within {CORRIDOR_KM} km of your route, in the order you'll reach them.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          {end && (
            <section className="space-y-3 pb-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
                <Flag className="h-3.5 w-3.5" style={{ color: "hsl(var(--primary))" }} /> Near {endLabel}
              </h3>
              <p className="text-xs -mt-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                Where to sleep when you arrive: within {DESTINATION_KM} km of your end point, nearest first.
              </p>
              {nearEnd.length === 0 ? (
                <p className="text-xs rounded-xl px-4 py-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--foreground) / 0.08)", color: "hsl(var(--muted-foreground))" }}>
                  No homestays listed within {DESTINATION_KM} km of {endLabel} yet.
                </p>
              ) : (
                nearEnd.map(({ item: s, distanceKm }) => (
                  <DestinationCard key={s.id} stay={s} distanceKm={distanceKm} added={isAdded(s)} onAdd={() => handleAdd(s)} />
                ))
              )}
            </section>
          )}

          {end && hasRoute && (
            <h3 className="flex items-center gap-1.5 pt-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
              <Route className="h-3.5 w-3.5" style={{ color: "hsl(var(--primary))" }} /> Along the way
            </h3>
          )}
          {!hasRoute ? (
            <EmptyState text="Add a start and an end point on the Route tab. Once the route is calculated, stays along it show up here." />
          ) : hits.length === 0 ? (
            <EmptyState text={`No ${nearEnd.length ? "other " : ""}homestays listed within ${CORRIDOR_KM} km of this route yet.`} />
          ) : (
            hits.map(({ item: s, distanceKm, alongKm }) => {
              const added = isAdded(s);
              return (
                <div
                  key={s.id}
                  className="rounded-xl p-4"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--foreground) / 0.08)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-wider" style={{ color: "hsl(var(--primary))" }}>
                        {stayLabel(s)}
                      </p>
                      <p className="text-sm font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                        {s.name}
                      </p>
                      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {s.village}, {s.state}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums text-xs leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <div className="flex items-center justify-end gap-1">
                        <Route className="h-3 w-3" /> km {Math.round(alongKm)}
                      </div>
                      <div>{distanceKm < 1 ? "<1" : distanceKm.toFixed(1)} km off</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {s.has_bike_parking && <Bike className="h-3.5 w-3.5" aria-label="Bike parking" />}
                      {s.has_hot_water && <ShowerHead className="h-3.5 w-3.5" aria-label="Hot water" />}
                      {s.has_fireplace && <Flame className="h-3.5 w-3.5" aria-label="Fireplace" />}
                      {s.network_reliability === "good" && <Signal className="h-3.5 w-3.5" aria-label="Good signal" />}
                      {s.price_min != null && (
                        <span className="text-xs font-mono tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                          ₹{s.price_min.toLocaleString("en-IN")}+
                        </span>
                      )}
                    </div>
                    <AddHaltButton added={added} onAdd={() => handleAdd(s)} />
                  </div>
                </div>
              );
            })
          )}

          <Link
            to="/stays"
            state={backHere}
            className="flex items-center justify-center gap-1 pt-2 text-xs underline-offset-2 hover:underline"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            Browse all stays <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
};

/** Every stay card gets this, near the destination too (R1.4). */
const AddHaltButton = ({ added, onAdd }: { added: boolean; onAdd: () => void }) => (
  <button
    type="button"
    onClick={onAdd}
    disabled={added}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium disabled:cursor-default"
    style={
      added
        ? { background: "hsl(var(--safe) / 0.1)", color: "hsl(var(--safe))" }
        : { background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }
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
);

const DestinationCard = ({ stay: s, distanceKm, added, onAdd }: { stay: Stay; distanceKm: number; added: boolean; onAdd: () => void }) => {
  const canContact = s.status === "verified";
  const phone = canContact && s.host_phone ? digitsOnly(s.host_phone) : "";
  const whatsapp = canContact && s.host_whatsapp ? digitsOnly(s.host_whatsapp) : "";
  const linkCls = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium";
  const linkStyle = { border: "1px solid hsl(var(--foreground) / 0.12)", color: "hsl(var(--foreground))" };
  return (
    <div className="rounded-xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--foreground) / 0.08)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wider" style={{ color: "hsl(var(--primary))" }}>
            {stayLabel(s)}
          </p>
          <p className="text-sm font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name}</p>
          <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{s.village}, {s.state}</p>
        </div>
        <div className="text-right shrink-0 font-mono tabular-nums text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
          {distanceKm < 1 ? "<1" : distanceKm.toFixed(1)} km away
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2" style={{ color: "hsl(var(--muted-foreground))" }}>
          {s.has_bike_parking && <Bike className="h-3.5 w-3.5" aria-label="Bike parking" />}
          {s.has_hot_water && <ShowerHead className="h-3.5 w-3.5" aria-label="Hot water" />}
          {s.has_fireplace && <Flame className="h-3.5 w-3.5" aria-label="Fireplace" />}
          {s.network_reliability === "good" && <Signal className="h-3.5 w-3.5" aria-label="Good signal" />}
          {s.price_min != null && (
            <span className="text-xs font-mono tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
              ₹{s.price_min.toLocaleString("en-IN")}+
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
        {phone || whatsapp ? (
          <>
            {phone && (
              <a href={`tel:+${phone}`} className={linkCls} style={linkStyle}>
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            )}
            {whatsapp && (
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={linkCls} style={linkStyle}>
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            )}
          </>
        ) : (
          <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
            {s.status === "verified" ? "No contact listed" : "Contact after admin verifies"}
          </span>
        )}
          <AddHaltButton added={added} onAdd={onAdd} />
        </div>
      </div>
    </div>
  );
};

const EmptyState = ({ text }: { text: string }) => (
  <div className="text-center py-10 px-4">
    <BedDouble className="h-7 w-7 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
    <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
      {text}
    </p>
  </div>
);

export default NightHaltDrawer;
