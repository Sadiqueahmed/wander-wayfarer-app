/**
 * The Ride tab in the Android app (R1.58). The website's /road is one long page
 * of eight sections, fine to scroll on a laptop, too much for an app tab. Here
 * the tab answers "ride, or get help" at a glance, and everything else is one
 * tap away on its own screen (/road/<tool>, `RideToolScreen`):
 *
 *   1. Start my ride (or Back to your ride)
 *   2. Get help now (the SOS sheet) and Call 112
 *   3. Riders who need help, only while someone does
 *   4. Roads today: the newest two rider reports, Report a problem, See all
 *   5. Three tool rows: Fuel, cash & help · Road conditions · Before you ride
 *      (R1.59: full-width rows, one-thumb targets; Chai & Maggi went to Cafes)
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertOctagon, AlertTriangle, CheckCircle2, ChevronRight, ClipboardCheck, Fuel, HandHelping, Phone, Route, Siren, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import StartRideHero from "@/components/road/StartRideHero";
import { SosSheet, loadSosPanel } from "@/components/road/SosButton";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import { useAuth } from "@/hooks/useAuth";
import { useSosRequests } from "@/hooks/useSosRequests";
import { useLiveRoadReports } from "@/hooks/useRoadConditions";
import { reportType, sortLive, timeAgo, type ReportTone } from "@/lib/roadReports";
import { toolForHash, type RideToolId } from "@/components/road/rideTools";
import { cn } from "@/lib/utils";

const TONE: Record<ReportTone, { icon: LucideIcon; text: string }> = {
  danger: { icon: AlertOctagon, text: "text-danger" },
  warning: { icon: AlertTriangle, text: "text-travel-warning" },
  info: { icon: CheckCircle2, text: "text-safe" },
};

/** Roads today shows this many reports; the rest are on Road conditions. */
export const ROADS_TODAY_MAX = 2;

const TOOLS: { id: RideToolId; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "fuel-help", label: "Fuel, cash & help", hint: "Pumps, ATMs, mechanics", icon: Fuel },
  { id: "conditions", label: "Road conditions", hint: "Reports, notices, highways", icon: Route },
  { id: "before", label: "Before you ride", hint: "Offline trips, permit gates", icon: ClipboardCheck },
];

/** A red card, only while another rider has an SOS on. */
const NeedHelpCard = ({ me }: { me: string }) => {
  const { sosQuery } = useSosRequests();
  const count = (sosQuery.data ?? []).filter((s) => s.is_active && s.user_id !== me).length;
  if (!count) return null;
  return (
    <Link
      to="/road/help-nearby"
      data-testid="ride-need-help"
      className="mt-4 flex items-center gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 active:bg-danger/15"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger/20">
        <HandHelping className="h-5 w-5 text-danger" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-foreground">
          {count === 1 ? "A rider needs help" : `${count} riders need help`}
        </span>
        <span className="block text-sm text-muted-foreground">If you're close, you can respond and chat.</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
};

const RoadsToday = () => {
  const reports = useLiveRoadReports();
  const live = useMemo(() => sortLive(reports.data ?? []), [reports.data]);
  const shown = live.slice(0, ROADS_TODAY_MAX);

  return (
    <section className="ride-card mt-4 rounded-2xl border border-border bg-card p-4" aria-labelledby="roads-today" data-testid="roads-today">
      <div className="flex items-center justify-between gap-3">
        <h2 id="roads-today" className="font-semibold text-foreground">
          Roads today
        </h2>
        <Link to="/road/conditions" className="inline-flex min-h-10 items-center text-sm font-medium text-primary">
          See all
        </Link>
      </div>
      {reports.isLoading ? (
        <Skeleton className="mt-3 h-16 w-full rounded-xl" />
      ) : reports.isError ? (
        <p className="mt-2 text-sm text-muted-foreground">Couldn't load rider reports. Check your connection.</p>
      ) : shown.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">No problems reported by riders right now.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {shown.map((r) => {
            const type = reportType(r.report_type);
            const tone = TONE[type.tone];
            const Icon = tone.icon;
            return (
              <li key={r.id} className="flex items-start gap-3 py-2.5">
                <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", tone.text)} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-foreground [overflow-wrap:anywhere]">
                    {type.label} · {r.route_name}
                  </span>
                  <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">
                    {r.location} · {timeAgo(r.created_at)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {live.length > ROADS_TODAY_MAX && (
        <p className="mt-1 text-sm text-muted-foreground">
          {live.length - ROADS_TODAY_MAX} more on Road conditions
        </p>
      )}
      <IncidentReporter variant="outline" buttonClassName="mt-3 h-12 w-full" label="Report a problem on the road" />
    </section>
  );
};

const RideTabApp = () => {
  const { user } = useAuth();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [sosOpen, setSosOpen] = useState(false);
  const [sosShown, setSosShown] = useState(false);

  const openSos = () => {
    setSosShown(true);
    setSosOpen(true);
  };

  // Old links to the website's sections (pushes, sign-in redirects) open the screen that holds them now.
  useEffect(() => {
    const tool = toolForHash(hash);
    if (!tool) return;
    if (tool === "sos") {
      setSosShown(true);
      setSosOpen(true);
      navigate("/road", { replace: true });
    } else if (tool === "cafes") {
      navigate("/cafes", { replace: true });
    } else {
      navigate(`/road/${tool}`, { replace: true });
    }
  }, [hash, navigate]);

  return (
    <div className="ride-size px-4 pb-8 pt-[4.5rem]" data-testid="ride-tab-app">
      <StartRideHero />

      <div className="mt-4 flex gap-2.5">
        <button
          type="button"
          onClick={openSos}
          onPointerDown={() => void loadSosPanel()}
          aria-haspopup="dialog"
          data-testid="ride-get-help"
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-danger px-4 font-semibold text-danger-foreground active:bg-danger/90"
        >
          <Siren className="h-5 w-5" aria-hidden="true" />
          Get help now
        </button>
        <a
          href="tel:112"
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-danger/40 bg-card px-4 font-semibold text-danger active:bg-muted"
        >
          <Phone className="h-5 w-5" aria-hidden="true" />
          Call 112
        </a>
      </div>
      <p className="mt-2 px-1 text-sm text-muted-foreground">
        Alerts riders near you. From any screen: press and hold Ride.
      </p>

      {user && <NeedHelpCard me={user.id} />}

      <RoadsToday />

      <ul className="ride-card mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card" aria-label="Ride tools">
        {TOOLS.map(({ id, label, hint, icon: Icon }) => (
          <li key={id}>
            <Link
              to={`/road/${id}`}
              data-testid="ride-tool"
              className="flex min-h-16 items-center gap-3.5 px-4 py-3 active:bg-muted"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug text-foreground">{label}</span>
                <span className="block text-sm leading-snug text-muted-foreground">{hint}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      {sosShown && <SosSheet open={sosOpen} onOpenChange={setSosOpen} />}
    </div>
  );
};

export default RideTabApp;
