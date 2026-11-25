import { Home } from "lucide-react";
import { amenityFeatures } from "@/components/stays/stayDisplay";
import { EmptyState, ListingCard, ScrollItem, ScrollRow, Section } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { useVerifiedStays } from "@/hooks/useHome";
import { cardDescription } from "@/lib/listings/stayRows";
import { stayLabel } from "@/types/stay";

/** Verified homestays, or an invitation to add the first one. */
const FeaturedStays = () => {
  const { data: stays, isLoading } = useVerifiedStays(3);

  return (
    <Section
      id="featured-stays"
      eyebrow="Stays"
      title="Stay with local hosts"
      description="Homestays run by families in the villages you ride through. You contact the host directly, and Ridgeloom takes no commission."
      link={{ to: "/stays", label: "All stays" }}
      compactHeader
    >
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      ) : !stays || stays.length === 0 ? (
        <EmptyState
          icon={Home}
          title="Hosts are just joining"
          description="We list a homestay once we've checked it. Stayed somewhere good, or run one yourself? Add it, and riders will find it here."
          action={{ label: "Add a homestay", to: "/stays" }}
        />
      ) : (
        <ScrollRow label="Featured stays" className="sm:grid-cols-2 lg:grid-cols-3">
          {stays.map((s) => (
            <ScrollItem key={s.id}>
            <ListingCard
              key={s.id}
              title={s.name}
              typeLabel={stayLabel(s)}
              location={`${s.village}, ${s.state}`}
              image={s.image_url ? { src: s.image_url, alt: s.name } : null}
              trust="verified"
              rating={s.rating != null ? { value: Number(s.rating), count: s.review_count } : null}
              price={{ min: s.price_min, max: s.price_max, unit: "night" }}
              host={s.host_name ? { name: s.host_name, note: s.host_community ?? undefined } : undefined}
              features={amenityFeatures(s)}
              description={cardDescription(s.description)}
              to="/stays"
            />
            </ScrollItem>
          ))}
        </ScrollRow>
      )}
    </Section>
  );
};

export default FeaturedStays;
