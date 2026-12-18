/**
 * A club event or festival convoy with its RSVP controls (P6.2): Going /
 * Interested, with spots. `context` adds a line under the title (the festival
 * and the club, for convoys listed outside their club).
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { readConvoyRoute, routeFacts } from "@/lib/community/convoys";
import { Bike, CalendarDays, Check, MapPin, Pencil, Route as RouteIcon, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import type { ClubEvent } from "@/hooks/useClub";
import {
  countRsvps,
  eventTypeLabel,
  eventWhen,
  isEventFull,
  isEventOver,
  rsvpSummary,
  type RsvpStatus,
} from "@/lib/community/clubs";
import { cn } from "@/lib/utils";

interface Props {
  event: ClubEvent;
  userId: string | null;
  /** Signed out: the buttons ask the visitor to sign in instead. */
  onSignIn: () => void;
  canManage: boolean;
  busy: boolean;
  onRsvp: (current: RsvpStatus | null, next: RsvpStatus | null) => void;
  onEdit: () => void;
  onDelete: () => void;
  context?: ReactNode;
}

const ClubEventCard = ({ event, userId, onSignIn, canManage, busy, onRsvp, onEdit, onDelete, context }: Props) => {
  const start = new Date(event.event_date);
  const over = isEventOver(event);
  const route = event.event_type === "convoy" ? readConvoyRoute(event.route) : null;
  const counts = countRsvps(event.rsvps);
  const full = isEventFull(counts, event.max_attendees);
  const mine = (event.rsvps.find((r) => r.user_id === userId)?.status ?? null) as RsvpStatus | null;

  const choose = (next: RsvpStatus) => {
    if (!userId) return onSignIn();
    onRsvp(mine, mine === next ? null : next);
  };

  return (
    <article className={cn("rounded-2xl border border-border bg-card p-4 sm:p-5", over && "opacity-75")}>
      <div className="flex gap-4">
        <div
          className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary"
          aria-hidden="true"
        >
          <span className="text-xs font-semibold uppercase tracking-wider">
            {start.toLocaleDateString("en-IN", { month: "short" })}
          </span>
          <span className="font-display text-2xl leading-none">{start.getDate()}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
          <p className="mb-1 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            {(event.event_type === "ride" || event.event_type === "convoy") && <Bike className="h-3 w-3" aria-hidden="true" />}
            {event.destination_id ? "Cafe ride" : eventTypeLabel(event.event_type)}
            {over && <span className="text-muted-foreground"> · Over</span>}
          </p>
            <ModerationMenu
              targetType="event"
              targetId={event.id}
              ownerId={event.creator_id}
              ownerName={event.creator?.full_name}
              className="-mr-2 -mt-1.5"
            />
          </div>
          <h3 className="font-display text-xl leading-snug text-foreground">
            {event.event_type === "convoy" ? (
              <Link to={`/convoys/${event.id}`} className="hover:text-primary hover:underline">
                {event.title}
              </Link>
            ) : (
              event.title
            )}
          </h3>
          {context && <div className="mt-1 text-sm text-muted-foreground">{context}</div>}
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            <li className="flex items-start gap-1.5">
              <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <time dateTime={event.event_date}>{eventWhen(event)}</time>
            </li>
            {event.location && (
              <li className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">{event.location}</span>
              </li>
            )}
            {route && (
              <li className="flex items-start gap-1.5">
                <RouteIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">
                  {route.from} → {route.to}
                  {routeFacts(route) && <> · {routeFacts(route)}</>}
                </span>
              </li>
            )}
          </ul>
          {event.description && (
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/85">{event.description}</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {rsvpSummary(counts, event.max_attendees)}
            {event.creator?.full_name && <> · Posted by {event.creator.full_name}</>}
          </p>
        </div>
      </div>

      {(!over || canManage) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {!over && (
            <>
              <Button
                size="sm"
                variant={mine === "going" ? "default" : "outline"}
                aria-pressed={mine === "going"}
                disabled={busy || (full && mine !== "going")}
                onClick={() => choose("going")}
                className="gap-1.5"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {mine === "going" ? "Going" : full ? "Full" : "Going"}
              </Button>
              <Button
                size="sm"
                variant={mine === "interested" ? "secondary" : "outline"}
                aria-pressed={mine === "interested"}
                disabled={busy}
                onClick={() => choose("interested")}
                className="gap-1.5"
              >
                <Star className="h-3.5 w-3.5" aria-hidden="true" />
                Interested
              </Button>
            </>
          )}
          {canManage && (
            <div className="ml-auto flex gap-1">
              {!over && (
                <Button size="sm" variant="ghost" onClick={onEdit} className="gap-1.5">
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={onDelete} className="gap-1.5 text-destructive hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
              </Button>
            </div>
          )}
        </div>
      )}
    </article>
  );
};

export default ClubEventCard;
