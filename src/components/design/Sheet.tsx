import type { ReactNode } from "react";
import {
  Sheet as SheetRoot,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Sticky action row at the bottom (e.g. Apply / Cancel). */
  footer?: ReactNode;
  /** "auto" = bottom sheet on phones, side panel from 768px. */
  side?: "auto" | "bottom" | "right";
  /**
   * Content only: no handle, header (the title stays for screen readers), padding or corner X.
   * For a card that fills the sheet and brings its own close (the map's place card).
   */
  bare?: boolean;
  className?: string;
}

/** A panel for secondary tools (trip tools, filters, details) that never leaves the current page. */
const Sheet = ({ open, onOpenChange, title, description, children, footer, side = "auto", bare = false, className }: SheetProps) => {
  const isMobile = useIsMobile();
  const bottom = side === "bottom" || (side === "auto" && isMobile);
  if (bare) {
    return (
      <SheetRoot open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={bottom ? "bottom" : "right"}
          hideClose
          // Light and quick over a live map: no blur (costly on phones over WebGL), a shorter slide.
          overlayClassName="bg-[hsl(var(--espresso)/0.35)] backdrop-blur-none duration-200"
          className={cn(
            "gap-0 overflow-hidden border-0 bg-card p-0 backdrop-blur-none data-[state=closed]:duration-200 data-[state=open]:duration-300",
            bottom ? "max-h-[85dvh] rounded-t-2xl" : "w-full sm:max-w-md",
            className,
          )}
        >
          <SheetTitle className="sr-only">{title}</SheetTitle>
          {description && <SheetDescription className="sr-only">{description}</SheetDescription>}
          {children}
        </SheetContent>
      </SheetRoot>
    );
  }
  return (
    <SheetRoot open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={bottom ? "bottom" : "right"}
        className={cn(
          "flex flex-col gap-0 bg-background p-0",
          bottom ? "max-h-[85dvh] rounded-t-2xl" : "w-full sm:max-w-md",
          className,
        )}
      >
        {bottom && <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-border" aria-hidden="true" />}
        <SheetHeader className="border-b border-border px-5 pb-4 pt-4 text-left">
          <SheetTitle className="pr-8 font-display text-xl font-normal">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <SheetFooter className="gap-2 border-t border-border bg-background px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </SheetFooter>
        )}
      </SheetContent>
    </SheetRoot>
  );
};

export default Sheet;
