/**
 * Phone signal near a point (P7.4): per carrier, the newest rider report
 * within 5 km and how many agree, plus "Report signal where you are".
 * A report always uses the rider's GPS, not the town they searched.
 */
import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Loader2, Signal, SignalHigh, SignalLow, SignalZero } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { reportErrorMessage, useNetworkReports, useReportSignal } from "@/hooks/useFuelCashSignal";
import {
  CARRIERS,
  NETWORK_RADIUS_KM,
  SIGNALS,
  agreementText,
  signalLabel,
  summarizeCoverage,
  type Carrier,
  type Signal as SignalValue,
} from "@/lib/network";
import { timeAgo } from "@/lib/roadReports";
import { locateForSos } from "@/lib/sos";
import { cn } from "@/lib/utils";

type Point = { lat: number; lng: number };

const SIGNAL_STYLE: Record<SignalValue, { icon: typeof Signal; className: string }> = {
  data: { icon: SignalHigh, className: "bg-forest/10 text-forest" },
  calls: { icon: SignalLow, className: "bg-travel-warning/10 text-travel-warning" },
  none: { icon: SignalZero, className: "bg-danger/10 text-danger" },
};

const chip = (active: boolean) =>
  cn(
    "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors",
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/40",
  );

const ReportSignal = () => {
  const [carrier, setCarrier] = useState<Carrier | null>(null);
  const [signal, setSignal] = useState<SignalValue | null>(null);
  const [locating, setLocating] = useState(false);
  const send = useReportSignal();

  const submit = async () => {
    if (!carrier || !signal) return;
    setLocating(true);
    try {
      const { lat, lng } = await locateForSos();
      const { queued } = await send.mutateAsync({ carrier, signal, lat, lng });
      toast.success(queued ? "Saved. It will send when you have data again." : "Thanks, riders will see it");
      setCarrier(null);
      setSignal(null);
    } catch (err) {
      toast.error(
        typeof err === "string"
          ? "Couldn't find your location. Allow location for this site and try again."
          : reportErrorMessage(err),
      );
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <p className="text-sm font-medium text-foreground">Report signal where you are now</p>
      <div role="group" aria-label="Your network" className="flex flex-wrap gap-2">
        {CARRIERS.map((c) => (
          <button key={c.value} type="button" aria-pressed={carrier === c.value} onClick={() => setCarrier(c.value)} className={chip(carrier === c.value)}>
            {c.label}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Signal" className="flex flex-wrap gap-2">
        {SIGNALS.map((s) => {
          const Icon = SIGNAL_STYLE[s.value].icon;
          return (
            <button key={s.value} type="button" aria-pressed={signal === s.value} onClick={() => setSignal(s.value)} className={chip(signal === s.value)}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {s.label}
            </button>
          );
        })}
      </div>
      <Button onClick={submit} disabled={!carrier || !signal || locating} className="h-11">
        {locating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Send signal report
      </Button>
      <p className="text-xs text-muted-foreground">
        Uses your location, rounded to about 100 m. No signal right now? It's saved and sent once you're back online.
      </p>
    </div>
  );
};

const SignalReports = ({ origin }: { origin: Point }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const reports = useNetworkReports(origin);
  const rows = useMemo(() => summarizeCoverage(reports.data ?? [], origin), [reports.data, origin]);
  const any = rows.some((r) => r.count > 0);

  return (
    <section aria-label="Phone signal" className="rounded-2xl border border-border bg-card p-4">
      <h3 className="flex items-center gap-2 font-semibold text-foreground">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Signal className="h-4 w-4" aria-hidden="true" />
        </span>
        Phone signal within {NETWORK_RADIUS_KM} km
      </h3>

      {reports.isLoading ? (
        <Skeleton className="mt-3 h-24 w-full rounded-xl" />
      ) : reports.isError ? (
        <p className="mt-3 text-sm text-muted-foreground">Couldn't load signal reports. Check your connection and try again.</p>
      ) : (
        <>
          {!any && (
            <p className="mt-3 text-sm text-muted-foreground">
              No rider has reported signal here yet. Expect patchy coverage in the hills: save your trip offline and
              tell someone your plan.
            </p>
          )}
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {rows.map((r) => {
              const style = r.latest ? SIGNAL_STYLE[r.latest.signal] : null;
              const note = agreementText(r);
              return (
                <li key={r.carrier} className="flex items-start justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
                  <span className="font-medium text-foreground">{r.label}</span>
                  {r.latest && style ? (
                    <span className="text-right">
                      <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", style.className)}>
                        <style.icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {signalLabel(r.latest.signal)}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {timeAgo(r.latest.at)}
                        {note && ` · ${note}`}
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">No reports yet</span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="mt-4">
        {user ? (
          <ReportSignal />
        ) : (
          <p className="border-t border-border pt-4 text-sm text-muted-foreground">
            <Link to={`/auth?redirect=${encodeURIComponent(`${pathname}#fuel-cash`)}`} className="font-medium text-primary underline-offset-2 hover:underline">
              Sign in
            </Link>{" "}
            to report the signal where you are.
          </p>
        )}
      </div>
    </section>
  );
};

export default SignalReports;
