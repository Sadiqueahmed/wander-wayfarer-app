/**
 * Festival photos: the gallery under a festival's title (the opening photo
 * large, the rest in a row that swipes on phones) and the "Crafts & market"
 * strip. Every photo says what it shows and carries its credit; tapping one
 * opens the full-screen viewer.
 */
import { useState } from "react";
import { Expand } from "lucide-react";
import PhotoCredit from "@/components/PhotoCredit";
import ImageLightbox, { type LightboxImage } from "@/components/ui/image-lightbox";
import { ScrollItem, ScrollRow, Section } from "@/components/design";
import type { FestivalImage } from "@/lib/events/calendar";
import { cn } from "@/lib/utils";

const toLightbox = (images: FestivalImage[]): LightboxImage[] =>
  images.map((i) => ({
    src: i.src,
    alt: i.alt,
    caption: [i.caption, `Photo: ${i.credit.author} · ${i.credit.license}`].filter(Boolean).join(" · "),
  }));

/** One photo card: the picture (opens the viewer), what it shows, and its credit. */
function PhotoCard({ image, onOpen, className }: { image: FestivalImage; onOpen: () => void; className?: string }) {
  return (
    <figure className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <button
        type="button"
        onClick={onOpen}
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`View photo: ${image.alt}`}
      >
        <img
          src={image.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </button>
      <figcaption className="min-w-0">
        {image.caption && <p className="text-sm font-medium leading-snug text-foreground">{image.caption}</p>}
        <PhotoCredit photo={image.credit} />
      </figcaption>
    </figure>
  );
}

interface GalleryProps {
  images: FestivalImage[];
  name: string;
  state: string;
}

/** The opening photo, large, then the rest of the festival's photos. */
export function FestivalGallery({ images, name, state }: GalleryProps) {
  const [open, setOpen] = useState<number | null>(null);
  if (images.length === 0) return null;
  const [lead, ...rest] = images;

  return (
    <section aria-label={`Photos of ${name}`} className="mx-auto mb-8 w-full max-w-6xl space-y-4 px-4 sm:px-6">
      <figure className="space-y-1.5">
        <button
          type="button"
          onClick={() => setOpen(0)}
          className="group relative block w-full overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`View photo: ${lead.alt}`}
        >
          <img
            src={lead.src}
            alt={lead.caption ? `${lead.caption}, ${state}` : `${name}, ${state}`}
            className="aspect-[4/3] w-full object-cover sm:aspect-[21/9] lg:max-h-[28rem]"
            decoding="async"
            fetchPriority="high"
          />
          {rest.length > 0 && (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm">
              <Expand className="h-3.5 w-3.5" aria-hidden="true" />
              {images.length} photos
            </span>
          )}
        </button>
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          {lead.caption && <span className="text-sm font-medium text-foreground">{lead.caption}</span>}
          <PhotoCredit photo={lead.credit} />
        </figcaption>
      </figure>

      {rest.length > 0 && (
        <ScrollRow label={`More photos of ${name}`} className="sm:grid-cols-3 lg:grid-cols-5">
          {rest.map((image, i) => (
            <ScrollItem key={image.src}>
              <PhotoCard image={image} onOpen={() => setOpen(i + 1)} />
            </ScrollItem>
          ))}
        </ScrollRow>
      )}

      <ImageLightbox images={toLightbox(images)} initialIndex={open ?? 0} open={open !== null} onOpenChange={(o) => !o && setOpen(null)} />
    </section>
  );
}

/** "Crafts & market": what's made and sold at the festival. */
export function FestivalCrafts({ images, name }: { images: FestivalImage[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (images.length === 0) return null;

  return (
    <Section
      id="crafts"
      eyebrow="Crafts & market"
      title="What to bring home"
      description={`Handmade things you'll find at ${name}. Buy from the makers directly, and ask before you photograph them.`}
    >
      <ScrollRow label={`Crafts at ${name}`} className="sm:grid-cols-2 lg:grid-cols-4">
        {images.map((image, i) => (
          <ScrollItem key={image.src}>
            <PhotoCard image={image} onOpen={() => setOpen(i)} />
          </ScrollItem>
        ))}
      </ScrollRow>
      <ImageLightbox images={toLightbox(images)} initialIndex={open ?? 0} open={open !== null} onOpenChange={(o) => !o && setOpen(null)} />
    </Section>
  );
}
