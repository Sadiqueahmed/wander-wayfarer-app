/**
 * "Get notified when Ridgeloom is closed" (R1.12). Shown in the bell and on
 * the notifications page, never as a prompt on page load. Website: the
 * browser's permission, then the push subscription. App: the phone's
 * permission (askForPush). iPhone Safari: add to Home Screen first.
 */
import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { enableWebPush, webPushSupported } from "@/hooks/usePushSubscription";
import { appPushPermission, askForPush } from "@/lib/native/push";
import { isNative } from "@/lib/native/platform";
import { isIosDevice, pushPromptState, PUSH_PROMPT_DISMISSED_KEY, type PushPromptState } from "@/lib/pushPrompt";
import { cn } from "@/lib/utils";

const readDismissed = () => {
  try {
    return localStorage.getItem(PUSH_PROMPT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
};

async function currentState(signedIn: boolean): Promise<PushPromptState> {
  const native = isNative();
  const permission = native
    ? await appPushPermission().catch(() => null)
    : typeof Notification !== "undefined"
      ? Notification.permission
      : null;
  return pushPromptState({
    signedIn,
    native,
    permission,
    pushSupported: webPushSupported(),
    isIos: !native && isIosDevice(navigator.userAgent, navigator.maxTouchPoints),
    standalone: window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true,
    dismissed: readDismissed(),
  });
}

const PushPromptCard = ({ className }: { className?: string }) => {
  const { user } = useAuth();
  const [state, setState] = useState<PushPromptState>("hidden");
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let live = true;
    currentState(!!user).then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, [user]);

  if (state === "hidden" && !blocked) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(PUSH_PROMPT_DISMISSED_KEY, "1");
    } catch {
      /* private mode: hide for this visit only */
    }
    setState("hidden");
    setBlocked(false);
  };

  const turnOn = async () => {
    setBusy(true);
    const on = isNative() ? await askForPush().catch(() => false) : await enableWebPush();
    setBusy(false);
    if (on) setState("hidden");
    else setBlocked(true);
  };

  return (
    <div
      role="region"
      aria-label="Notifications on this device"
      className={cn("relative flex gap-3 rounded-xl border border-border bg-muted/50 p-3 pr-9 text-sm", className)}
    >
      <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 space-y-1.5">
        {blocked ? (
          <>
            <p className="font-medium text-foreground">Notifications are blocked</p>
            <p className="text-xs text-muted-foreground">Allow them for Ridgeloom in your browser or phone settings, then come back.</p>
          </>
        ) : state === "ios-home-screen" ? (
          <>
            <p className="font-medium text-foreground">Get notified on your iPhone</p>
            <p className="text-xs text-muted-foreground">
              Tap Share, then "Add to Home Screen", and open Ridgeloom from there. iPhones only send website notifications that way.
            </p>
          </>
        ) : (
          <>
            <p className="font-medium text-foreground">Get notified when Ridgeloom is closed</p>
            <p className="text-xs text-muted-foreground">Replies, ride joins, club events and SOS calls from riders near you.</p>
            <Button size="sm" onClick={turnOn} disabled={busy} className="mt-1 h-8">
              {busy ? "Turning on…" : "Turn on"}
            </Button>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Not now"
        className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};

export default PushPromptCard;
