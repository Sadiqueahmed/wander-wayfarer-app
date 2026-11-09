/** The fuel and cash halves of the radar (P7.4): nearest three of each, with riders' latest reports. */
import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertTriangle, Banknote, Fuel, Globe, Navigation } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TrustBadge } from "@/components/design";
import { useAuth } from "@/hooks/useAuth";
import { useHelpPoints } from "@/hooks/useHelpPoints";
import { reportErrorMessage, useOsmSupplies, useReportSupply, useSupplyReports } from "@/hooks/useFuelCashSignal";
import {
  RADAR_MAX_KM,
  STATUS_TEXT,
  latestReports,
  mergeSupplies,
  nearest,
  type RadarHit,
  type SupplyKind,
  type SupplyStatus,
} from "@/lib/fuelCash";
import { timeAgo } from "@/lib/roadReports";
import { mapsLink } from "@/lib/sos";
import { cn } from "@/lib/utils";

type Point = { lat: number; lng: number };

const KINDS: { kind: SupplyKind; title: string; icon: typeof Fuel; none: string }[] = [
  { kind: "fuel", title: "Fuel", icon: Fuel, none: "fuel station" },
  { kind: "atm", title: "Cash (ATMs)", icon: Banknote, none: "ATM" },
];

const kmLabel = (km: number) => (km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);

const SourceBadge = ({ source }: { source: RadarHit["source"] }) =>
  source === "osm" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
      OpenStreetMap, unverified
    </span>
  ) : (
    <TrustBadge status={source} />
  );

interface RowProps {
  hit: RadarHit;
  signedIn: boolean;
  onReport: (hit: RadarHit, status: SupplyStatus) => void;
  busy: boolean;
}

const RadarRow = ({ hit, signedIn, onReport, busy }: RowProps) => {
  const text = STATUS_TEXT[hit.kind];
  return (
    <li className="space-y-2 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-foreground">{hit.name}</p>
          <p className="text-sm text-muted-foreground">
            {[hit.area, hit.open24h ? "Open 24 hours" : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{kmLabel(hit.km)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SourceBadge source={hit.source} />
        {hit.latest && (
          <span
            className={cn(
              "text-xs font-medium",
              hit.latest.status === "available" ? "text-forest" : "text-danger",
            )}
          >
            {text[hit.latest.status].said} · {timeAgo(hit.latest.at)}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" className="h-10">
          <a href={mapsLink(hit.lat, hit.lng)} target="_blank" rel="noreferrer">
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Directions
          </a>
        </Button>
        {signedIn &&
          (["available", "out"] as const).map((status) => (
            <Button
              key={status}
              variant="ghost"
              size="sm"
              className="h-10 border border-border"
              disabled={busy}
              onClick={() => onReport(hit, status)}
            >
              {text[status].button}
            </Button>
          ))}
      </div>
    </li>
  );
};

const FuelCashRadar = ({ origin }: { origin: Point }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const helpPoints = useHelpPoints();
  const osm = useOsmSupplies(origin);
  const reports = useSupplyReports();
  const report = useReportSupply();

  const points = useMemo(() => mergeSupplies(helpPoints.data ?? [], osm.data ?? []), [helpPoints.data, osm.data]);
  const latest = useMemo(() => latestReports(reports.data ?? []), [reports.data]);

  const onReport = (hit: RadarHit, status: SupplyStatus) => {
    report.mutate(
      { kind: hit.kind, status, helpPointId: hit.helpPointId, osmRef: hit.osmRef },
      {
        onSuccess: ({ queued }) =>
          toast.success(queued ? "No connection. Your report will send when you're back online." : "Thanks, riders will see it"),
        onError: (err) => toast.error(reportErrorMessage(err)),
      },
    );
  };

  const loading = helpPoints.isLoading || osm.isLoading;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {KINDS.map(({ kind, title, icon: Icon, none }) => {
          const hits = nearest(points, origin, kind, latest);
          return (
            <section key={kind} aria-label={title} className="rounded-2xl border border-border bg-card p-4">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {title}
              </h3>
              {loading ? (
                <Skeleton className="h-28 w-full rounded-xl" />
              ) : hits.length === 0 ? (
                <p className="flex items-start gap-2 text-sm text-foreground">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-travel-warning" aria-hidden="true" />
                  {osm.isError
                    ? `No rider-added ${none} within ${RADAR_MAX_KM} km, and OpenStreetMap isn't answering right now. Fill up or carry cash before you head out.`
                    : `No ${none} we know of within ${RADAR_MAX_KM} km. Fill up or carry cash before you head out.`}
                </p>
              ) : (
                <ul>
                  {hits.map((hit) => (
                    <RadarRow key={hit.key} hit={hit} signedIn={Boolean(user)} onReport={onReport} busy={report.isPending} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {osm.isError && points.length > 0 && (
        <p className="text-xs text-muted-foreground">OpenStreetMap isn't answering right now, so only places riders added are shown.</p>
      )}
      {!user && (
        <p className="text-sm text-muted-foreground">
          Just filled up or found an empty ATM?{" "}
          <Link to={`/auth?redirect=${encodeURIComponent(`${pathname}#fuel-cash`)}`} className="font-medium text-primary underline-offset-2 hover:underline">
            Sign in
          </Link>{" "}
          to tell other riders.
        </p>
      )}
    </div>
  );
};

export default FuelCashRadar;
