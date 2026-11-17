import type { ElementType, ReactNode } from "react";
import PhotoCredit from "@/components/PhotoCredit";
import type { PhotoCreditInfo } from "@/data/placePhotos";
import { cn } from "@/lib/utils";

export interface CardImage {
  src: string;
  alt: string;
  /** Required for Wikimedia/CC photos (a licence condition). */
  credit?: PhotoCreditInfo;
}

interface CardMediaProps {
  image?: CardImage | null;
  /** Shown on the placeholder band when there is no photo. */
  fallbackIcon?: ElementType;
  aspect?: "video" | "wide" | "square";
  /** Overlaid in the top corners (badges). */
  topLeft?: ReactNode;
  topRight?: ReactNode;
  className?: string;
}

// Phones get a slightly shorter 2:1 photo so a card fits with its text (docs/sizing.md).
const ASPECTS = { video: "aspect-[2/1] sm:aspect-video", wide: "aspect-[16/7]", square: "aspect-square" };

/**
 * Lazy, sized card image with its credit. With no photo it's a short, quiet band
 * in the page's own colours (P5.8), not a tall dark tile: a list of photo-less
 * listings shouldn't read as a wall of black boxes. On phones the band is a
 * slim 48 px strip that just carries the badges (docs/sizing.md).
 */
const CardMedia = ({ image, fallbackIcon: Icon, aspect = "video", topLeft, topRight, className }: CardMediaProps) => (
  <div className={cn("relative overflow-hidden", image ? cn("bg-espresso", ASPECTS[aspect]) : "h-12 bg-muted sm:aspect-[3/1] sm:h-auto", className)}>
    {image ? (
      <img
        src={image.src}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
      />
    ) : (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted to-primary/[0.06]">
        {Icon && <Icon className={cn("h-7 w-7 text-muted-foreground/40", (topLeft || topRight) && "hidden sm:block")} aria-hidden="true" />}
      </div>
    )}
    {(topLeft || topRight) && (
      <div
        className={cn(
          "absolute flex justify-between gap-2",
          image ? "inset-x-0 top-0 items-start p-2 sm:p-3" : "inset-0 items-center py-1 pl-2.5 pr-1 sm:inset-x-0 sm:bottom-auto sm:items-start sm:p-3",
        )}
      >
        <div>{topLeft}</div>
        <div>{topRight}</div>
      </div>
    )}
    {image?.credit && (
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/70 to-transparent px-3 pb-1.5 pt-6">
        <PhotoCredit photo={image.credit} light />
      </div>
    )}
  </div>
);

export default CardMedia;
