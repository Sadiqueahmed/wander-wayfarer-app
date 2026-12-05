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

/** Feature chips shown on phones before "+N" (docs/sizing.md). */
const PHONE_FEATURES = 2;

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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper/90 px-2.5 py-1 text-xs font-medium text-espresso">
              <TypeIcon className="h-3 w-3" aria-hidden="true" />
              {typeLabel}
            </span>
            {save && trust && <TrustBadge status={trust} onMedia />}
          </span>
        }
        topRight={save ?? (trust ? <TrustBadge status={trust} onMedia /> : undefined)}
      />
      <div className="flex flex-1 flex-col gap-2 p-3 sm:gap-3 sm:p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 font-display text-[17px] leading-snug text-foreground sm:text-xl" title={title}>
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
          <ul className="flex flex-nowrap gap-1.5 overflow-hidden sm:flex-wrap" aria-label="Features">
            {features.map(({ icon: Icon, label, available = true }, i) => (
              <li
                key={label}
                className={cn(
                  // Phones: chips shrink and truncate so the "+N" chip is never cut (R1.31d-3).
                  "min-w-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium sm:shrink-0",
                  // Phones show the first 2 and a "+N"; the listing page has them all.
                  i < PHONE_FEATURES ? "inline-flex" : "hidden sm:inline-flex",
                  available ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground line-through",
                )}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{available ? label : <><span className="sr-only">No </span>{label}</>}</span>
              </li>
            ))}
            {features.length > PHONE_FEATURES && (
              <li className="inline-flex shrink-0 items-center rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground sm:hidden">
                +{features.length - PHONE_FEATURES}
                <span className="sr-only"> more on the listing</span>
              </li>
            )}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1 sm:items-end sm:gap-3 sm:border-t sm:border-border sm:pt-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{priceText ? `Per ${price!.unit}` : "Price"}</p>
            <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">{priceText ?? priceFallback}</p>
          </div>
          {/* Phones: the contact buttons share the price row. */}
          {actions && <div className="relative z-10 flex shrink-0 gap-2 sm:hidden">{actions}</div>}
          {host && (
            <div className="hidden min-w-0 text-right sm:block">
              {host.verified ? (
                <p className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-forest">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Verified host
                </p>
              ) : (
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{host.note ?? "Host"}</p>
              )}
              <p className="truncate text-sm text-foreground">{host.name}</p>
            </div>
          )}
        </div>
        {actions && <div className="relative z-10 hidden flex-wrap gap-2 sm:flex">{actions}</div>}
      </div>
    </article>
  );
};

export default ListingCard;
