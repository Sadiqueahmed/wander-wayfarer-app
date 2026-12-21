/**
 * RR4, phones that stop ride sharing. Xiaomi, Vivo, Oppo, Realme, Samsung and
 * others close background apps to save battery, so a live ride's sharing can
 * stop with no warning while the group thinks the rider is lost.
 *
 *   KeepSharingCard        before the first shared ride: ask once to be left
 *                          out of battery optimisation, then the phone
 *                          maker's own steps (autostart etc.)
 *   StalledSharing         in the ride: "your group hasn't had your location
 *                          for 6 min" (only with signal)
 *   SharingInterruptedNote next time Ride Mode opens, if the phone killed the
 *                          app mid-ride: when the group last saw the rider
 *
 * The background service also warns by itself with the screen off (a buzzing
 * notification, RideLocationService). App only, except StalledSharing.
 */
import { useEffect, useState } from "react";
import { AlertTriangle, BatteryWarning, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNative } from "@/lib/native/platform";
import {
  askBatteryExemption,
  batteryHelp,
  openBatterySettings,
  takeInterrupted,
  type BatteryHelp,
} from "@/lib/native/rideLocation";
import { batteryGuide, hasOwnSaver, type BatteryGuide } from "@/lib/native/batteryGuide";

/** Set once the rider has answered the card (either way): it's asked once. */
export const KEEP_SHARING_ASKED_KEY = "ridgeloom-keep-sharing-asked";

const asked = () => {
  try {
    return localStorage.getItem(KEEP_SHARING_ASKED_KEY) === "1";
  } catch {
    return true;
  }
};
const markAsked = () => {
  try {
    localStorage.setItem(KEEP_SHARING_ASKED_KEY, "1");
  } catch {
    /* private mode: the card may come back, that's all */
  }
};

function useBatteryHelp(enabled: boolean): [BatteryHelp | null, (h: BatteryHelp) => void] {
  const [help, setHelp] = useState<BatteryHelp | null>(null);
  useEffect(() => {
    if (!enabled || !isNative()) return;
    let live = true;
    void batteryHelp().then((h) => live && setHelp(h));
    return () => {
      live = false;
    };
  }, [enabled]);
  return [help, setHelp];
}

