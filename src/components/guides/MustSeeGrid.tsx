import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { PlaceCard } from "@/components/design";
import { creditAt, realImages } from "@/data/placePhotos";
import type { MustSee } from "@/data/stateGuides";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { placePath, placeTypeLabel } from "@/lib/places";

const placeImage = (p: ExplorePlace) => {
  const src = realImages(p.images)[0];
  if (!src) return null;
  return { src, alt: p.name, credit: creditAt(p.image_credits, (p.images ?? []).indexOf(src)) };
};

/**
 * Hand-picked places: a PlaceCard when the place is on TripWeave, otherwise a
 * plain card offering to add it.
 */
const MustSeeGrid = ({ items, bySlug }: { items: MustSee[]; bySlug: Map<string, ExplorePlace> }) => (
  <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {items.map((m) => {
      const p = m.slug ? bySlug.get(m.slug) : undefined;
      return (
        <li key={m.name} className="flex">
          {p ? (
            <PlaceCard
              className="w-full"
              name={p.name}
              region={p.location ?? p.state}
              kind={placeTypeLabel(p.category)}
              season={p.best_time ?? undefined}
              description={m.note}
              image={placeImage(p)}
              trust={p.verification === "community" ? "community" : undefined}
              to={placePath(p)}
            />
          ) : (
            <div className="flex w-full flex-col rounded-2xl border border-dashed border-border bg-card p-5">
              <h3 className="font-display text-lg text-foreground">{m.name}</h3>
              <p className="mt-1 flex-1 text-sm text-muted-foreground">{m.note}</p>
              {!m.slug && (
                <Link
                  to={`/explore/add?name=${encodeURIComponent(m.name)}`}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Not on TripWeave yet. Add it
                </Link>
              )}
            </div>
          )}
        </li>
      );
    })}
  </ul>
);

export default MustSeeGrid;
