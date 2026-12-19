/**
 * State, type, month and rider filters (P3 layout pass; the state joined in
 * Explore step 2, so the page top stays calm): one "Filters" button opens this
 * sheet instead of rows of chips and selects on the page.
 */
import { Bike } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { chipClass } from "@/components/stays/stayDisplay";
import { MONTHS } from "@/lib/places";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  /** Only states with places, each with its count. */
  states: readonly { value: string; label: string; count: number }[];
  state: string | null;
  onState: (state: string | null) => void;
  onOpenChange: (open: boolean) => void;
  types: readonly { value: string; label: string }[];
  type: string | null;
  onType: (type: string | null) => void;
  /** 0 = January. */
  month: number | null;
  thisMonth: number;
  onMonth: (month: number | null) => void;
  rider: boolean;
  onRider: (on: boolean) => void;
  resultCount: number;
  onClear: () => void;
}

const ExploreFilterSheet = ({
  open,
  onOpenChange,
  states,
  state,
  onState,
  types,
  type,
  onType,
  month,
  thisMonth,
  onMonth,
  rider,
  onRider,
  resultCount,
  onClear,
}: Props) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto rounded-t-3xl lg:mx-auto lg:max-w-xl bg-background px-4 pb-6 pt-5 backdrop-blur-none">
      <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
      <SheetTitle className="text-lg">Filters</SheetTitle>
      <SheetDescription className="sr-only">State, type of place, month and rider-friendly roads</SheetDescription>

      {states.length > 0 && (
        <section className="mt-5" aria-labelledby="filter-state">
          <h3 id="filter-state" className="mb-2 text-sm font-semibold text-foreground">
            State
          </h3>
          <div className="flex flex-wrap gap-2">
            {states.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={state === s.value}
                onClick={() => onState(state === s.value ? null : s.value)}
                className={chipClass(state === s.value)}
              >
                {s.label}
                <span className="text-xs opacity-70">{s.count}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {types.length > 0 && (
        <section className="mt-5" aria-labelledby="filter-type">
          <h3 id="filter-type" className="mb-2 text-sm font-semibold text-foreground">
            Type of place
          </h3>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => onType(type === t.value ? null : t.value)}
                className={chipClass(type === t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5" aria-labelledby="filter-month">
        <h3 id="filter-month" className="mb-2 text-sm font-semibold text-foreground">
          Good to visit in
        </h3>
        <div className="grid grid-cols-4 gap-2">
          {MONTHS.map((m, i) => {
            const active = month === i;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => onMonth(active ? null : i)}
                className={cn(chipClass(active), "relative justify-center px-0")}
              >
                {m}
                {i === thisMonth && (
                  <span
                    className={cn("absolute bottom-1 h-1 w-1 rounded-full", active ? "bg-secondary-foreground" : "bg-primary")}
                    aria-label="this month"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-5">
        <button type="button" aria-pressed={rider} onClick={() => onRider(!rider)} className={chipClass(rider)}>
          <Bike className="h-3.5 w-3.5" aria-hidden="true" />
          Rider-friendly roads
        </button>
      </section>

      <div className="mt-6 flex gap-3">
        <Button variant="outline" className="h-12 flex-1 rounded-xl" onClick={onClear}>
          Clear
        </Button>
        <Button className="h-12 flex-[2] rounded-xl" onClick={() => onOpenChange(false)}>
          Show {resultCount} {resultCount === 1 ? "place" : "places"}
        </Button>
      </div>
    </SheetContent>
  </Sheet>
);

export default ExploreFilterSheet;