/** The phone maker's steps, with a button to the right settings screen. */
function GuideSteps({ guide }: { guide: BatteryGuide }) {
  return (
    <div className="space-y-2">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-foreground">
        {guide.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
        {guide.lockInRecents && <li>Open your recent apps and lock Ridgeloom there (long-press it, or swipe down on it), so it isn't cleared.</li>}
      </ol>
      <Button type="button" variant="outline" size="sm" className="h-11" onClick={() => void openBatterySettings()}>
        Open settings
      </Button>
    </div>
  );
}

/**
 * Everything the rider can do on this phone: Android's own dialog if it's
 * still on, then the maker's steps. Used by the stall warning and the
 * interrupted note.
 */
function PhoneFix({ help, onHelp }: { help: BatteryHelp; onHelp: (h: BatteryHelp) => void }) {
  const guide = batteryGuide(help.manufacturer, help.brand);
  return (
    <div className="space-y-3">
      {!help.exempt && (
        <Button
          type="button"
          size="sm"
          className="h-11"
          onClick={async () => onHelp({ ...help, exempt: await askBatteryExemption() })}
        >
          Let Ridgeloom run in the background
        </Button>
      )}
      {(hasOwnSaver(guide) || help.exempt) && (
        <>
          <p className="text-sm text-muted-foreground">On {guide.label}:</p>
          <GuideSteps guide={guide} />
        </>
      )}
    </div>
  );
}

/**
 * Before the first shared ride (`active`: screen-off sharing is on). Shown
 * once: when Android still optimises the app, or the phone has its own saver
 * on top. Nothing on a stock phone that already lets it run.
 */
export function KeepSharingCard({ active }: { active: boolean }) {
  const [hidden, setHidden] = useState(asked);
  const [help, setHelp] = useBatteryHelp(active && !hidden);
  const [step, setStep] = useState<"ask" | "guide">("ask");

  if (hidden || !active || !help) return null;
  const guide = batteryGuide(help.manufacturer, help.brand);
  if (help.exempt && !hasOwnSaver(guide)) return null;

  const close = () => {
    markAsked();
    setHidden(true);
  };
  const showGuide = help.exempt || step === "guide";

  return (
    <section className="space-y-3 rounded-2xl border border-travel-warning/40 bg-travel-warning/5 p-4" data-testid="keep-sharing-card">
      <h2 className="flex items-center gap-2 font-display text-xl text-foreground">
        <BatteryWarning className="h-5 w-5 text-travel-warning" aria-hidden="true" />
        Keep sharing when your screen is off
      </h2>
      {!showGuide ? (
        <>
          <p className="text-sm text-foreground">
            Your phone may close Ridgeloom in the background to save battery. Then your group stops seeing you, with no warning.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-12"
              onClick={async () => {
                const exempt = await askBatteryExemption();
                setHelp({ ...help, exempt });
                if (hasOwnSaver(guide)) setStep("guide");
                else close();
              }}
            >
              Keep sharing on
            </Button>
            <Button type="button" variant="ghost" className="h-12" onClick={close}>
              Not now
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-foreground">One more step: {guide.label} have their own battery saver on top of Android's.</p>
          <GuideSteps guide={guide} />
          <Button type="button" variant="ghost" className="h-11" onClick={close}>
            Done
          </Button>
        </>
      )}
    </section>
  );
}

/**
 * In the ride: nothing has reached the group for a while, with signal.
 * `tracking` false = the phone has no GPS fix (nothing to send), which needs
 * different advice from a phone that's blocking the app.
 */
export function StalledSharing({ minutes, tracking }: { minutes: number; tracking: boolean }) {
  const native = isNative();
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useBatteryHelp(native && tracking && open);
  return (
    <div role="alert" className="space-y-2 rounded-2xl border border-danger/30 bg-danger/5 p-3" data-testid="sharing-stalled">
      <p className="flex items-start gap-2 text-base font-medium text-foreground">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <span>
          Your group hasn't had your location for {minutes} min.{" "}
          {!tracking
            ? "Your phone has no GPS fix: open sky helps."
            : native
              ? "Your phone may be stopping Ridgeloom."
              : "Keep Ride Mode open on screen."}
        </span>
      </p>
      {native && tracking && (
        <>
          <Button type="button" variant="outline" size="sm" className="h-11" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            How to fix this
            <ChevronDown className={`ml-1 h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </Button>
          {open && help && <PhoneFix help={help} onHelp={setHelp} />}
        </>
      )}
    </div>
  );
}

const timeText = (at: number) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
/** An interruption older than this isn't news any more. */
const INTERRUPTED_FRESH_MS = 24 * 60 * 60_000;

/** Ride Mode opened after the phone killed the app mid-ride: say so, once. */
export function SharingInterruptedNote() {
  const [at, setAt] = useState<number | null>(null);
  const [help, setHelp] = useBatteryHelp(at !== null);
  useEffect(() => {
    if (!isNative()) return;
    let live = true;
    void takeInterrupted().then((r) => {
      if (live && r && (r.at === 0 || Date.now() - r.at < INTERRUPTED_FRESH_MS)) setAt(r.at);
    });
    return () => {
      live = false;
    };
  }, []);
  if (at === null) return null;
  return (
    <section className="space-y-3 rounded-2xl border border-danger/30 bg-danger/5 p-4" data-testid="sharing-interrupted">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-display text-xl text-foreground">Your phone stopped your ride sharing</h2>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Close" onClick={() => setAt(null)}>
          <X className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
      <p className="text-sm text-foreground">
        It closed Ridgeloom while you rode{at ? `, so your group last got your location at ${timeText(at)}` : ""}. Change this so it doesn't happen on the next ride:
      </p>
      {help && <PhoneFix help={help} onHelp={setHelp} />}
    </section>
  );
}
