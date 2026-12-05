import type { ElementType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export interface EmptyStateAction {
  label: string;
  to?: string;
  onClick?: () => void;
}

export interface EmptyStateProps {
  icon: ElementType;
  title: string;
  description?: ReactNode;
  /** Usually an invitation to contribute ("Add the first place"). */
  action?: EmptyStateAction;
  /**
   * Phones only: a short row (small icon left, text and a small button right)
   * instead of the tall centred card, for panels on busy pages like Home.
   * From `sm` up it looks the same as the default.
   */
  compact?: boolean;
  className?: string;
}

/** A warm, honest placeholder for a section with no real data yet. Never fill the gap with fake content. */
const EmptyState = ({ icon: Icon, title, description, action, compact = false, className }: EmptyStateProps) => {
  const actionClass = cn(
    "inline-flex items-center gap-1.5 rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90",
    compact ? "h-10 px-3 sm:px-4" : "h-10 px-4",
  );
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-border bg-card",
        compact
          ? "flex items-start gap-3 border-solid p-4 text-left sm:block sm:border-dashed sm:px-6 sm:py-10 sm:text-center"
          : "px-5 py-8 text-center sm:px-6 sm:py-10",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center justify-center rounded-full bg-primary/10",
          compact ? "h-9 w-9 shrink-0 sm:mx-auto sm:mb-4 sm:h-12 sm:w-12" : "mx-auto mb-4 h-12 w-12",
        )}
      >
        <Icon className={cn("text-primary", compact ? "h-4 w-4 sm:h-5 sm:w-5" : "h-5 w-5")} aria-hidden="true" />
      </div>
      <div className={compact ? "min-w-0 flex-1" : undefined}>
        <h3 className={cn("font-semibold text-foreground", compact ? "text-sm sm:mb-1.5 sm:text-base" : "mb-1.5 text-base")}>{title}</h3>
        {description && (
          <p
            className={cn(
              "text-sm text-muted-foreground",
              compact ? "mt-0.5 sm:mx-auto sm:mt-0 sm:max-w-sm sm:leading-relaxed" : "mx-auto max-w-sm leading-relaxed",
            )}
          >
            {description}
          </p>
        )}
        {action && (
          <div className={compact ? "mt-3 sm:mt-5" : "mt-5"}>
            {action.to ? (
              <Link to={action.to} className={actionClass}>
                {action.label}
              </Link>
            ) : (
              <button type="button" onClick={action.onClick} className={actionClass}>
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default EmptyState;
