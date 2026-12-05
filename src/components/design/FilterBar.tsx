import type { ElementType, ReactNode } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { nonEmptyOptions } from "@/lib/filterOptions";

export interface FilterOption {
  value: string;
  label: string;
  icon?: ElementType;
  count?: number;
}

interface BaseProps {
  /** Accessible name for the chip group, e.g. "Filter by state". */
  label: string;
  options: FilterOption[];
  search?: { value: string; onChange: (value: string) => void; placeholder?: string };
  /** Right-hand slot, e.g. a sort select or a map/list toggle. */
  trailing?: ReactNode;
  /** Left of the chips, e.g. a "Filters" button (P5.8). */
  leading?: ReactNode;
  /** On phones, put `trailing` beside the search box instead of on its own line below the chips (desktop unchanged). */
  trailingBesideSearch?: boolean;
  /** Hide options with a count of 0 (kept when selected), so no chip leads to an empty list. */
  hideEmpty?: boolean;
  className?: string;
}

interface SingleProps extends BaseProps {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
}

interface MultiProps extends BaseProps {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

export type FilterBarProps = SingleProps | MultiProps;

/** A search box plus a row of filter chips that scrolls sideways on phones instead of wrapping. */
const FilterBar = (props: FilterBarProps) => {
  const { label, search, trailing, leading, hideEmpty, trailingBesideSearch, className } = props;
  const isActive = (v: string) => (props.multiple ? props.value.includes(v) : props.value === v);
  const toggle = (v: string) => {
    if (props.multiple) {
      props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    } else {
      (props as SingleProps).onChange(v);
    }
  };

  const options = hideEmpty ? nonEmptyOptions(props.options, isActive) : props.options;
  const pairTrailing = !!(trailingBesideSearch && search && trailing);
  const trailingNode = trailing && (
    <div className={cn("flex shrink-0 items-center gap-2", pairTrailing && "sm:order-last")}>{trailing}</div>
  );

  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3", className)}>
      {/* sm:contents drops this phone row on desktop, so its children rejoin the outer row. */}
      <div className={pairTrailing ? "flex gap-2 sm:contents" : "contents"}>
      {search && (
        <div className={cn("relative sm:w-64 sm:shrink-0", pairTrailing && "min-w-0 flex-1 sm:flex-none")}>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            placeholder={search.placeholder ?? "Search"}
            aria-label={search.placeholder ?? "Search"}
            className="h-10 w-full rounded-full border border-input bg-card pl-9 pr-9 text-base text-foreground desk:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          {search.value && (
            <button
              type="button"
              onClick={() => search.onChange("")}
              className="absolute right-0 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
      {pairTrailing && trailingNode}
      </div>
      {/* Phones: the row scrolls sideways and fades at the right edge (R1.31 rule 1). */}
      <div role="group" aria-label={label} className="scroll-x no-scrollbar -mx-4 flex min-w-0 flex-1 gap-2 px-4 pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] sm:mx-0 sm:px-0 sm:[mask-image:none]">
        {leading}
        {options.map(({ value, label: text, icon: Icon, count }) => {
          const active = isActive(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(value)}
              className={cn(
                "inline-flex h-10 desk:h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
                active
                  ? "border-secondary bg-secondary text-secondary-foreground"
                  : "border-border bg-card text-foreground hover:border-foreground/30",
              )}
            >
              {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
              {text}
              {count != null && (
                <span className={cn("tabular-nums text-xs", active ? "text-secondary-foreground/70" : "text-muted-foreground")}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {!pairTrailing && trailingNode}
    </div>
  );
};

export default FilterBar;
