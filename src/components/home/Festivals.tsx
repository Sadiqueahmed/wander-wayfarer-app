import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import { eventLifecycle, festivalWhen, formatEventDates } from "@/lib/events/lifecycle";
import { DATE_STATUS_LABEL, festivalPath, planAroundHref } from "@/lib/events/calendar";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";

interface FestivalRowProps {
  festival: NortheastEvent;
  className?: string;
}

/** One festival as a dated row: date block, name (links to its page), place, and a link to plan around it. */
export const FestivalRow = ({ festival: e, className }: FestivalRowProps) => {
  const start = new Date(`${e.start_date}T00:00:00Z`);
  const live = eventLifecycle(e) === "live_now";
  return (
    <article className={cn("relative flex min-w-0 gap-3 rounded-2xl border border-border bg-card p-3 focus-within:ring-2 focus-within:ring-ring sm:gap-4 sm:p-4", className)}>
      <div
        className={cn(
          "flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl tabular-nums",
          live ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
        aria-hidden="true"
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider">
          {start.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}
        </span>
        <span className="font-display text-2xl leading-none">{start.getUTCDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs font-semibold", live ? "text-primary" : "text-muted-foreground")}>{festivalWhen(e)}</p>
        <h3 className="font-display text-lg leading-snug text-foreground">
          {/* The whole card opens the festival; "Plan a trip around this" sits above it. */}
          <Link to={festivalPath(e)} className="underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-none">
            {e.name}
          </Link>
        </h3>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {e.venue}, {e.state}
          </span>
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs tabular-nums text-muted-foreground">
          <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
          {formatEventDates(e)}
          {e.date_status === "expected" && <span> · {DATE_STATUS_LABEL.expected.toLowerCase()}</span>}
        </p>
        <Link
          to={planAroundHref(e)}
          className="relative z-10 -ml-1 mt-1 inline-flex min-h-10 items-center px-1 text-sm font-medium text-primary underline-offset-4 hover:underline desk:ml-0 desk:mt-2 desk:min-h-0 desk:px-0"
        >
          Plan a trip around this<span className="sr-only">: {e.name}</span>
        </Link>
      </div>
    </article>
  );
};
