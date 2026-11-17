/**
 * StateRows (P5.8): /stays on "All states" with no filters. One section per
 * state: a heading with the count, a sideways row of a few stays (see
 * lib/listings/stayRows.ts for the order) and "See all", which opens that
 * state's full list.
 */
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import type { Stay } from "@/types/stay";
import { dayKey, stateRows } from "@/lib/listings/stayRows";
import StayCard from "./StayCard";

interface Props {
  stays: Stay[];
  /** Opens a state's full list (sets ?state=). */
  onSeeAll: (state: string) => void;
}

const StateRows = ({ stays, onSeeAll }: Props) => {
  const rows = useMemo(() => stateRows(stays, dayKey()), [stays]);

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {rows.map((row) => {
        const name = row.state ?? "Other";
        const more = row.state != null && row.total > row.stays.length;
        const headingId = `stays-row-${name.replace(/\W+/g, "-").toLowerCase()}`;
        return (
          <section key={name} aria-labelledby={headingId}>
            <div className="mb-2 flex items-center justify-between gap-3 sm:mb-3 sm:items-baseline">
              <h3 id={headingId} className="font-display text-lg font-semibold text-foreground">
                {name}
                <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
                  {row.total} {row.total === 1 ? "stay" : "stays"}
                </span>
              </h3>
              {more && (
                <button
                  type="button"
                  onClick={() => onSeeAll(row.state!)}
                  className="-mr-2 inline-flex h-10 shrink-0 items-center gap-1 px-2 text-sm font-semibold text-primary hover:underline desk:mr-0 desk:h-auto desk:px-0"
                >
                  See all {row.total}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:-mx-0 sm:scroll-px-0 sm:px-0 [scrollbar-width:thin]">
              {row.stays.map((stay) => (
                <li key={stay.id} className="flex w-[min(15.5rem,68vw)] shrink-0 snap-start sm:w-[17.5rem]">
                  <StayCard stay={stay} />
                </li>
              ))}
              {more && (
                <li className="flex w-32 shrink-0 snap-start sm:w-40">
                  <button
                    type="button"
                    onClick={() => onSeeAll(row.state!)}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-4 text-center text-sm font-semibold text-foreground hover:border-foreground/30 hover:bg-muted"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </span>
                    See all {row.total}
                    <span className="text-xs font-normal text-muted-foreground">in {name}</span>
                  </button>
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
};

export default StateRows;
