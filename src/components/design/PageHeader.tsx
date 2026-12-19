import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";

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
  /**
   * Phone layout for list pages (P5.8): no eyebrow, a short title and a one-line
   * summary, so the content starts on the first screen. In the app the title is
   * already in the app bar, so it's only for screen readers there.
   */
  compact?: { title?: ReactNode; summary?: ReactNode };
  /**
   * In the app (R1.61b), one title per screen: the eyebrow and the back link go
   * (the app bar has the back arrow) and so does the h1, which the bar shows.
   * A page about one thing (a festival, a club, a state) keeps its big name and
   * description, because they are the content: pass `entity`.
   */
  entity?: boolean;
  /** One short line shown in the app instead of the hidden description. */
  appNote?: ReactNode;
  className?: string;
}

/** The top of a page: eyebrow, serif title, description and actions. Renders the page's only <h1>. */
const PageHeader = ({ title, eyebrow: webEyebrow, description: webDescription, actions, back: webBack, children, compact, entity, appNote, className }: PageHeaderProps) => {
  const app = isNative();
  // The app's rule (R1.61b): no eyebrow or in-page back link; the bar has the title.
  const eyebrow = app ? undefined : webEyebrow;
  const back = app ? undefined : webBack;
  const description = app && !entity ? appNote : webDescription;
  const barTitled = app && !entity && !compact;
  return (
    <header className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 sm:pb-6 sm:pt-12", compact ? "pb-4 pt-3" : barTitled ? "pb-3 pt-1" : "pb-6 pt-6", className)}>
      {back && (
        <Link
          to={back.to}
          className="-my-2 mb-2 inline-flex min-h-10 items-center gap-1.5 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className={cn("mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary", compact && "hidden sm:block")}>
              {eyebrow}
            </p>
          )}
          {compact ? (
            <h1
              className={cn(
                "font-display leading-tight text-foreground sm:text-4xl md:text-5xl",
                app ? "sr-only sm:not-sr-only" : "text-2xl",
              )}
            >
              <span className="sm:hidden">{compact.title ?? title}</span>
              <span className="hidden sm:inline">{title}</span>
            </h1>
          ) : (
            <h1 className={cn("font-display text-2xl leading-tight text-foreground sm:text-4xl md:text-5xl", barTitled && "sr-only")}>{title}</h1>
          )}
          {description && (
            <p className={cn("max-w-2xl text-base leading-relaxed text-muted-foreground", barTitled ? "mt-0 text-sm" : "mt-3", compact && "hidden sm:block")}>
              {description}
            </p>
          )}
          {compact?.summary && (
            <p className={cn("text-sm text-muted-foreground sm:hidden", app ? "mt-0" : "mt-1")}>{compact.summary}</p>
          )}
        </div>
        {actions && <div className={cn("flex-wrap items-center gap-2 sm:shrink-0", compact ? "hidden sm:flex" : "flex")}>{actions}</div>}
      </div>
      {children && <div className={compact ? "mt-3 sm:mt-6" : "mt-4 sm:mt-6"}>{children}</div>}
    </header>
  );
};

export default PageHeader;
