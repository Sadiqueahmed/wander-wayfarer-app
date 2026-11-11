import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-4 w-4 border-2",
  md: "h-6 w-6 border-[2.5px]",
  lg: "h-9 w-9 border-[3px]",
} as const;

interface SpinnerProps {
  size?: keyof typeof SIZES;
  /** Read by screen readers; also shown under the ring when `showLabel` is set. */
  label?: string;
  showLabel?: boolean;
  className?: string;
}

/**
 * The one loading ring for page and section loads: a muted track with an
 * amber arc. Buttons keep their own inline icon spinners.
 */
export function Spinner({ size = "md", label = "Loading…", showLabel = false, className }: SpinnerProps) {
  return (
    <span role="status" className={cn("inline-flex flex-col items-center gap-3", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "block animate-spin rounded-full border-muted border-t-primary [animation-duration:0.8s] motion-reduce:[animation-duration:2.4s]",
          SIZES[size],
        )}
      />
      {showLabel ? <span className="text-sm text-muted-foreground">{label}</span> : <span className="sr-only">{label}</span>}
    </span>
  );
}

/** A centred spinner that fills the page area, for route guards and whole-page loads. */
export function PageLoader({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex min-h-[60vh] w-full items-center justify-center", className)} aria-busy="true">
      <Spinner size="lg" label={label} showLabel />
    </div>
  );
}

/** A spinner with a short label for a section of a page (a list, a panel). */
export function SectionLoader({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex w-full items-center justify-center py-10", className)} aria-busy="true">
      <Spinner size="md" label={label} showLabel />
    </div>
  );
}
