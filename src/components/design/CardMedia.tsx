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
  /** Shown on the espresso tile when there is no photo. */
  fallbackIcon?: ElementType;
  aspect?: "video" | "wide" | "square";
  /** Overlaid in the top corners (badges). */
  topLeft?: ReactNode;
  topRight?: ReactNode;
  className?: string;
}

const ASPECTS = { video: "aspect-video", wide: "aspect-[16/7]", square: "aspect-square" };

/** Lazy, sized card image with its credit; an editorial espresso tile when there is no photo. */
const CardMedia = ({ image, fallbackIcon: Icon, aspect = "video", topLeft, topRight, className }: CardMediaProps) => (
  <div className={cn("relative overflow-hidden bg-espresso", ASPECTS[aspect], className)}>
    {image ? (
      <img
        src={image.src}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
      />
    ) : (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-espresso to-secondary">
        {Icon && <Icon className="h-8 w-8 text-paper/30" aria-hidden="true" />}
      </div>
    )}
    {(topLeft || topRight) && (
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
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
