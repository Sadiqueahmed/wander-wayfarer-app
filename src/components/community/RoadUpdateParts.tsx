/**
 * The road update parts of a post card (Community redesign slice c): the head
 * (place, status, conditions, freshness) and the footer where other riders say
 * "Still true" or "Changed".
 */
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Check, RefreshCw, Signpost } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useRoadVote } from "@/hooks/useRoadUpdates";
import {
  confirmedLine,
  myRoadVote,
  roadFlagMeta,
  roadStatusMeta,
  shortAge,
  type RoadState,
  type RoadVote,
  type Tone,
} from "@/lib/community/roadUpdates";
import { cn } from "@/lib/utils";
import MomentRing from "@/components/community/moments/MomentRing";

const TONE: Record<Tone, string> = {
  good: "bg-safe/10 text-safe",
  warn: "bg-primary/10 text-primary",
  bad: "bg-danger/10 text-danger",
};

const Chip = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <li className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium", TONE[tone])}>{children}</li>
);

const FRESH: Record<RoadState["freshness"], { dot: string; text: (age: string) => string }> = {
  fresh: { dot: "bg-safe", text: (age) => (age === "just now" ? "Just now" : `${age} ago`) },
  recent: { dot: "bg-primary", text: (age) => `${age} ago` },
  stale: { dot: "bg-muted-foreground", text: (age) => `${age} old · may have changed` },
  changed: { dot: "bg-danger", text: () => "Riders say it changed" },
};

export const FreshnessPill = ({ state }: { state: RoadState }) => {
  const f = FRESH[state.freshness];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-foreground">
      <span className="relative flex h-2 w-2" aria-hidden="true" data-live={state.freshness === "fresh" || undefined}>
        {/* Fresh (under 6 h) breathes, so a current report feels live; older ones stay still. */}
        {state.freshness === "fresh" && <span className={cn("live-ping absolute inset-0 rounded-full", f.dot)} />}
        <span className={cn("relative h-2 w-2 rounded-full", f.dot)} />
      </span>
      {f.text(shortAge(state.confirmedAt))}
    </span>
  );
};

interface HeadProps {
  place: string;
  status: string | null | undefined;
  flags: readonly string[];
  state: RoadState;
  menu: ReactNode;
}

export const RoadUpdateHead = ({ place, status, flags, state, menu }: HeadProps) => {
  const s = roadStatusMeta(status);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
          <Signpost className="h-3.5 w-3.5" aria-hidden="true" /> Road update
        </p>
        <div className="flex items-center gap-1">
          <FreshnessPill state={state} />
          {menu}
        </div>
      </div>
      <h3 className="font-display text-2xl leading-tight text-foreground">{place}</h3>
      <ul className="flex flex-wrap gap-1.5" aria-label="Conditions">
        {flags.map((f) => {
          const m = roadFlagMeta(f);
          return m ? (
            <Chip key={f} tone={m.tone}>
              {m.label}
            </Chip>
          ) : null;
        })}
        {s && (
          <Chip tone={s.tone}>
            {s.tone === "good" && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {s.label}
          </Chip>
        )}
      </ul>
    </div>
  );
};

interface FooterProps {
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  userId: string | null;
  votes: readonly RoadVote[];
  state: RoadState;
}

export const RoadUpdateFooter = ({ postId, authorId, authorName, authorAvatar, userId, votes, state }: FooterProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const vote = useRoadVote(postId);
  const mine = myRoadVote(votes, userId);
  const own = userId === authorId;
  const line = [authorName.split(" ")[0], confirmedLine(state.stillTrue)].filter(Boolean).join(" · ");

  const cast = (next: "still_true" | "changed") => {
    if (!userId) return navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
    vote.mutate(
      { userId, current: mine, next: mine === next ? null : next },
      {
        onSuccess: () => {
          if (mine === next) return;
          toast.success(next === "still_true" ? "Thanks. Riders behind you will see it's still true." : "Thanks. Riders will see it may have changed.");
        },
        onError: (e: Error) => toast.error(e.message),
      },
    );
  };

  const btn = (active: boolean) =>
    cn(
      "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors desk:min-h-9",
      active ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-foreground hover:bg-muted",
    );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <MomentRing userId={authorId} name={authorName}>
          <Avatar className="h-7 w-7">
            {authorAvatar && <AvatarImage src={authorAvatar} alt="" />}
            <AvatarFallback className="bg-accent/15 text-xs font-semibold text-accent">{authorName.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
        </MomentRing>
        <span className="min-w-0">{line}</span>
      </span>
      {!own && (
        <div className="flex gap-2" role="group" aria-label="Is this still right?">
          <button type="button" className={btn(mine === "still_true")} aria-pressed={mine === "still_true"} disabled={vote.isPending} onClick={() => cast("still_true")}>
            <Check className="h-4 w-4" aria-hidden="true" /> Still true
          </button>
          <button type="button" className={btn(mine === "changed")} aria-pressed={mine === "changed"} disabled={vote.isPending} onClick={() => cast("changed")}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Changed
          </button>
        </div>
      )}
    </div>
  );
};
