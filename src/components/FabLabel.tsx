/**
 * The label of a floating button (Share a tip, Ask the guide). Spelled out at
 * the top of the page so riders learn what the button is; once they scroll, it
 * tucks away and the button becomes a round icon that no longer covers content.
 * Hover or keyboard focus on the button (`group`) shows it again. Phones are
 * always icon-only. The button itself must carry an aria-label.
 */
import { useScrolledPast } from "@/hooks/useScrolledPast";
import { cn } from "@/lib/utils";

const TUCK_AFTER_PX = 120;

const FabLabel = ({ children, className }: { children: string; className?: string }) => {
  const tucked = useScrolledPast(TUCK_AFTER_PX);
  return (
    <span
      aria-hidden="true"
      data-tucked={tucked || undefined}
      className={cn(
        "hidden overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200 ease-out motion-reduce:transition-none sm:inline-block",
        tucked
          ? "max-w-0 opacity-0 group-hover:max-w-[10rem] group-hover:opacity-100 group-focus-visible:max-w-[10rem] group-focus-visible:opacity-100"
          : "max-w-[10rem] opacity-100",
      )}
    >
      <span className={cn("block text-sm font-medium", className)}>{children}</span>
    </span>
  );
};

export default FabLabel;
