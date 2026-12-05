/**
 * Pick the states on your trip from a tile map (R1.39). One tile per state,
 * placed roughly where the state sits, coloured by what it needs for this
 * traveller. Stylised on purpose: no state borders to get wrong, and big
 * tap targets on a phone.
 */
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { PERMIT_STATES, permitsFor, type Traveller } from "@/data/permits";
import { cn } from "@/lib/utils";
import { NEED_LABEL, NEED_SHORT, NEED_SOLID, NEED_SWATCH, NEED_TEXT, NEED_TINT, shortPermitName } from "./needs";

/** Grid cell per state on a 4-column grid: Sikkim far west, Arunachal top right, Tripura and Mizoram bottom. */
const PLACE: Record<string, CSSProperties> = {
  Sikkim: { gridColumn: "1", gridRow: "1" },
  "Arunachal Pradesh": { gridColumn: "3 / span 2", gridRow: "1" },
  Assam: { gridColumn: "1 / span 3", gridRow: "2" },
  Nagaland: { gridColumn: "4", gridRow: "2" },
  Meghalaya: { gridColumn: "1 / span 2", gridRow: "3" },
  Manipur: { gridColumn: "4", gridRow: "3" },
  Tripura: { gridColumn: "3", gridRow: "4" },
  Mizoram: { gridColumn: "4", gridRow: "4" },
};

interface Props {
  traveller: Traveller;
  picked: string[];
  onToggle: (state: string) => void;
}

const StatePickerMap = ({ traveller, picked, onToggle }: Props) => {
  const needs = permitsFor(PERMIT_STATES, traveller);

  return (
    <div>
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5" style={{ gridAutoRows: "minmax(4rem, auto)" }}>
        {needs.map(({ guide, need }) => {
          const on = picked.includes(guide.state);
          const label = traveller === "foreign" && need !== "none" ? (shortPermitName(guide.state, traveller) ?? NEED_SHORT[need]) : NEED_SHORT[need];
          return (
            <button
              key={guide.state}
              type="button"
              aria-pressed={on}
              aria-label={`${guide.state}, ${need === "none" ? NEED_LABEL.none.toLowerCase() : traveller === "foreign" ? `${label} needed` : NEED_LABEL[need].toLowerCase()}`}
              onClick={() => onToggle(guide.state)}
              style={PLACE[guide.state]}
              className={cn(
                "flex min-w-0 flex-col items-start justify-end rounded-xl p-2 text-left transition-[color,background-color,box-shadow,transform] duration-150 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none sm:p-3",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                on ? cn(NEED_SOLID[need], "shadow-sm") : cn(NEED_TINT[need], "text-foreground ring-1 ring-inset ring-foreground/5 hover:brightness-95"),
              )}
            >
              {on && (
                <span aria-hidden="true" className="mb-auto flex h-5 w-5 items-center justify-center self-end rounded-full bg-card text-foreground">
                  <Check className="h-3 w-3" strokeWidth={3.5} />
                </span>
              )}
              <span className="mt-1 text-[13px] font-semibold leading-tight sm:text-[15px]">{guide.state}</span>
              <span className={cn("text-xs leading-tight", !on && NEED_TEXT[need])}>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {(["permit", "areas", "none"] as const).map((n) => (
          <span key={n} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("h-2.5 w-2.5 rounded-[3px]", NEED_SWATCH[n])} />
            {NEED_SHORT[n]}
          </span>
        ))}
        <span className="sm:ml-auto">
          Planning a route? The{" "}
          <Link to="/plan" className="text-primary underline underline-offset-2">
            trip planner
          </Link>{" "}
          picks these for you.
        </span>
      </div>
    </div>
  );
};

export default StatePickerMap;
