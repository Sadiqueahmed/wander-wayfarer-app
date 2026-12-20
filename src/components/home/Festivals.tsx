import { Link } from "react-router-dom";
import { Bike, CalendarDays, MapPin } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import { isIllustration } from "@/data/placePhotos";
import { useFestivalConvoyCount } from "@/hooks/useConvoys";
import { eventLifecycle, festivalWhen, formatEventDates } from "@/lib/events/lifecycle";
import { DATE_STATUS_LABEL, festivalPath, festivalPhoto, planAroundHref } from "@/lib/events/calendar";
import { convoyCountLabel } from "@/lib/community/convoys";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";

interface FestivalRowProps {
  festival: NortheastEvent;
  className?: string;
}

/**
 * One festival as a dated row: its photo with the start date on it (or the
 * date block alone when there's no photo), name (links to its page), place,
 * how many convoys are riding there, and a link to plan around it.
 */
export const FestivalRow = ({ festival: e, className }: FestivalRowProps) => {
  const start = new Date(`${e.start_date}T00:00:00Z`);
  const stage = eventLifecycle(e);
  const live = stage === "live_now";
  const photo = festivalPhoto(e);
  const convoys = useFestivalConvoyCount(e.id);
  const month = start.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
  return (
    <article className={cn("relative flex min-w-0 gap-3 rounded-2xl border bg-card p-3 focus-within:ring-2 focus-within:ring-ring sm:gap-4 sm:p-4", e.kind === "riders_meet" ? "border-brand" : "border-border", className)}>
      {photo ? (
        <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-muted sm:h-28 sm:w-24">
          <img src={photo.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          {isIllustration(photo.credit) && (
            <span className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white" title="AI illustration">
              AI
            </span>
          )}
          <span
            className={cn(
              "absolute bottom-1.5 left-1.5 flex flex-col items-center rounded-lg px-1.5 py-1 leading-none tabular-nums shadow-sm",
              live ? "bg-primary text-primary-foreground" : "bg-background/90 text-foreground",
            )}
            aria-hidden="true"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider">{month}</span>
            <span className="font-display text-lg leading-none">{start.getUTCDate()}</span>
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl tabular-nums",
            live ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
          )}
          aria-hidden="true"
        >
          <span className="text-xs font-semibold uppercase tracking-wider">{month}</span>
          <span className="font-display text-2xl leading-none">{start.getUTCDate()}</span>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("flex flex-wrap items-center gap-2 text-xs font-semibold", live ? "text-primary" : "text-muted-foreground")}>
          {e.kind === "riders_meet" && (
            <span className="rounded-full bg-espresso px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">Riders' meet</span>
          )}
          {festivalWhen(e)}
        </p>
        <h3 className="font-display text-lg leading-snug text-foreground">
          {/* The whole card opens the festival; "Plan a trip around this" sits above it. */}
          <Link to={festivalPath(e)} className="underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-none">
            {e.name}
          </Link>
        </h3>
        <p className="mt-0.5 flex items-start gap-1 text-xs leading-snug text-muted-foreground">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          {/* Two lines, not cut off: "Kisama Heritage Village, near Kohima" is the useful part. */}
          <span className="line-clamp-2">
            {e.venue}, {e.state}
          </span>
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs tabular-nums text-muted-foreground">
          <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
          {formatEventDates(e)}
          {e.date_status === "expected" && <span> · {DATE_STATUS_LABEL.expected.toLowerCase()}</span>}
        </p>
        {convoys > 0 && stage !== "concluded" && (
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary">
            <Bike className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {convoyCountLabel(convoys, "riding")}
          </p>
        )}
        <Link
          to={planAroundHref(e)}
          className="relative z-10 -ml-1 mt-1 inline-flex min-h-11 items-center px-1 text-sm font-medium text-primary underline-offset-4 hover:underline desk:ml-0 desk:mt-2 desk:min-h-0 desk:px-0"
        >
          Plan a trip around this<span className="sr-only">: {e.name}</span>
        </Link>
        {photo && <PhotoCredit photo={photo.credit} card className="relative z-10 mt-1" />}
      </div>
    </article>
  );
};
