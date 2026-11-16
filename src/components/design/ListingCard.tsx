import type { ElementType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Home, MapPin, ShieldCheck, Star } from "lucide-react";
import { formatPriceRange } from "@/lib/format";
import { cn } from "@/lib/utils";
import CardMedia, { type CardImage } from "./CardMedia";
import TrustBadge, { type TrustStatus } from "./TrustBadge";

export interface ListingFeature {
  icon: ElementType;
  label: string;
  /** false shows it struck through ("No hot water"), so travellers see the honest picture. */
  available?: boolean;
}

export interface ListingCardProps {
  title: string;
  /** Listing type, e.g. "Homestay", "Bike rental", "Guide". */
  typeLabel: string;
  typeIcon?: ElementType;
  location?: string;
  image?: CardImage | null;
  trust?: TrustStatus;
  /** Average of real reviews and how many (P5.6). */
  rating?: { value: number; count: number } | null;
  price?: { min?: number | null; max?: number | null; unit: string };
  /** Shown when there is no price, e.g. "Ask host". */
  priceFallback?: string;
  features?: ListingFeature[];
  /** verified: the team checked who runs it (P5.5 Verified host). */
  host?: { name: string; note?: string; verified?: boolean };
  description?: string;
  to?: string;
  /** Contact buttons etc. Clicks don't follow the card link. */
  actions?: ReactNode;
  /** Top-right of the photo, e.g. a SaveButton. The trust badge then sits beside the type. */
  save?: ReactNode;
  className?: string;
}

/** A bookable or contactable local listing: stay, camp, rental, guide or experience. */
const ListingCard = ({
  title,
  typeLabel,
  typeIcon: TypeIcon = Home,
  location,
  image,
  trust,
  rating,
  price,
  priceFallback = "Ask host",
  features,
  host,
  description,
  to,
  actions,
  save,
  className,
}: ListingCardProps) => {
  const priceText = price ? formatPriceRange(price.min, price.max) : null;
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow",
        to && "hover:shadow-[var(--shadow-md)] focus-within:ring-2 focus-within:ring-ring",
        className,
      )}
    >
      <CardMedia
        image={image}
        fallbackIcon={TypeIcon}
        topLeft={
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper/90 px-2.5 py-1 text-[11px] font-medium text-espresso">
              <TypeIcon className="h-3 w-3" aria-hidden="true" />
              {typeLabel}
            </span>
            {save && trust && <TrustBadge status={trust} onMedia />}
          </span>
        }
        topRight={save ?? (trust ? <TrustBadge status={trust} onMedia /> : undefined)}
      />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 font-display text-xl leading-snug text-foreground" title={title}>
            {to ? (
              <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none">
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
          {(location || rating) && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {location && (
                <>
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{location}</span>
                </>
              )}
              {rating && rating.count > 0 && (
                <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 pl-2 font-medium text-foreground">
                  <Star className="h-3 w-3 fill-primary text-primary" aria-hidden="true" />
                  <span className="sr-only">Rated</span>
                  {rating.value.toFixed(1)}
                  <span className="font-normal text-muted-foreground">
                    ({rating.count}
                    <span className="sr-only"> review{rating.count === 1 ? "" : "s"}</span>)
                  </span>
                </span>
              )}
            </p>
          )}
        </div>
        {description && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{description}</p>}
        {features && features.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Features">
            {features.map(({ icon: Icon, label, available = true }) => (
              <li
                key={label}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium",
                  available ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground line-through",
                )}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                <span>{available ? label : <><span className="sr-only">No </span>{label}</>}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{price ? `Per ${price.unit}` : "Price"}</p>
            <p className="text-sm font-semibold tabular-nums text-foreground">{priceText ?? priceFallback}</p>
          </div>
          {host && (
            <div className="min-w-0 text-right">
              {host.verified ? (
                <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-forest">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Verified host
                </p>
              ) : (
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{host.note ?? "Host"}</p>
              )}
              <p className="truncate text-sm text-foreground">{host.name}</p>
            </div>
          )}
        </div>
        {actions && <div className="relative z-10 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </article>
  );
};

export default ListingCard;
