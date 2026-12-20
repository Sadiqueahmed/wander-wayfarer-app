/**
 * The app's photo card (P11.8 B2, the `.pc` card of the v2 mockups): a tall
 * photo with a 24 px radius, a dark shade at the foot, the name and one small
 * line on the photo, an optional chip at the top. CC photos keep their credit
 * (a licence condition), small and light at the top left; with `cardCredit`
 * the line is left off where the licence allows it, since the screen the card
 * opens credits the same photo.
 */
import { Link } from "react-router-dom";
import { Mountain } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import type { PhotoCreditInfo } from "@/data/placePhotos";
import { cn } from "@/lib/utils";

export interface PhotoCardProps {
  to: string;
  name: string;
  sub?: string | null;
  image?: { src: string; credit?: PhotoCreditInfo } | null;
  tag?: string | null;
  /** Leave the credit off when the licence allows it (see `creditOptionalOnCard`). */
  cardCredit?: boolean;
  className?: string;
}

const PhotoCard = ({ to, name, sub, image, tag, cardCredit = false, className }: PhotoCardProps) => (
  <Link
    to={to}
    data-testid="app-photo-card"
    className={cn(
      "relative block overflow-hidden rounded-3xl bg-card outline-none ring-ring transition-transform active:scale-[0.98] focus-visible:ring-2",
      className,
    )}
  >
    {image ? (
      <img src={image.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
    ) : (
      <Mountain className="absolute left-1/2 top-1/3 h-10 w-10 -translate-x-1/2 text-muted-foreground/40" aria-hidden="true" />
    )}
    <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" aria-hidden="true" />
    {(tag || image?.credit) && (
      <span className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        {image?.credit ? <PhotoCredit photo={image.credit} light card={cardCredit} className="min-w-0 max-w-[70%] pt-1 text-[0.6875rem]" /> : <span />}
        {tag && <span className="shrink-0 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">{tag}</span>}
      </span>
    )}
    <span className="absolute inset-x-4 bottom-4 text-white">
      <b className="block truncate font-display text-lg leading-tight">{name}</b>
      {sub && <small className="mt-0.5 block truncate text-[0.8125rem] text-white/75">{sub}</small>}
    </span>
  </Link>
);

export default PhotoCard;
