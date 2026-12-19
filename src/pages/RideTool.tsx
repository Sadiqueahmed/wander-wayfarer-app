/**
 * One Ride tab tool on its own screen in the app (R1.58): /road/conditions,
 * /road/fuel-help … The app bar gives it a back arrow and its title
 * (APP_TITLES). On the website the same tools are sections of /road, so
 * these paths send it there.
 *
 * R1.59b: a screen's main action sits in the thumb bar at the bottom
 * (`RideActionBar`), and a long screen is split by a switch (`RideSegments`):
 * Road conditions (Rider reports · Official · Highways, Report in the bar) and
 * Fuel, cash & help (one place for both lists, picked from the bar).
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, CloudOff, FileCheck, LocateFixed, MapPin, Plus, ShieldAlert } from "lucide-react";
import Header from "@/components/Header";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import HelpNearby from "@/components/road/HelpNearby";
import { ADD_HELP_POINT, HelpPointsList } from "@/components/road/HelpPoints";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";
import { RIDE_BAR_SPACE, RideActionBar, RideSegments } from "@/components/road/RideActionBar";
import type { Origin } from "@/components/road/FuelCashSignal";
import type { RoadConditionsPart } from "@/components/road/RoadConditions";
import { useQuietLocation } from "@/hooks/useQuietLocation";
import { OLD_STOPS_TOOL, RIDE_TOOLS, isRideTool, type RideToolId } from "@/components/road/rideTools";
import { isNative } from "@/lib/native/platform";

const RoadConditions = lazy(() => import("@/components/road/RoadConditions"));
const FuelCashResults = lazy(() => import("@/components/road/FuelCashSignal").then((m) => ({ default: m.FuelCashResults })));

const CONDITION_PARTS = [
  { id: "riders", label: "Rider reports" },
  { id: "official", label: "Official" },
  { id: "highways", label: "Highways" },
] as const satisfies readonly { id: RoadConditionsPart; label: string }[];

const ConditionsScreen = () => {
  const [part, setPart] = useState<RoadConditionsPart>("riders");
  return (
    <div className={RIDE_BAR_SPACE}>
      <RideSegments<RoadConditionsPart> label="Road conditions" segments={CONDITION_PARTS} value={part} onChange={setPart} />
      <div role="tabpanel" className="mt-5">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
          <RoadConditions compact only={part} />
        </Suspense>
      </div>
      <RideActionBar>
        <div className="min-w-0 flex-1">
          <IncidentReporter buttonClassName="h-12 w-full" label="Report a problem on the road" />
        </div>
      </RideActionBar>
    </div>
  );
};

type FuelPart = "fuel" | "help";
const FUEL_PARTS = [
  { id: "fuel", label: "Fuel & cash" },
  { id: "help", label: "Mechanics & more" },
] as const satisfies readonly { id: FuelPart; label: string }[];

const FuelHelpScreen = () => {
  const [here, locate, locateFailed] = useQuietLocation();
  const [place, setPlace] = useState<Origin | null>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [part, setPart] = useState<FuelPart>("fuel");
  const pickerRef = useRef<HTMLDivElement>(null);

  const origin: Origin | null = place ?? (here ? { ...here, label: "you" } : null);
  const showPicker = !origin || picking;

  // "Change" in the bar opens the town search at the top, where the keyboard doesn't cover it.
  useEffect(() => {
    if (!picking) return;
    window.scrollTo({ top: 0 });
    pickerRef.current?.querySelector("input")?.focus();
  }, [picking]);

  return (
    <div className={RIDE_BAR_SPACE}>
      {showPicker && (
        <div ref={pickerRef} className="mb-5 space-y-2 rounded-2xl border border-border bg-card p-4" data-testid="ride-place-picker">
          <label htmlFor="ride-place" className="block text-sm font-medium text-foreground">
            Check a town on your route
          </label>
          <PlacesAutocomplete
            inputId="ride-place"
            value={query}
            onChange={setQuery}
            placeholder="Search a town, e.g. Tawang"
            onPlaceSelect={(p) => {
              setPlace({ lat: p.lat, lng: p.lng, label: p.address.split(",")[0] || p.address });
              setPicking(false);
              setQuery("");
            }}
          />
          {locateFailed && (
            <p className="text-sm text-muted-foreground">Couldn't find your location. Allow location for Ridgeloom, or search a town.</p>
          )}
          {origin && (
            <Button variant="ghost" className="h-11 w-full" onClick={() => setPicking(false)}>
              Cancel
            </Button>
          )}
        </div>
      )}

      <RideSegments<FuelPart> label="Fuel, cash & help" segments={FUEL_PARTS} value={part} onChange={setPart} />
      <div role="tabpanel" className="mt-5">
        {part === "fuel" ? (
          origin ? (
            <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
              <FuelCashResults origin={origin} />
            </Suspense>
          ) : (
            <p className="text-sm text-muted-foreground">
              Use your location or pick a town to see the nearest pumps and ATMs, riders' latest reports, and phone signal there.
            </p>
          )
        ) : (
          <HelpPointsList
            here={origin ? { lat: origin.lat, lng: origin.lng } : null}
            locate={locate}
            locateFailed={locateFailed}
            hideLocate
            hideAdd
          />
        )}
      </div>

      <RideActionBar>
        {origin ? (
          <>
            <Button
              variant="outline"
              className="h-12 min-w-0 flex-1 justify-start gap-2 rounded-2xl px-4"
              onClick={() => setPicking(true)}
              data-testid="ride-place-chip"
            >
              <MapPin className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">Near {origin.label}</span>
              <span className="ml-auto shrink-0 text-sm font-normal text-muted-foreground">Change</span>
            </Button>
            {place && here && (
              <Button variant="outline" size="icon" className="h-12 w-12 shrink-0 rounded-2xl" onClick={() => setPlace(null)} aria-label="Back to my location">
                <LocateFixed className="h-5 w-5" aria-hidden="true" />
              </Button>
            )}
          </>
        ) : (
          <Button className="h-12 min-w-0 flex-1 rounded-2xl" onClick={locate}>
            <LocateFixed className="h-5 w-5" aria-hidden="true" />
            Use my location
          </Button>
        )}
        {part === "help" && (
          <Button asChild variant="secondary" className="h-12 shrink-0 rounded-2xl px-4">
            <Link to={ADD_HELP_POINT}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              Add
            </Link>
          </Button>
        )}
      </RideActionBar>
    </div>
  );
};

const BEFORE = [
  { to: "/offline", icon: CloudOff, title: "Offline trips", description: "Save your trip for stretches with no signal." },
  { to: "/permits#ilp-gates", icon: FileCheck, title: "Permit check gates", description: "Where Inner Line Permits are checked on the way in." },
];

const Body = ({ tool }: { tool: RideToolId }) => {
  switch (tool) {
    case "help-nearby":
      return <HelpNearby />;
    case "conditions":
      return <ConditionsScreen />;
    case "fuel-help":
      return <FuelHelpScreen />;
    case "before":
      return (
        <>
          <ul className="space-y-2.5">
            {BEFORE.map(({ to, icon: Icon, title, description }) => (
              <li key={to}>
                <Link to={to} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 active:bg-muted">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-foreground">{title}</span>
                    <span className="block text-sm text-muted-foreground">{description}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            In any emergency, call 112 first. It works on any network, even without a SIM.
          </p>
        </>
      );
  }
};

const RideTool = () => {
  const { tool } = useParams();
  if (tool === OLD_STOPS_TOOL) return <Navigate to={isNative() ? "/cafes" : "/road#pit-stops"} replace />;
  if (!isRideTool(tool)) return <Navigate to="/road" replace />;
  if (!isNative()) return <Navigate to={`/road#${RIDE_TOOLS[tool].anchor}`} replace />;

  return (
    <div className="min-h-screen bg-background">
      <SEO title={`${RIDE_TOOLS[tool].title} — Ridgeloom`} description="Ride tools for Northeast India." />
      <Header />
      <main className="ride-size px-4 pb-8 pt-[4.5rem]" data-testid={`ride-tool-${tool}`}>
        <Body tool={tool} />
      </main>
    </div>
  );
};

export default RideTool;
