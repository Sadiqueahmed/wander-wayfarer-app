/**
 * /watch/:token (P7.6b, "Tell home"): what family see. No sign-in; the link is
 * the key, and the rider can stop it at any time.
 *
 * Shows only this rider: whether they're on a live ride, their last position
 * and its age on the ride's route, and their check-ins. Refreshes every 30 s.
 * Silence is explained before it alarms: no signal for hours is normal in the
 * hills (see watchStatus in lib/tellHome.ts).
 */
import { useRoadLine } from "@/hooks/useRoadLine";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { BatteryLow, BatteryMedium, CheckCircle2, Clock, MapPin, Navigation, Phone, RefreshCw } from "lucide-react";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLiveWatch } from "@/hooks/useTellHome";
import { riderStates } from "@/lib/liveRide";
import { mapsLink } from "@/lib/sos";
import { WATCH_TOKEN_RE, expectedLine, watchBatteryLine, watchStatus } from "@/lib/tellHome";
import { cn } from "@/lib/utils";

const GroupMap = lazy(() => import("@/components/road/GroupMap"));

const TONE: Record<string, string> = {
  arrived: "border-forest/40 bg-forest/10",
  fresh: "border-forest/30 bg-forest/5",
  waiting: "border-border bg-card",
  not_riding: "border-border bg-card",
  quiet: "border-border bg-card",
  long_quiet: "border-travel-warning/40 bg-travel-warning/5",
  worry: "border-danger/30 bg-danger/5",
};

const WatchRide = () => {
  const { token = "" } = useParams();
  const valid = WATCH_TOKEN_RE.test(token);
  const watch = useLiveWatch(valid ? token : "invalid");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const w = valid ? watch.data ?? null : null;
  const status = w ? watchStatus(w, now) : null;
  const expected = w ? expectedLine(w, now) : null;
  const battery = w ? watchBatteryLine(w, now) : null;
  const riders = useMemo(
    () =>
      w?.riding && w.position && w.ride
        ? riderStates({
            members: [{ userId: "rider", name: w.name }],
            positions: [{ user_id: "rider", lat: w.position.lat, lng: w.position.lng, accuracy_m: null, recorded_at: w.position.recorded_at, moved_at: w.position.moved_at }],
            route: w.ride.route,
            me: undefined,
            ownerId: "",
            sweepId: null,
            now,
          })
        : [],
    [w, now],
  );
  // Keyed on content: the page refetches every 30 s, and a new array would rebuild the map.
  const routeKey = JSON.stringify(w?.ride?.route ?? []);
  const route = useMemo(() => JSON.parse(routeKey) as Array<{ lat: number; lng: number }>, [routeKey]);
  const noRegroup = useMemo(() => [], []);
  // The road itself, for drawing (R1.48).
  const drawRoute = useRoadLine(route);

  return (
    <div className="min-h-screen bg-background">
      <SEO title={w ? `Where ${w.name} is — Ridgeloom` : "Tell home — Ridgeloom"} description="A private link to follow a rider's trip." noindex />
      <header className="border-b border-border px-4 py-3">
        <p className="mx-auto max-w-xl font-display text-lg font-semibold text-foreground">Ridgeloom</p>
      </header>

      <div className="mx-auto max-w-xl space-y-4 px-4 py-5" data-watch>
        {!valid ? (
          <p className="text-base text-foreground">This link isn't complete. Ask the rider to send it again.</p>
        ) : watch.isLoading ? (
          <Skeleton className="h-40 w-full rounded-2xl" />
        ) : watch.isError && !w ? (
          <p className="text-base text-foreground">Couldn't load this right now. Check your connection; the page tries again by itself.</p>
        ) : !w ? (
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-foreground">This link has been stopped</h1>
            <p className="text-base text-muted-foreground">The rider stopped sharing with this link, or it was never right. Ask them for a new one.</p>
          </div>
        ) : (
          <>
            <div className={cn("space-y-1.5 rounded-2xl border p-4", TONE[status!.level])} role="status" aria-live="polite">
              <h1 className="flex items-start gap-2 text-xl font-semibold leading-snug text-foreground">
                {status!.level === "arrived" && <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-forest" aria-hidden="true" />}
                <span className="min-w-0 break-words">{status!.headline}</span>
              </h1>
              {w.riding && w.ride && <p className="text-sm text-muted-foreground">On "{w.ride.title}"</p>}
              {status!.detail && <p className="text-base text-foreground">{status!.detail}</p>}
              {expected && (
                <p className={cn("flex items-start gap-2 text-base", expected.late ? "text-foreground" : "text-muted-foreground")} data-testid="watch-expected">
                  <Clock className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{expected.text}</span>
                </p>
              )}
              {battery && (
                <p className="flex items-start gap-2 text-base text-muted-foreground" data-testid="watch-battery">
                  {battery.low ? (
                    <BatteryLow className="mt-1 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                  ) : (
                    <BatteryMedium className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="min-w-0 break-words">{battery.text}</span>
                </p>
              )}
              {status!.level === "worry" && (
                <Button asChild className="mt-2 h-12 w-full bg-danger text-base text-danger-foreground hover:bg-danger/90">
                  <a href="tel:112">
                    <Phone className="h-5 w-5" aria-hidden="true" />
                    Call 112
                  </a>
                </Button>
              )}
            </div>

            {w.riding && w.position && (
              <>
                <div className="relative h-72 overflow-hidden rounded-2xl border border-border bg-muted">
                  <Suspense fallback={<Skeleton className="absolute inset-0" />}>
                    <GroupMap route={drawRoute} regroup={noRegroup} riders={riders} />
                  </Suspense>
                </div>
                <Button asChild variant="outline" className="h-12 w-full text-base">
                  <a href={mapsLink(w.position.lat, w.position.lng)} target="_blank" rel="noreferrer">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                    Open this spot in Google Maps
                  </a>
                </Button>
              </>
            )}

            {w.riding && (w.checkins ?? []).length > 0 && (
              <section aria-label="Check-ins" className="space-y-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Check-ins</h2>
                <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                  {w.checkins!.map((c, i) => (
                    <li key={`${c.at}-${i}`} className="flex items-start justify-between gap-3 px-4 py-3">
                      <span className="text-base text-foreground">{c.text}</span>
                      <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(c.at), { addSuffix: true })}
                        {c.lat !== null && c.lng !== null && (
                          <a href={mapsLink(c.lat, c.lng)} target="_blank" rel="noreferrer" aria-label="Where this check-in was sent">
                            <Navigation className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <RefreshCw className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              This page updates by itself. {w.name} shares their location only while riding with the app open, and can stop
              this link at any time. In an emergency, call 112 (108 for an ambulance).
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default WatchRide;
