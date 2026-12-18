/**
 * /admin → Reports (P6.5): what people reported, one card per thing.
 * Remove it, dismiss, or suspend the person behind it. Every open report on
 * the same thing closes together; reporters are told when something comes down.
 * The database checks admin rights (resolve_report / suspend_user).
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Ban, ChevronDown, ExternalLink, Flag, Loader2, ShieldCheck, Trash2, UserX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  AUTO_HIDE_AFTER,
  PRIVATE_TARGETS,
  REASON_LABELS,
  SUSPEND_OPTIONS,
  TARGET_LABELS,
  groupReports,
  resolutionLabel,
  suspendedUntilLabel,
  type ReportGroup,
  type ReportReason,
  type SuspendDays,
} from "@/lib/moderation";
import { cn } from "@/lib/utils";
import ChatPhoto from "@/components/messages/ChatPhoto";

type ReportRow = Tables<"content_reports">;
type View = "open" | "handled";

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";
const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true });

export const moderationAdminKeys = {
  reports: (view: View) => ["admin", "moderation", view] as const,
  openCount: ["admin", "moderation", "open-count"] as const,
  suspended: ["admin", "moderation", "suspended"] as const,
};

/** Number of distinct things with open reports, for the tab badge. */
export function useOpenReportCount() {
  return useQuery({
    queryKey: moderationAdminKeys.openCount,
    queryFn: async () => {
      const { data, error } = await supabase.from("content_reports").select("target_type, target_id").eq("status", "open").limit(1000);
      if (error) throw error;
      return new Set((data ?? []).map((r) => `${r.target_type}:${r.target_id}`)).size;
    },
  });
}

function useReports(view: View) {
  return useQuery({
    queryKey: moderationAdminKeys.reports(view),
    queryFn: async () => {
      let q = supabase.from("content_reports").select("*");
      q = view === "open" ? q.eq("status", "open").order("created_at", { ascending: false }).limit(500) : q.neq("status", "open").order("resolved_at", { ascending: false }).limit(150);
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []) as ReportRow[];
      const ids = [...new Set(rows.flatMap((r) => [r.reporter_id, r.target_user_id]).filter((x): x is string => !!x))];
      const { data: people } = ids.length
        ? await supabase.from("profiles").select("user_id, full_name").in("user_id", ids)
        : { data: [] as { user_id: string; full_name: string | null }[] };
      const names = new Map((people ?? []).map((p) => [p.user_id, p.full_name?.trim() || "Traveller"]));
      // Hidden after several reports, waiting for a decision.
      const { data: holds } = view === "open"
        ? await supabase.from("moderation_holds").select("target_type, target_id")
        : { data: [] as { target_type: string; target_id: string }[] };
      const held = new Set((holds ?? []).map((h) => `${h.target_type}:${h.target_id}`));
      return { groups: groupReports(rows), names, held };
    },
  });
}

function useSuspended() {
  return useQuery({
    queryKey: moderationAdminKeys.suspended,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_suspended_users");
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useModerationAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await fn();
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "moderation"] });
      // Removed content disappears from public lists too.
      for (const key of ["community-posts", "post-comments", "club", "clubs", "listing-reviews", "explore", "place", "stories", "trip-invite-messages", "sos-chat"]) {
        qc.invalidateQueries({ queryKey: [key] });
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Action failed"),
  });
}

/* ─── pieces ─── */

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl py-12 text-center text-sm" style={{ color: MUTED, border: "1px dashed hsl(var(--foreground) / 0.15)" }}>
      {children}
    </p>
  );
}

function ReasonChips({ reasons }: { reasons: ReportGroup["reasons"] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {reasons.map(({ reason, count }) => (
        <span
          key={reason}
          className="rounded-full px-2.5 py-0.5 text-xs font-medium"
          style={{ background: "hsl(var(--danger) / 0.1)", color: "hsl(var(--danger))" }}
        >
          {REASON_LABELS[reason as ReportReason]?.label ?? reason}
          {count > 1 && <span className="font-mono tabular-nums"> ×{count}</span>}
        </span>
      ))}
    </div>
  );
}

