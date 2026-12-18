/**
 * The SOS panel (P7.1). The same panel opens from the header's SOS button on
 * every page and sits at the top of /road, so SOS takes two taps from
 * anywhere: open the panel, then "Send SOS".
 *
 * - Signed out: the emergency numbers plus a sign-in link (alerts need an account).
 * - Signed in: an optional "what happened" choice and note, then one button
 *   that finds the rider's location and alerts riders nearby.
 * - Live SOS: who is responding, a chat with them, and "I'm safe now".
 * - No data or no location: call 112, or text your location by SMS.
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Copy, Loader2, MapPin, MessageSquareText, Phone, Siren, WifiOff, Wrench, X } from "lucide-react";
import { watchPosition } from "@/lib/native/geo";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import SosChatThread from "@/components/SosChatThread";
import { useAuth } from "@/hooks/useAuth";
import { useOnline } from "@/hooks/useOnline";
import { buzz } from "@/lib/native/haptics";
import { useFollowMySos, useMySos } from "@/hooks/useMySos";
import {
  DEFAULT_SOS_TYPE,
  EMERGENCY_NUMBERS,
  LOCATE_ERROR_TEXT,
  SOS_GOOD_FIX_M,
  SOS_TYPES,
  accuracyText,
  betterFix,
  coordsText,
  fixedByKind,
  locateForSos,
  mapsLink,
  roughLocationNote,
  sosSmsHref,
  sosTypeLabel,
  type LocateError,
  type SosFix,
} from "@/lib/sos";
import { cn } from "@/lib/utils";

/** Tap-to-call tiles for the national numbers. */
export const EmergencyNumbers = ({ compact = false }: { compact?: boolean }) => (
  <ul className={cn("grid gap-2", compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4")}>
    {EMERGENCY_NUMBERS.map(({ label, number }) => (
      <li key={number}>
        <a
          href={`tel:${number}`}
          className="flex h-full min-h-11 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-shadow hover:shadow-[var(--shadow-md)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
            <Phone className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-base font-semibold tabular-nums text-foreground">{number}</span>
            <span className="block text-xs leading-snug text-muted-foreground">{label}</span>
          </span>
        </a>
      </li>
    ))}
  </ul>
);

/** Finds the rider's location, then opens the SMS app with it filled in. */
const TextMyLocation = ({ type, getFix }: { type: string; getFix: () => Promise<SosFix> }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const { lat, lng } = await getFix();
      window.location.href = sosSmsHref(lat, lng, type);
    } catch (e) {
      setError(LOCATE_ERROR_TEXT[(e as LocateError) ?? "unavailable"] ?? LOCATE_ERROR_TEXT.unavailable);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <Button type="button" variant="outline" className="h-11 w-full" onClick={run} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MessageSquareText className="h-4 w-4" aria-hidden="true" />}
        Text my location
      </Button>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
};

/**
 * The phone's location while the SOS panel shows it (P11.8 B5c, 14-sos). One
 * watch for the whole panel: a second watch may not get a fix while one runs,
 * so sending reuses this fix or pauses it (see fixNow in SosPanel).
 */
function useHere(on: boolean) {
  const [fix, setFix] = useState<SosFix | null>(null);
  const [error, setError] = useState<LocateError | null>(null);
  useEffect(() => {
    if (!on) return;
    setError(null);
    return watchPosition(
      (f) => {
        setError(null);
        setFix((best) => betterFix(best, { lat: f.lat, lng: f.lng, accuracy: f.accuracy }));
      },
      (err) => {
        if (err === "denied" || err === "off" || err === "unsupported") setError(err);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  }, [on]);
  return { fix, error };
}

/** Where you are, in numbers to read out to the 112 operator. */
const WhereYouAre = ({ on, fix, error, onStart }: { on: boolean; fix: SosFix | null; error: LocateError | null; onStart: () => void }) => {
  const copy = async () => {
    if (!fix) return;
    try {
      await navigator.clipboard.writeText(coordsText(fix.lat, fix.lng));
      toast.success("Location copied.");
    } catch {
      toast.error("Couldn't copy. Read the numbers out instead.");
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3" data-testid="sos-where">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger" aria-hidden="true">
        <MapPin className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="text-sm font-medium text-foreground">Where you are</p>
        {fix ? (
          <>
            <p className="select-all font-display text-lg font-semibold tabular-nums text-foreground">{coordsText(fix.lat, fix.lng)}</p>
            <p className="text-xs text-muted-foreground">{accuracyText(fix.accuracy) ?? "Accuracy unknown"} · read this out if you call</p>
          </>
        ) : !on ? (
          <button type="button" onClick={onStart} className="min-h-11 text-left text-sm font-semibold text-primary">
            Show my location
          </button>
        ) : error ? (
          <p className="text-sm text-danger">{LOCATE_ERROR_TEXT[error]}</p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Finding you…
          </p>
        )}
      </div>
      {fix && (
        <Button type="button" variant="outline" size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={copy} aria-label="Copy location">
          <Copy className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
};

interface SosPanelProps {
  /** False while the header sheet is closed, so the panel doesn't query in the background. */
  active?: boolean;
  /** SOS was opened on purpose (a button): find the rider's location at once. */
  locate?: boolean;
  /** A fix the screen already has (Ride Mode follows the rider): used first, no second watch needed. */
  knownFix?: SosFix | null;
  className?: string;
}

const SosPanel = ({ active = true, locate = false, knownFix = null, className }: SosPanelProps) => {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const online = useOnline();
  const { query, send, move, resolve } = useMySos(user?.id, active);
  const [type, setType] = useState(DEFAULT_SOS_TYPE);
  const [note, setNote] = useState("");
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  // Where you are: starts at once when SOS was opened on purpose, else on a tap.
  const [hereOn, setHereOn] = useState(locate);
  const [hereHeld, setHereHeld] = useState(false);
  // With a fix from the screen (Ride Mode), its watch is enough: a second one may never get a fix.
  const own = useHere(active && hereOn && !hereHeld && !knownFix);
  const here = { fix: knownFix ? betterFix(own.fix, knownFix) : own.fix, error: knownFix ? null : own.error };
  /** A fix to send: the card's when it's good, else a fresh one with the card's watch paused. */
  const fixNow = async (): Promise<SosFix> => {
    if (here.fix && here.fix.accuracy <= SOS_GOOD_FIX_M) return here.fix;
    setHereHeld(true);
    try {
      return await locateForSos();
    } finally {
      setHereHeld(false);
    }
  };

  const mine = query.data ?? null;
  useFollowMySos(user ? mine : null, move.mutate);
  // After a breakdown or flat tyre: "Who fixed it?", so the next rider finds them.
  const [fixed, setFixed] = useState<{ kind: "mechanic" | "puncture"; lat: number; lng: number } | null>(null);

  const closeSos = (sos: NonNullable<typeof mine>) => {
    const kind = fixedByKind(sos.sos_type);
    resolve.mutate(sos.id, { onSuccess: () => setFixed(kind ? { kind, lat: sos.lat, lng: sos.lng } : null) });
  };

  const sendSos = async () => {
    setLocateError(null);
    setLocating(true);
    try {
      const fix = await fixNow();
      setLocating(false);
      await send.mutateAsync({ ...fix, sos_type: type, message: note });
      buzz("sos");
      setNote("");
      setType(DEFAULT_SOS_TYPE);
    } catch (e) {
      setLocating(false);
      if (typeof e === "string" && e in LOCATE_ERROR_TEXT) setLocateError(LOCATE_ERROR_TEXT[e as LocateError]);
    }
  };

  const busy = locating || send.isPending;

  return (
    <div className={cn("space-y-5", className)}>
      {!online && (
        <p className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-foreground" role="status">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          You're offline, so riders can't be alerted. Call 112 (it works on any network) or text your location.
        </p>
      )}

      {/* Live SOS */}
      {user && mine && (
        <div className="space-y-4 rounded-2xl border border-danger/30 bg-danger/5 p-4">
          <div className="flex items-start gap-3">
            <span className="relative mt-1 flex h-3 w-3 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-danger" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Your SOS is live</p>
              <p className="text-sm text-muted-foreground">
                {sosTypeLabel(mine.sos_type)} · sent {formatDistanceToNow(new Date(mine.created_at), { addSuffix: true })} ·{" "}
                <a href={mapsLink(mine.lat, mine.lng)} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  location sent
                </a>
              </p>
              {roughLocationNote(mine.accuracy_m) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Your location is rough. Keep this open in the open air: it updates as your GPS gets a better fix.
                </p>
              )}
              <p className="mt-2 text-sm text-foreground">
                {mine.responder_id
                  ? `${mine.responder?.full_name || "A rider"} is responding. Talk to them below.`
                  : "Riders nearby with alerts on have been told. Nobody has responded yet. If you're hurt or in danger, call 112 now."}
              </p>
            </div>
          </div>
          {mine.responder_id && <SosChatThread sosId={mine.id} requesterId={mine.user_id} />}
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => closeSos(mine)}
            disabled={resolve.isPending}
          >
            I'm safe now, close my SOS
          </Button>
        </div>
      )}

      {/* The numbers come first: if you're hurt, call 112 before anything else (R1.31d). */}
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Call for help</p>
        <EmergencyNumbers compact />
        <p className="mt-2 text-xs text-muted-foreground">These numbers work on any network, even with no data.</p>
      </div>

      {active && <WhereYouAre on={hereOn} fix={here.fix} error={here.error} onStart={() => setHereOn(true)} />}

      {user && mine ? null : user ? (
        /* Send */
        <div className="space-y-4">
          {fixed && (
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <Wrench className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">Who fixed it?</p>
                <p className="text-sm text-muted-foreground">
                  If a {fixed.kind === "puncture" ? "puncture shop" : "mechanic"} got you going, add them so the next rider
                  finds them.
                </p>
                <Button asChild size="sm" variant="secondary" className="mt-3 h-10">
                  <Link
                    to={`/road/help/add?kind=${fixed.kind}&lat=${fixed.lat.toFixed(5)}&lng=${fixed.lng.toFixed(5)}`}
                    onClick={() => setFixed(null)}
                  >
                    Add them
                  </Link>
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setFixed(null)}
                className="-m-1 rounded-full p-1 text-muted-foreground hover:text-foreground"
                aria-label="No thanks"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-foreground">What happened? (optional)</legend>
            <div className="flex flex-wrap gap-2">
              {SOS_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={type === t.value}
                  onClick={() => setType(t.value)}
                  className={cn(
                    "min-h-9 rounded-full border px-3 text-sm transition-colors",
                    type === t.value
                      ? "border-danger bg-danger text-danger-foreground"
                      : "border-border bg-card text-foreground hover:border-danger/40",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Anything that helps (optional): who's hurt, your bike, landmarks"
            aria-label="Details for responders (optional)"
          />
          <Button
            type="button"
            onClick={sendSos}
            disabled={busy || !online}
            className="h-14 w-full rounded-2xl bg-danger text-lg font-semibold text-danger-foreground hover:bg-danger/90"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Siren className="h-5 w-5" aria-hidden="true" />}
            {locating ? "Finding your location…" : send.isPending ? "Sending…" : "Send SOS"}
          </Button>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sends your exact location to signed-in riders, who can respond and chat with you. It doesn't call
            emergency services. For that, call 112.
          </p>
          {locateError && <p className="text-sm text-danger" role="alert">{locateError}</p>}
        </div>
      ) : !loading ? (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">Alert riders nearby</p>
          <p className="text-sm text-muted-foreground">
            Sign in to send riders nearby your exact location. The numbers above work without an account.
          </p>
          <Button asChild variant="outline" className="mt-3 h-11 w-full">
            <Link to={`/auth?redirect=${encodeURIComponent(pathname)}`}>Sign in to use SOS alerts</Link>
          </Button>
        </div>
      ) : null}

      <div>
        <p className="mb-2 text-sm font-medium text-foreground">No data? Text someone your location</p>
        <TextMyLocation type={type} getFix={fixNow} />
      </div>
    </div>
  );
};

export default SosPanel;
