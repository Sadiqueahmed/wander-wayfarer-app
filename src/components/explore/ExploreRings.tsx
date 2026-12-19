/**
 * Explore's ride rings (Explore step 2, trial B; polished in R1.52): "A day's
 * ride", "A weekend", "A long trip", each a sideways row of place cards with a
 * peek of the next one. "See all" sits in the ring's header and as a last tile
 * in the row. Desktop gets ‹ › buttons, since a mouse can't swipe.
 */
import { memo, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import ExploreRideCard from "@/components/explore/ExploreRideCard";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import type { RingGroup, RingId } from "@/lib/explore/rings";
import { cn } from "@/lib/utils";

interface Props {
  groups: RingGroup<ExplorePlace>[];
  month: number;
  onSeeAll: (ring: RingId) => void;
}

/** "19 places · 17 good now" */
const counts = (g: RingGroup<ExplorePlace>) => (
  <>
    {g.items.length} {g.items.length === 1 ? "place" : "places"}
    {g.goodNow > 0 && <span className="text-forest"> · {g.goodNow} good now</span>}
  </>
);

export const RingHeader = ({
  group,
  big = false,
  id,
  onSeeAll,
}: {
  group: RingGroup<ExplorePlace>;
  big?: boolean;
  id?: string;
  onSeeAll?: () => void;
}) => (
  <div className="mb-3 border-l-4 border-brand pl-3.5">
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className={cn("min-w-0 font-display leading-[1.1] text-foreground", big ? "text-[2rem] lg:text-[2.4rem]" : "text-[1.65rem] lg:text-[1.9rem]")}>
        {group.ring.title}
      </h2>
      {onSeeAll && (
      <button
        type="button"
        onClick={onSeeAll}
        className="inline-flex h-11 shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline"
      >
        See all {group.items.length}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
      )}
    </div>
    {/* One line on a phone: "Under 6 h · 19 places · 17 good now". */}
    <p className="mt-0.5 text-sm text-muted-foreground">
      {group.ring.hint}
      {group.ring.note && <span className="hidden lg:inline">, {group.ring.note}</span>}
      <span aria-hidden="true"> · </span>
      <span className="font-semibold text-foreground">{counts(group)}</span>
    </p>
  </div>
);

const Row = ({ group, month, start, onSeeAll }: { group: RingGroup<ExplorePlace>; month: number; start: number; onSeeAll: () => void }) => {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [group.items.length]);
  // One card's width per press.
  const step = (dir: 1 | -1) => {
    const el = ref.current;
    const card = el?.querySelector("li");
    if (el && card) el.scrollBy({ left: dir * (card.getBoundingClientRect().width + 16), behavior: "smooth" });
  };
  const arrow = "absolute top-[calc(50%-2.75rem)] z-10 hidden h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md hover:bg-muted [@media(hover:hover)]:lg:flex";
  return (
    <div className="relative">
      <ul
        ref={ref}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
        aria-label={`${group.ring.title}, ${group.items.length} places`}
      >
        {group.items.map(({ place, ride }, i) => (
          <li key={place.id} className="w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-[calc((100%-2rem)/3)]">
            <ExploreRideCard place={place} ride={ride} month={month} index={start + i} />
          </li>
        ))}
        {group.items.length > 1 && (
          <li className="flex w-[40%] shrink-0 snap-start sm:w-[24%] lg:w-[18%]">
            <button
              type="button"
              onClick={onSeeAll}
              aria-label={`See all ${group.items.length} in ${group.ring.title}`}
              className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-[1.25rem] border border-dashed border-border text-sm font-bold text-primary hover:bg-muted"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10">
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
              See all {group.items.length}
            </button>
          </li>
        )}
      </ul>
      {group.items.length > 3 && (
        <>
          <button type="button" onClick={() => step(-1)} aria-label={`Back in ${group.ring.title}`} className={cn(arrow, "-left-5", edge.start && "[@media(hover:hover)]:lg:hidden")}>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label={`More in ${group.ring.title}`} className={cn(arrow, "-right-5", edge.end && "[@media(hover:hover)]:lg:hidden")}>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
};

const ExploreRings = ({ groups, month, onSeeAll }: Props) => {
  let start = 0;
  return (
    <div className="flex flex-col gap-7">
      {groups.map((g) => {
        const first = start;
        start += g.items.length;
        const seeAll = () => onSeeAll(g.ring.id);
        return (
          <section key={g.ring.id} aria-labelledby={`ring-${g.ring.id}`} data-testid={`ring-${g.ring.id}`}>
            <RingHeader group={g} id={`ring-${g.ring.id}`} onSeeAll={g.items.length > 1 ? seeAll : undefined} />
            <Row group={g} month={month} start={first} onSeeAll={seeAll} />
          </section>
        );
      })}
    </div>
  );
};

// Memo: the phone sheet coming to rest re-renders Explore, and the rings (every photo card) needn't follow.
export default memo(ExploreRings);
