import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { MapPin, Mountain } from "lucide-react";
import { cn } from "@/lib/utils";
import CardMedia, { type CardImage } from "./CardMedia";
import TrustBadge, { type TrustStatus } from "./TrustBadge";

export interface PlaceCardProps {
  name: string;
  /** Usually the state, e.g. "Arunachal Pradesh". */
  region?: string;
  /** Place type, e.g. "Valley", "Waterfall". */
  kind?: string;
  /** Best season or similar, e.g. "Oct–Apr". */
  season?: string;
  description?: string;
  image?: CardImage | null;
  trust?: TrustStatus;
  /** Short extra chips, e.g. "Rider-friendly". */
  tags?: string[];
  /** Makes the whole card a link (place detail page). */
  to?: string;
  /** Footer actions such as "Add to trip". Clicks don't follow the card link. */
  actions?: ReactNode;
  layout?: "grid" | "row";
  className?: string;
}

/** A destination or point of interest. "grid" for browse pages, "row" for lists and the map panel. */
const PlaceCard = ({
  name,
  region,
  kind,
  season,
  description,
  image,
  trust,
  tags,
  to,
  actions,
  layout = "grid",
  className,
}: PlaceCardProps) => {
  const row = layout === "row";
  const title = (
    <h3 className={cn("font-display leading-snug text-foreground", row ? "text-base" : "text-[17px] sm:text-xl")}>
      {to ? (
        <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none">
          {name}
        </Link>
      ) : (
        name
      )}
    </h3>
  );
  return (
    <article
      className={cn(
        "group relative flex overflow-hidden rounded-2xl border border-border bg-card transition-shadow",
        to && "hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring",
        row ? "flex-row" : "flex-col",
        className,
      )}
    >
      <CardMedia
        image={image}
        fallbackIcon={Mountain}
        aspect={row ? "square" : "video"}
        // Rows: a fixed-width strip inset with soft corners that fills the card height (photo cropped, never squashed).
        className={row ? "m-3 mr-0 h-auto w-24 shrink-0 self-stretch rounded-xl aspect-auto sm:aspect-auto sm:h-auto sm:w-28" : undefined}
        topLeft={!row && kind ? <span className="rounded-full bg-paper/90 px-2.5 py-1 text-xs font-medium text-espresso">{kind}</span> : undefined}
      />
      <div className={cn("flex min-w-0 flex-1 flex-col", row ? "gap-1 p-3" : "gap-1.5 p-3 sm:gap-2 sm:p-4")}>
        {title}
        {(region || (row && kind)) && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{[row ? kind : null, region].filter(Boolean).join(" · ")}</span>
          </p>
        )}
        {description && !row && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{description}</p>}
        {/* Rows show the first tag (e.g. a suggestion's reason) as one green pill on one line, not wrapping pills. */}
        {row && tags && tags.length > 0 && (
          <span className="max-w-full self-start truncate rounded-full bg-forest/10 px-2 py-0.5 text-xs font-medium text-forest">{tags[0]}</span>
        )}
        {(trust || season || (!row && tags && tags.length > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {trust && <TrustBadge status={trust} />}
            {season && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Best {season}
              </span>
            )}
            {!row && tags?.map((tag) => (
              <span key={tag} className="rounded-full bg-forest/10 px-2 py-0.5 text-xs font-medium text-forest">
                {tag}
              </span>
            ))}
          </div>
        )}
        {actions && (
          <div className={cn("relative z-10 mt-auto flex gap-2 pt-1 sm:pt-2", row ? "flex-nowrap items-center" : "flex-wrap")}>{actions}</div>
        )}
      </div>
    </article>
  );
};

export default PlaceCard;
