import { Mountain } from "lucide-react";
import { EmptyState, PlaceCard, ScrollItem, ScrollRow, Section } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { creditAt, realImages } from "@/data/placePhotos";
import { useFeaturedPlaces, type FeaturedPlace } from "@/hooks/useHome";
import { placePath, placeTypeLabel } from "@/lib/places";


const placeImage = (d: FeaturedPlace) => {
  const images = realImages(d.images);
  if (images.length === 0) return null;
  const idx = d.images?.indexOf(images[0]) ?? 0;
  return { src: images[0], alt: d.name, credit: creditAt(d.image_credits, idx) };
};

/** Featured places from the destinations table. */
const FeaturedPlaces = () => {
  const { data: places, isLoading, isError } = useFeaturedPlaces(6);

  return (
    <Section
      id="featured-places"
      tone="muted"
      eyebrow="Explore"
      title="Places worth the ride"
      description="Valleys, villages, lakes and living root bridges across the eight states."
      link={{ to: "/explore", label: "See all places" }}
      compactHeader
    >
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      ) : !places || places.length === 0 || isError ? (
        <EmptyState
          icon={Mountain}
          title={isError ? "Places didn't load" : "No places yet"}
          description={isError ? "Check your connection and try again." : "Know a place riders should see? Add it for the community."}
          action={{ label: "Browse places", to: "/explore" }}
        />
      ) : (
        <ScrollRow label="Featured places" className="sm:grid-cols-2 lg:grid-cols-3">
          {places.map((d) => (
            <ScrollItem key={d.id}>
            <PlaceCard
              key={d.id}
              name={d.name}
              region={d.state ?? undefined}
              kind={placeTypeLabel(d.category)}
              season={d.best_time ?? undefined}
              description={d.description ?? undefined}
              image={placeImage(d)}
              to={placePath(d)}
            />
            </ScrollItem>
          ))}
        </ScrollRow>
      )}
    </Section>
  );
};

export default FeaturedPlaces;
