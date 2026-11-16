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
  className?: string;
}

const actionClass =
  "inline-flex h-10 items-center gap-1.5 rounded-lg bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-85";

/** A warm, honest placeholder for a section with no real data yet. Never fill the gap with fake content. */
const EmptyState = ({ icon: Icon, title, description, action, className }: EmptyStateProps) => (
  <div className={cn("rounded-xl border border-dashed border-border bg-card px-5 py-8 text-center sm:px-6 sm:py-10", className)}>
    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
      <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
    </div>
    <h3 className="mb-1.5 text-base font-semibold text-foreground">{title}</h3>
    {description && <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>}
    {action && (
      <div className="mt-5">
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
);

export default EmptyState;
