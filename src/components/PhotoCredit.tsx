import type { PhotoCreditInfo } from "@/data/placePhotos";
import { cn } from "@/lib/utils";

/**
 * CC attribution line: "Photo: Author · CC BY-SA 4.0", both parts linked.
 * `light` is for placement over a dark photo/banner.
 */
const PhotoCredit = ({ photo, className, light = false }: { photo: PhotoCreditInfo; className?: string; light?: boolean }) => (
  <p className={cn("text-[11px] leading-tight truncate", light ? "text-white/80" : "text-muted-foreground", className)}>
    Photo:{" "}
    <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline" onClick={(e) => e.stopPropagation()}>
      {photo.author}
    </a>
    {" · "}
    <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license" className="hover:underline" onClick={(e) => e.stopPropagation()}>
      {photo.license}
    </a>
  </p>
);

export default PhotoCredit;
