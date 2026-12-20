/**
 * Settings → Notifications (N1). What Ridgeloom may push, and quiet hours.
 * Safety has no switch: SOS and your group's ride alerts always come, even in
 * quiet hours. Everything else still lands in the bell when its push is off.
 */
import { ShieldAlert, Flag, Users, Home, Sparkles, Moon, MessageCircle, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationPrefs, type NotificationPrefs } from "@/hooks/useNotificationPrefs";
import { cn } from "@/lib/utils";

type Toggle = "messages" | "rides" | "community" | "listings" | "ride_ideas";

const ROWS: { id: Toggle; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "messages", label: "Messages", hint: "New messages in your chats and groups", icon: MessageCircle },
  { id: "rides", label: "Rides and convoys", hint: "Ride joins, club events, a convoy going live", icon: Flag },
  { id: "community", label: "Community", hint: "Replies, mentions, friend requests, clubs", icon: Users },
  { id: "listings", label: "Your listings", hint: "Enquiries and reviews for stays you host", icon: Home },
  { id: "ride_ideas", label: "Ride ideas", hint: "A festival you saved, a pass that reopened. At most one a day", icon: Sparkles },
];

/** Quiet hours when first switched on: 10 pm to 7 am. */
const QUIET_DEFAULT = { quiet_start: 22 * 60, quiet_end: 7 * 60 };

const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const fromTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

const Row = ({ icon: Icon, label, hint, children, id }: { icon: LucideIcon; label: string; hint: string; children: React.ReactNode; id: string }) => (
  <li className="flex min-h-16 items-center gap-3 px-4 py-3">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted" aria-hidden="true">
      <Icon className="h-5 w-5 text-primary" />
    </span>
    <span className="min-w-0 flex-1">
      <span id={id} className="block text-[0.9375rem] font-semibold text-foreground">
        {label}
      </span>
      <span className="block text-sm text-muted-foreground">{hint}</span>
    </span>
    {children}
  </li>
);

const NotificationSettings = ({ userId }: { userId: string }) => {
  const { prefs, isLoading, isError, save } = useNotificationPrefs(userId);

  const set = (next: NotificationPrefs, done?: string) =>
    save.mutate(next, {
      onSuccess: () => done && toast.success(done),
      onError: () => toast.error("Couldn't save that. Try again."),
    });

  if (isLoading) return <Skeleton className="h-80 rounded-2xl" />;

  const quietOn = prefs.quiet_start != null && prefs.quiet_end != null;

  return (
    <div className="space-y-6" data-testid="notification-settings">
      {isError && <p className="text-sm text-muted-foreground">Your settings couldn't load, so these are the defaults.</p>}

      <section aria-labelledby="push-heading">
        <h2 id="push-heading" className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Send me
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          <Row icon={ShieldAlert} label="Safety" hint="SOS and your group's ride alerts. Always on, even in quiet hours" id="np-safety">
            <span className="shrink-0 text-sm font-semibold text-muted-foreground">Always</span>
          </Row>
          {ROWS.map((r) => (
            <Row key={r.id} icon={r.icon} label={r.label} hint={r.hint} id={`np-${r.id}`}>
              <Switch
                checked={prefs[r.id]}
                onCheckedChange={(v) => set({ ...prefs, [r.id]: v })}
                aria-labelledby={`np-${r.id}`}
                className="shrink-0"
              />
            </Row>
          ))}
        </ul>
        <p className="mt-2 px-1 text-sm text-muted-foreground">Turned off, they still show in your notifications here. Your phone just won't buzz.</p>
      </section>

      <section aria-labelledby="quiet-heading">
        <h2 id="quiet-heading" className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Quiet hours
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          <Row icon={Moon} label="Quiet hours" hint="Notifications arrive without sound. SOS still rings" id="np-quiet">
            <Switch
              checked={quietOn}
              onCheckedChange={(v) =>
                set(
                  v ? { ...prefs, ...QUIET_DEFAULT } : { ...prefs, quiet_start: null, quiet_end: null },
                  v ? "Quiet from 10 pm to 7 am" : "Quiet hours off",
                )
              }
              aria-labelledby="np-quiet"
              className="shrink-0"
            />
          </Row>
          {quietOn && (
            <li className="grid grid-cols-2 gap-3 px-4 py-3">
              {(["quiet_start", "quiet_end"] as const).map((k) => (
                <label key={k} className="block">
                  <span className="mb-1 block text-sm text-muted-foreground">{k === "quiet_start" ? "From" : "To"}</span>
                  <input
                    type="time"
                    value={toTime(prefs[k] ?? 0)}
                    onChange={(e) => {
                      const m = fromTime(e.target.value);
                      if (m != null) set({ ...prefs, [k]: m });
                    }}
                    className={cn(
                      "h-12 w-full rounded-xl border border-border bg-background px-3 text-base tabular-nums text-foreground",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  />
                </label>
              ))}
            </li>
          )}
        </ul>
        <p className="mt-2 px-1 text-sm text-muted-foreground">India time.</p>
      </section>
    </div>
  );
};

export default NotificationSettings;
