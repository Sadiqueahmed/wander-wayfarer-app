/**
 * One Ride tab tool on its own screen in the app (R1.58): /road/conditions,
 * /road/fuel-help … The app bar gives it a back arrow and its title
 * (APP_TITLES). On the website the same tools are sections of /road, so
 * these paths send it there.
 */
import { lazy, Suspense } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, CloudOff, FileCheck, ShieldAlert } from "lucide-react";
import Header from "@/components/Header";
import SEO from "@/components/SEO";
import { Skeleton } from "@/components/ui/skeleton";
import HelpNearby from "@/components/road/HelpNearby";
import HelpPoints from "@/components/road/HelpPoints";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import { OLD_STOPS_TOOL, RIDE_TOOLS, isRideTool, type RideToolId } from "@/components/road/rideTools";
import { isNative } from "@/lib/native/platform";

const RoadConditions = lazy(() => import("@/components/road/RoadConditions"));
const FuelCashSignal = lazy(() => import("@/components/road/FuelCashSignal"));

const BEFORE = [
  { to: "/offline", icon: CloudOff, title: "Offline trips", description: "Save your trip for stretches with no signal." },
  { to: "/permits#ilp-gates", icon: FileCheck, title: "Permit check gates", description: "Where Inner Line Permits are checked on the way in." },
];

const Body = ({ tool }: { tool: RideToolId }) => {
  switch (tool) {
    case "help-nearby":
      return <HelpNearby />;
    case "conditions":
      return (
        <>
          <IncidentReporter buttonClassName="mb-6 h-12 w-full" label="Report a problem on the road" />
          <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
            <RoadConditions compact />
          </Suspense>
        </>
      );
    case "fuel-help":
      return (
        <div className="space-y-10">
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
            <FuelCashSignal />
          </Suspense>
          <section aria-labelledby="mechanics-title">
            <h2 id="mechanics-title" className="mb-3 text-lg font-semibold text-foreground">
              Mechanics, hospitals and more
            </h2>
            <HelpPoints />
          </section>
        </div>
      );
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
