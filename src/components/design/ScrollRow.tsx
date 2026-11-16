import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A row of cards that scrolls sideways on phones and becomes a grid from `sm`
 * up (docs/sizing.md). Each card is min(15.5rem, 68vw) wide on phones, so the
 * next one peeks in, which says "swipe" without a hint. Pass the grid columns
 * for larger screens in `className`, e.g. "sm:grid-cols-2 lg:grid-cols-3".
 */
export const ScrollRow = ({ children, label, className }: { children: ReactNode; label?: string; className?: string }) => (
  <ul
    aria-label={label}
    className={cn(
      "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 no-scrollbar",
      "sm:mx-0 sm:grid sm:snap-none sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0",
      className,
    )}
  >
    {children}
  </ul>
);

/** One card in a ScrollRow; the card inside fills it. */
export const ScrollItem = ({ children, className }: { children: ReactNode; className?: string }) => (
  <li className={cn("flex w-[min(15.5rem,68vw)] shrink-0 snap-start sm:w-auto [&>*]:w-full", className)}>{children}</li>
);

export default ScrollRow;
