import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type SectionTone = "default" | "muted" | "inverse";

export interface SectionProps {
  /** Anchor id; also links the heading to the section for screen readers. */
  id?: string;
  title?: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** "See all" style link on the right of the heading. */
  link?: { to: string; label: string };
  /** Any other heading-row content (buttons, toggles). */
  action?: ReactNode;
  /** default = page background, muted = soft paper band, inverse = espresso band. */
  tone?: SectionTone;
  /** Narrow keeps long-form text readable. */
  width?: "default" | "narrow" | "full" | "bare";
  /**
   * Phones only: just the title with the link on its right; the eyebrow and
   * description show from `sm` up. For browse rows such as Home's (docs/sizing.md).
   */
  compactHeader?: boolean;
  children?: ReactNode;
  className?: string;
}

const TONES: Record<SectionTone, string> = {
  default: "bg-background text-foreground",
  muted: "bg-muted text-foreground",
  inverse: "bg-espresso text-paper",
};

// "bare": no width or side padding of its own, for a section placed inside another layout's column.
// R1.62: default fills the window like every page; narrow is a reading column for text, centred.
const WIDTHS = { default: "", narrow: "[&>*]:max-w-3xl", full: "", bare: "!px-0" };

/** A page band with an optional heading row. Headings are <h2>. */
const Section = ({
  id,
  title,
  eyebrow,
  description,
  link,
  action,
  tone = "default",
  width = "default",
  compactHeader = false,
  children,
  className,
}: SectionProps) => {
  const headingId = id && title ? `${id}-title` : undefined;
  const inverse = tone === "inverse";
  return (
    <section id={id} aria-labelledby={headingId} className={cn("py-8 sm:py-16", TONES[tone], className)}>
      <div className={cn("page-wrap", WIDTHS[width])}>
        {(title || eyebrow || link || action) && (
          <div className={cn("mb-4 flex gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between", compactHeader ? "flex-row items-center justify-between" : "flex-col")}>
            <div className="min-w-0">
              {eyebrow && (
                <p
                  className={cn(
                    "mb-2 text-xs font-semibold uppercase tracking-[0.2em]",
                    inverse ? "text-primary" : "text-primary",
                    compactHeader && "hidden sm:block",
                  )}
                >
                  {eyebrow}
                </p>
              )}
              {title && (
                <h2 id={headingId} className="font-display text-xl leading-tight sm:text-3xl">
                  {title}
                </h2>
              )}
              {description && (
                <p className={cn("mt-2 max-w-2xl text-sm leading-relaxed sm:text-base", inverse ? "text-paper/70" : "text-muted-foreground", compactHeader && "hidden sm:block")}>
                  {description}
                </p>
              )}
            </div>
            {(link || action) && (
              <div className="flex shrink-0 items-center gap-3">
                {action}
                {link && (
                  <Link
                    to={link.to}
                    className={cn(
                      "-mr-2 inline-flex h-10 items-center gap-1 px-2 text-sm font-medium hover:underline underline-offset-4 desk:mr-0 desk:h-auto desk:px-0",
                      inverse ? "text-primary" : "text-primary",
                    )}
                  >
                    {link.label}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
        {children}
      </div>
    </section>
  );
};

export default Section;
