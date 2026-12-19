/**
 * Explore's ride rings (Explore step 2, trial B): "A day's ride", "A weekend",
 * "A long trip", each a sideways row of place cards with a peek of the next
 * one, and "See all" for the whole ring as a list.
 */
import { ArrowRight } from "lucide-react";
import ExploreRideCard from "@/components/explore/ExploreRideCard";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import type { RingGroup, RingId } from "@/lib/explore/rings";
import { cn } from "@/lib/utils";

interface Props {
  groups: RingGroup<ExplorePlace>[];
  month: number;
  onSeeAll: (ring: RingId) => void;
}

export const RingHeader = ({ group, big = false, id }: { group: RingGroup<ExplorePlace>; big?: boolean; id?: string }) => (
  <div className="mb-3.5 flex items-end justify-between gap-3 border-l-4 border-brand pl-3.5">
    <div className="min-w-0">
      <h2 id={id} className={cn("font-display leading-[1.1] text-foreground", big ? "text-[2rem] lg:text-[2.4rem]" : "text-[1.65rem] lg:text-[1.9rem]")}>
        {group.ring.title}
      </h2>
      <p className="text-sm text-muted-foreground">{group.ring.hint}</p>
    </div>
    <p className="shrink-0 text-right text-sm font-bold tabular-nums text-foreground">
      {group.items.length} {group.items.length === 1 ? "place" : "places"}
      {group.goodNow > 0 && <span className="block text-xs font-semibold text-forest">{group.goodNow} good now</span>}
    </p>
  </div>
);

const ExploreRings = ({ groups, month, onSeeAll }: Props) => {
  let index = 0;
  return (
    <div className="flex flex-col gap-9">
      {groups.map((g) => (
        <section key={g.ring.id} aria-labelledby={`ring-${g.ring.id}`} data-testid={`ring-${g.ring.id}`}>
          <RingHeader group={g} id={`ring-${g.ring.id}`} />
          <ul
            className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0"
            aria-label={`${g.ring.title}, ${g.items.length} places`}
          >
            {g.items.map(({ place, ride }) => (
              <li key={place.id} className="w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-[calc((100%-2rem)/3)]">
                <ExploreRideCard place={place} ride={ride} month={month} index={index++} />
              </li>
            ))}
          </ul>
          {g.items.length > 1 && (
            <button
              type="button"
              onClick={() => onSeeAll(g.ring.id)}
              className="mt-1 inline-flex h-11 items-center gap-1.5 text-sm font-bold text-primary hover:underline"
            >
              See all {g.items.length}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </section>
      ))}
    </div>
  );
};

export default ExploreRings;
