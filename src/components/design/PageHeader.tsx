import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: ReactNode;
  /** Small uppercase label above the title. */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Buttons on the right (stacked under the title on phones). */
  actions?: ReactNode;
  /** Back link shown above everything. */
  back?: { to: string; label: string };
  /** Extra content under the description, e.g. StatPills or a FilterBar. */
  children?: ReactNode;
  className?: string;
}

/** The top of a page: eyebrow, serif title, description and actions. Renders the page's only <h1>. */
const PageHeader = ({ title, eyebrow, description, actions, back, children, className }: PageHeaderProps) => (
  <header className={cn("mx-auto w-full max-w-6xl px-4 pt-8 pb-6 sm:px-6 sm:pt-12", className)}>
    {back && (
      <Link
        to={back.to}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {back.label}
      </Link>
    )}
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
        )}
        <h1 className="font-display text-3xl leading-tight text-foreground sm:text-4xl md:text-5xl">{title}</h1>
        {description && (
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
    </div>
    {children && <div className="mt-6">{children}</div>}
  </header>
);

export default PageHeader;
