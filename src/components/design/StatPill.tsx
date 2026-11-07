import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatTone = "default" | "amber" | "forest" | "river" | "clay" | "danger";

export interface StatPillProps {
  value: ReactNode;
  label: ReactNode;
  icon?: ElementType;
  tone?: StatTone;
  size?: "sm" | "md";
  className?: string;
}

const ICON_TONES: Record<StatTone, string> = {
  default: "bg-muted text-foreground",
  amber: "bg-primary/10 text-primary",
  forest: "bg-forest/10 text-forest",
  river: "bg-river/10 text-river",
  clay: "bg-clay/10 text-clay",
  danger: "bg-danger/10 text-danger",
};

/** One figure with a label, e.g. "4 days", "312 km". Figures use tabular numbers. */
const StatPill = ({ value, label, icon: Icon, tone = "default", size = "md", className }: StatPillProps) => (
  <div
    className={cn(
      "inline-flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card",
      size === "sm" ? "px-2.5 py-1.5" : "px-3.5 py-2.5",
      className,
    )}
  >
    {Icon && (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg",
          size === "sm" ? "h-6 w-6" : "h-8 w-8",
          ICON_TONES[tone],
        )}
      >
        <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
      </span>
    )}
    <span className="min-w-0">
      <span className={cn("block font-semibold tabular-nums leading-tight text-foreground", size === "sm" ? "text-sm" : "text-base")}>
        {value}
      </span>
      <span className="block truncate text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
    </span>
  </div>
);

export default StatPill;
