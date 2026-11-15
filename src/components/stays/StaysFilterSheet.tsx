/**
 * Kind of stay and amenities on phones (P5.8): one "Filters" button opens this
 * sheet instead of three rows of wrapping chips on the page.
 */
import type { ElementType } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { AMENITIES, AMENITY_LABELS, STAY_KIND_LABELS, type Amenity, type StayKind } from "@/lib/listings/stays";
import { STAY_LISTING_TYPES } from "@/types/stay";
import { cn } from "@/lib/utils";
import { chipClass } from "./stayDisplay";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: StayKind | null;
  kindCounts: Record<StayKind, number>;
  kindIcons: Record<StayKind, ElementType>;
  onKind: (kind: StayKind | null) => void;
  amenities: Amenity[];
  amenityIcons: Record<Amenity, ElementType>;
  onToggleAmenity: (a: Amenity) => void;
  resultCount: number;
  onClear: () => void;
}

const StaysFilterSheet = ({
  open,
  onOpenChange,
  kind,
  kindCounts,
  kindIcons,
  onKind,
  amenities,
  amenityIcons,
  onToggleAmenity,
  resultCount,
  onClear,
}: Props) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="bottom" className="rounded-t-3xl bg-background px-4 pb-6 pt-5 backdrop-blur-none">
      <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
      <SheetTitle className="text-lg">Filters</SheetTitle>
      <SheetDescription className="sr-only">Kind of stay and amenities</SheetDescription>

      <section className="mt-5" aria-labelledby="filter-kind">
        <h3 id="filter-kind" className="mb-2 text-sm font-semibold text-foreground">
          Kind of stay
        </h3>
        <div className="flex flex-wrap gap-2">
          {STAY_LISTING_TYPES.map((k) => {
            const Icon = kindIcons[k];
            const active = kind === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={active}
                disabled={kindCounts[k] === 0 && !active}
                onClick={() => onKind(active ? null : k)}
                className={chipClass(active)}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {STAY_KIND_LABELS[k]}
                <span className={cn("tabular-nums text-xs", active ? "text-secondary-foreground/70" : "text-muted-foreground")}>
                  {kindCounts[k]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-5" aria-labelledby="filter-amenities">
        <h3 id="filter-amenities" className="mb-2 text-sm font-semibold text-foreground">
          Must have
        </h3>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => {
            const Icon = amenityIcons[a];
            const on = amenities.includes(a);
            return (
              <button key={a} type="button" aria-pressed={on} onClick={() => onToggleAmenity(a)} className={chipClass(on)}>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {AMENITY_LABELS[a]}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Only stays whose host told us. Most listings haven't said yet.</p>
      </section>

      <div className="mt-6 flex gap-3">
        <Button variant="outline" className="h-12 flex-1 rounded-xl" onClick={onClear}>
          Clear
        </Button>
        <Button className="h-12 flex-[2] rounded-xl" onClick={() => onOpenChange(false)}>
          Show {resultCount} {resultCount === 1 ? "stay" : "stays"}
        </Button>
      </div>
    </SheetContent>
  </Sheet>
);

export default StaysFilterSheet;