function ConfirmAction({
  open,
  onOpenChange,
  title,
  body,
  action,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  body: string;
  action: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type Pending =
  | { kind: "remove" }
  | { kind: "suspend"; days: Exclude<SuspendDays, 0>; label: string }
  | null;

function GroupCard({
  g,
  names,
  handled,
  held = false,
}: {
  g: ReportGroup<ReportRow>;
  names: Map<string, string>;
  handled: boolean;
  held?: boolean;
}) {
  const act = useModerationAction();
  const [note, setNote] = useState("");
  const [showReports, setShowReports] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const what = TARGET_LABELS[g.targetType];
  const owner = g.ownerId ? names.get(g.ownerId) ?? "Traveller" : null;
  const first = g.reports[0];
  const isPerson = g.targetType === "user";

  const resolve = (action: "remove" | "dismiss") =>
    act.mutate(() => supabase.rpc("resolve_report", { p_report: first.id, p_action: action, p_note: note || undefined }), {
      onSuccess: () => toast.success(action === "remove" ? `The ${what} is removed and reporters were told.` : "Dismissed."),
    });

  const suspend = (days: Exclude<SuspendDays, 0>, label: string) =>
    act.mutate(
      () => supabase.rpc("suspend_user", { p_user: g.ownerId!, p_days: days, p_report: isPerson ? first.id : undefined }),
      { onSuccess: () => toast.success(`${owner}: ${label.toLowerCase()}. They're signed out.`) },
    );

  return (
    <article
      className={cn("space-y-3 rounded-2xl bg-card p-4 sm:p-5", handled && "opacity-75")}
      style={{ border: "1px solid hsl(var(--foreground) / 0.08)" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <h3 className="text-base font-semibold capitalize" style={{ color: INK }}>
            {what}
            {owner && (
              <span className="font-normal normal-case" style={{ color: MUTED }}>
                {" "}
                by{" "}
                <Link to={`/user/${g.ownerId}`} className="underline" style={{ color: INK }}>
                  {owner}
                </Link>
              </span>
            )}
          </h3>
          <ReasonChips reasons={g.reasons} />
        </div>
        <p className="text-xs" style={{ color: MUTED }}>
          <span className="font-mono tabular-nums">{g.reports.length}</span> report{g.reports.length === 1 ? "" : "s"} · latest{" "}
          {ago(g.lastAt)}
          {handled && first.resolved_at && (
            <>
              {" "}
              · <strong>{resolutionLabel(first.action)}</strong> {ago(first.resolved_at)}
            </>
          )}
        </p>
      </div>

      {held && !handled && (
        <p
          className="rounded-xl px-3 py-2 text-xs font-medium"
          style={{ background: "hsl(var(--travel-warning) / 0.12)", color: INK }}
        >
          Hidden for everyone (except its author) after {AUTO_HIDE_AFTER}+ reports. Remove it, or Dismiss to show it again.
        </p>
      )}
      {g.media?.startsWith("chat-photos/") ? (
        // A reported chat photo (private bucket): admins get a signed link once it's reported.
        <div className="w-fit">
          <ChatPhoto path={g.media.slice("chat-photos/".length)} from={`the reported ${what}`} />
        </div>
      ) : g.media && (
        /\.(mp4|mov|webm)(\?|$)/i.test(g.media) ? (
          <video src={g.media} controls muted playsInline className="max-h-72 rounded-xl bg-black" />
        ) : (
          <a href={g.media} target="_blank" rel="noreferrer noopener" className="block w-fit">
            <img src={g.media} alt={`The reported ${what}`} className="max-h-72 rounded-xl object-contain" loading="lazy" />
          </a>
        )
      )}
      {g.excerpt && (
        <blockquote
          className="whitespace-pre-line break-words rounded-xl px-4 py-3 text-sm leading-relaxed"
          style={{ background: "hsl(var(--foreground) / 0.04)", color: "hsl(var(--foreground) / 0.85)" }}
        >
          {g.excerpt}
        </blockquote>
      )}
      {handled && first.resolution_note && (
        <p className="text-xs" style={{ color: MUTED }}>
          Note: {first.resolution_note}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: MUTED }}>
        {g.link && (
          <Link to={g.link} target="_blank" className="inline-flex items-center gap-1 underline">
            <ExternalLink className="h-3 w-3" /> Open where it is
          </Link>
        )}
        {PRIVATE_TARGETS.includes(g.targetType) && (
          <span>
            {g.targetType === "sos_message" ? "SOS chat" : g.targetType === "trip_message" ? "Trip chat" : "Private message"}: only the copy
            above is shown.
          </span>
        )}
        {g.targetType === "moment" && !g.media && <span>24-hour moment: no photo was saved.</span>}
        <button type="button" className="inline-flex items-center gap-1 underline" onClick={() => setShowReports((v) => !v)} aria-expanded={showReports}>
          <ChevronDown className={cn("h-3 w-3 transition-transform", showReports && "rotate-180")} /> Who reported and why
        </button>
      </div>

      {showReports && (
        <ul className="space-y-2 border-l-2 pl-3 text-sm" style={{ borderColor: "hsl(var(--foreground) / 0.1)" }}>
          {g.reports.map((r) => (
            <li key={r.id}>
              <span style={{ color: INK }}>{names.get(r.reporter_id) ?? "Traveller"}</span>
              <span style={{ color: MUTED }}>
                {" "}
                · {REASON_LABELS[r.reason as ReportReason]?.label ?? r.reason} · {ago(r.created_at)}
              </span>
              {r.details && <p className="mt-0.5 whitespace-pre-line break-words" style={{ color: "hsl(var(--foreground) / 0.8)" }}>{r.details}</p>}
            </li>
          ))}
        </ul>
      )}

      {!handled && (
        <div className="space-y-2 border-t pt-3" style={{ borderColor: "hsl(var(--foreground) / 0.08)" }}>
          <Input
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note for the record (optional)"
            className="h-9 text-sm"
            aria-label="Note for the record"
          />
          <div className="flex flex-wrap gap-2">
            {!isPerson && (
              <Button size="sm" variant="destructive" disabled={act.isPending} onClick={() => setPending({ kind: "remove" })}>
                <Trash2 className="h-4 w-4" /> Remove {what}
              </Button>
            )}
            {g.ownerId && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant={isPerson ? "destructive" : "outline"} disabled={act.isPending}>
                    <UserX className="h-4 w-4" /> Suspend {isPerson ? "account" : "author"} <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {SUSPEND_OPTIONS.map((o) => (
                    <DropdownMenuItem key={o.days} onSelect={() => setPending({ kind: "suspend", days: o.days, label: o.label })}>
                      {o.days === 36500 ? <Ban className="mr-2 h-4 w-4" /> : <UserX className="mr-2 h-4 w-4" />} {o.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => resolve("dismiss")}>
              <X className="h-4 w-4" /> Dismiss
            </Button>
            {act.isPending && <Loader2 className="h-4 w-4 animate-spin self-center" style={{ color: MUTED }} />}
          </div>
        </div>
      )}

      <ConfirmAction
        open={pending?.kind === "remove"}
        onOpenChange={(o) => !o && setPending(null)}
        title={`Remove this ${what}?`}
        body={
          g.targetType === "club"
            ? "The club, its events, RSVPs and memberships are deleted for everyone. Its posts stay in the main feed. This can't be undone."
            : g.targetType === "post"
              ? "The post, its comments and photos are deleted for everyone. This can't be undone."
              : `It's deleted for everyone and can't be undone. Everyone who reported it is told.`
        }
        action="Remove"
        onConfirm={() => resolve("remove")}
      />
      <ConfirmAction
        open={pending?.kind === "suspend"}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending?.kind === "suspend" ? `${pending.label}: ${owner}?` : ""}
        body={
          (pending?.kind === "suspend" && pending.days === 36500
            ? "They can't sign in again unless you lift it below. "
            : "They can't sign in until it ends. ") +
          "They're signed out everywhere within the hour. What they posted stays up unless you remove it." +
          (isPerson ? " Open reports on this person close as handled." : "")
        }
        action={pending?.kind === "suspend" ? pending.label : "Suspend"}
        onConfirm={() => pending?.kind === "suspend" && suspend(pending.days, pending.label)}
      />
    </article>
  );
}

function SuspendedList() {
  const { data = [], isLoading, error } = useSuspended();
  const act = useModerationAction();
  if (isLoading || error || data.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold" style={{ color: INK }}>
        Suspended accounts
      </h2>
      <ul className="divide-y rounded-2xl bg-card" style={{ border: "1px solid hsl(var(--foreground) / 0.08)" }}>
        {data.map((u) => (
          <li key={u.user_id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <Link to={`/user/${u.user_id}`} className="min-w-0 flex-1 truncate underline" style={{ color: INK }}>
              {u.full_name?.trim() || "Traveller"}
            </Link>
            <span className="text-xs" style={{ color: MUTED }}>
              {suspendedUntilLabel(u.banned_until)}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={act.isPending}
              onClick={() =>
                act.mutate(() => supabase.rpc("suspend_user", { p_user: u.user_id, p_days: 0 }), {
                  onSuccess: () => toast.success("Suspension lifted."),
                })
              }
            >
              <ShieldCheck className="h-4 w-4" /> Lift
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ModerationQueue = () => {
  const [view, setView] = useState<View>("open");
  const { data, isLoading, error } = useReports(view);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg p-0.5" style={{ background: "hsl(var(--foreground) / 0.05)" }} role="group" aria-label="Which reports">
          {(["open", "handled"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className="rounded-md px-3 py-1.5 text-sm font-medium capitalize"
              style={{ background: view === v ? "hsl(var(--card))" : "transparent", color: view === v ? INK : MUTED }}
            >
              {v === "open" ? "Open" : "Handled"}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="flex items-center justify-center gap-2 py-12 text-sm" style={{ color: MUTED }}>
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      ) : error ? (
        <Notice>Couldn't load: {error instanceof Error ? error.message : "unknown error"}</Notice>
      ) : !data?.groups.length ? (
        <Notice>
          <Flag className="mx-auto mb-2 h-5 w-5" />
          {view === "open" ? "Nothing reported right now." : "No handled reports yet."}
        </Notice>
      ) : (
        <div className="space-y-4">
          {data.groups.map((g) => (
            <GroupCard key={g.key} g={g} names={data.names} handled={view === "handled"} held={data.held?.has(g.key)} />
          ))}
        </div>
      )}

      <SuspendedList />
    </div>
  );
};

export default ModerationQueue;
