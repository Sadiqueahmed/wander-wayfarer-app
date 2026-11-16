import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Flag, Route } from "lucide-react";
import { dayCount, formatDateRange, formatDistance } from "@/lib/format";
import { cn } from "@/lib/utils";
import CardMedia, { type CardImage } from "./CardMedia";

export type TripStatus = "draft" | "planned" | "active" | "completed";

export interface TripCardProps {
  title: string;
  from?: string;
  to?: string;
  startDate?: string | null;
  endDate?: string | null;
  stops?: number;
  distanceKm?: number | null;
  status?: TripStatus;
  image?: CardImage | null;
  /** Link to the trip (planner or share page). */
  href?: string;
  actions?: ReactNode;
  className?: string;
}

const STATUS: Record<TripStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-muted text-muted-foreground" },
  planned: { label: "Planned", className: "bg-river/10 text-river" },
  active: { label: "On the road", className: "bg-primary text-primary-foreground" },
  completed: { label: "Completed", className: "bg-forest/10 text-forest" },
};

/** A saved, shared or template trip: route, dates and the key numbers. */
const TripCard = ({
  title,
  from,
  to,
  startDate,
  endDate,
  stops,
  distanceKm,
  status,
  image,
  href,
  actions,
  className,
}: TripCardProps) => {
  const dates = formatDateRange(startDate, endDate);
  const days = dayCount(startDate, endDate);
  const facts = [
    days ? `${days} ${days === 1 ? "day" : "days"}` : null,
    stops != null ? `${stops} ${stops === 1 ? "stop" : "stops"}` : null,
    distanceKm ? formatDistance(distanceKm) : null,
  ].filter(Boolean);
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow",
        href && "hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring",
        className,
      )}
    >
      {image !== undefined && (
        <CardMedia
          image={image}
          fallbackIcon={Route}
          aspect="wide"
          topLeft={
            status ? (
              <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", STATUS[status].className)}>
                {STATUS[status].label}
              </span>
            ) : undefined
          }
        />
      )}
      <div className="flex flex-1 flex-col gap-2 p-3 sm:gap-3 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 font-display text-[17px] leading-snug text-foreground sm:text-xl">
            {href ? (
              <Link to={href} className="after:absolute after:inset-0 focus-visible:outline-none">
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
          {status && image === undefined && (
            <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold", STATUS[status].className)}>
              {STATUS[status].label}
            </span>
          )}
        </div>
        {(from || to) && (
          <p className="flex min-w-0 items-center gap-1.5 text-sm text-foreground">
            <Flag className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{from ?? "Start"}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="to" />
            <span className="truncate">{to ?? "Destination"}</span>
          </p>
        )}
        {dates && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {dates}
          </p>
        )}
        {facts.length > 0 && (
          <p className="mt-auto border-t border-border pt-3 text-xs font-medium tabular-nums text-muted-foreground">
            {facts.join(" · ")}
          </p>
        )}
        {actions && <div className="relative z-10 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </article>
  );
};

export default TripCard;
