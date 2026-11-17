import markUrl from "@/assets/brand/mark.svg";
import { cn } from "@/lib/utils";

/**
 * The Ridgeloom mark: the burnt-orange R with mountains, traced from the
 * owner's design (2026-11-17). It's an image file, not inline SVG, so its
 * texture (a large path) stays out of the JS bundle and is cached once.
 * Size it by height (e.g. "h-9"); the width follows (about 1.3 × height).
 * Pair it with the wordmark: <span className="font-brand">ridgeloom</span>.
 */
export default function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={markUrl}
      alt=""
      aria-hidden="true"
      width={1000}
      height={761}
      decoding="async"
      className={cn("h-9 w-auto shrink-0 select-none", className)}
      draggable={false}
    />
  );
}
