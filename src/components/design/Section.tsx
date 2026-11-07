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
  width?: "default" | "narrow" | "full";
  children?: ReactNode;
  className?: string;
}

const TONES: Record<SectionTone, string> = {
  default: "bg-background text-foreground",
  muted: "bg-muted text-foreground",
  inverse: "bg-espresso text-paper",
};

const WIDTHS = { default: "max-w-6xl", narrow: "max-w-3xl", full: "max-w-none" };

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
  children,
  className,
}: SectionProps) => {
  const headingId = id && title ? `${id}-title` : undefined;
  const inverse = tone === "inverse";
  return (
    <section id={id} aria-labelledby={headingId} className={cn("py-12 sm:py-16", TONES[tone], className)}>
      <div className={cn("mx-auto w-full px-4 sm:px-6", WIDTHS[width])}>
        {(title || eyebrow || link || action) && (
          <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              {eyebrow && (
                <p
                  className={cn(
                    "mb-2 text-[11px] font-semibold uppercase tracking-[0.2em]",
                    inverse ? "text-amber-500" : "text-primary",
                  )}
                >
                  {eyebrow}
                </p>
              )}
              {title && (
                <h2 id={headingId} className="font-display text-2xl leading-tight sm:text-3xl">
                  {title}
                </h2>
              )}
              {description && (
                <p className={cn("mt-2 max-w-2xl text-sm leading-relaxed sm:text-base", inverse ? "text-paper/70" : "text-muted-foreground")}>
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
                      "inline-flex items-center gap-1 text-sm font-medium hover:underline underline-offset-4",
                      inverse ? "text-amber-500" : "text-primary",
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
