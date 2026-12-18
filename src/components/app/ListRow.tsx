/**
 * App list rows (P11.8 A2b, the 18-me mockup): rows grouped in one rounded card
 * with hairlines between them. Each row has an icon tile, a title, an optional
 * line under it, and a badge or a chevron on the right. 56 px tall at least.
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A titled group of rows in one card. */
export const ListGroup = ({ title, children, className }: { title?: string; children: ReactNode; className?: string }) => (
  <section className={className}>
    {title && <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>}
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{children}</ul>
  </section>
);

export interface ListRowProps {
  label: string;
  /** A short line under the label. */
  hint?: string;
  icon?: LucideIcon;
  /** Red icon, for safety rows such as emergency contacts. */
  danger?: boolean;
  /** A count on the right, e.g. unread messages. */
  badge?: number;
  /** A short amber note on the right instead of the chevron, e.g. "1 to apply". */
  tag?: string;
  to?: string;
  onClick?: () => void;
}

export const ListRow = ({ label, hint, icon: Icon, danger, badge, tag, to, onClick }: ListRowProps) => {
  const body = (
    <>
      {Icon && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
          <Icon className={cn("h-5 w-5", danger ? "text-danger" : "text-primary")} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{label}</span>
        {hint && <span className="line-clamp-2 text-sm text-muted-foreground">{hint}</span>}
      </span>
      {tag ? (
        <span className="shrink-0 rounded-full bg-primary/15 px-2.5 text-xs font-bold leading-6 text-primary">{tag}</span>
      ) : badge ? (
        <span className="min-w-6 rounded-full bg-primary/15 px-2 text-center text-xs font-bold leading-6 text-primary">
          {badge > 99 ? "99+" : badge}
          <span className="sr-only"> unread</span>
        </span>
      ) : (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden="true" />
      )}
    </>
  );
  const cls = "flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-muted";
  return (
    <li>
      {to ? (
        <Link to={to} onClick={onClick} className={cls}>
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={cls}>
          {body}
        </button>
      )}
    </li>
  );
};
