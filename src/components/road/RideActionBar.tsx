/**
 * The Ride tool screens' thumb bar (R1.59b). A screen's one main action sits
 * at the bottom, where a thumb reaches with the phone in one hand, in place of
 * the tab bar (the same rule as the place, stay and trip screens). The content
 * scrolls above it; `RIDE_BAR_SPACE` keeps its end clear of the bar.
 *
 * `RideSegments` is the screen's switch between its parts (the trip screen's
 * segmented look), so a long screen becomes two or three short ones.
 */
import type { ReactNode } from "react";
import { useAppChrome } from "@/lib/native/appChrome";
import { cn } from "@/lib/utils";

/** Bottom padding for a screen's content so its end scrolls clear of the bar. */
export const RIDE_BAR_SPACE = "pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]";

const HIDE_TABS = { hideTabs: true };

export const RideActionBar = ({ children, testId = "ride-action-bar" }: { children: ReactNode; testId?: string }) => {
  useAppChrome(HIDE_TABS);
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-border bg-background px-4 pt-3 pb-[max(env(safe-area-inset-bottom,0px),0.75rem)]"
      data-testid={testId}
    >
      {children}
    </div>
  );
};

export interface Segment<T extends string> {
  id: T;
  label: string;
}

export function RideSegments<T extends string>({
  label,
  segments,
  value,
  onChange,
  className,
}: {
  label: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-1 rounded-[14px] bg-card p-1", className)}>
      {segments.map((s) => (
        <button
          key={s.id}
          type="button"
          role="tab"
          aria-selected={value === s.id}
          onClick={() => onChange(s.id)}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-[10px] px-1 text-sm transition-colors",
            value === s.id ? "bg-foreground font-bold text-background" : "font-semibold text-muted-foreground active:bg-muted",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
