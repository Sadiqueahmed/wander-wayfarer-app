import { creditOptionalOnCard, creditText, isAreaPhoto, isIllustration, type PhotoCreditInfo } from "@/data/placePhotos";
import { cn } from "@/lib/utils";

/**
 * CC attribution line: "Photo: Author · CC BY-SA 4.0", both parts linked.
 * An area photo leads with what it shows: "Zemithang valley · Photo: …".
 * An AI illustration says so instead, with no links.
 * `light` is for placement over a dark photo/banner.
 * `card` is for a card that opens the photo's detail screen: the line is left
 * off when the licence allows it (see `creditOptionalOnCard`).
 */
const PhotoCredit = ({
  photo,
  className,
  light = false,
  card = false,
}: {
  photo: PhotoCreditInfo;
  className?: string;
  light?: boolean;
  card?: boolean;
}) => {
  if (card && creditOptionalOnCard(photo)) return null;
  const tone = cn("text-xs leading-tight truncate", light ? "text-white/80" : "text-muted-foreground", className);
  if (isIllustration(photo)) return <p className={tone}>{creditText(photo)}</p>;
  return (
    <p className={tone}>
      {isAreaPhoto(photo) && `${photo.caption!.trim()} · `}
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
};

export default PhotoCredit;
