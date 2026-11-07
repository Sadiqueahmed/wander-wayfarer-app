import { Suspense, useState, type ReactNode } from "react";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import MapUnavailable from "@/components/maps/MapUnavailable";
import { cn } from "@/lib/utils";

export interface MapPanelProps {
  /** The map itself. Pass a lazy Mapbox component; MapPanel supplies the Suspense fallback. */
  children: ReactNode;
  title?: ReactNode;
  /** Controls over the map's top edge (style switch, locate me). */
  toolbar?: ReactNode;
  /** Set when the map couldn't start (no WebGL, no token). */
  unavailable?: boolean;
  /** Height of the map area, e.g. "h-[420px]" or "h-full". */
  heightClassName?: string;
  /** On phones, start collapsed behind a "Show map" button so the list comes first. */
  collapsibleOnMobile?: boolean;
  className?: string;
}

const MapSkeleton = () => (
  <div className="skeleton-shimmer absolute inset-0 flex items-center justify-center">
    <MapIcon className="h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
    <span className="sr-only">Loading map</span>
  </div>
);

/** A framed map with a title row, toolbar, loading state and an honest fallback. */
const MapPanel = ({
  children,
  title,
  toolbar,
  unavailable = false,
  heightClassName = "h-[360px] sm:h-[480px]",
  collapsibleOnMobile = false,
  className,
}: MapPanelProps) => {
  const [open, setOpen] = useState(!collapsibleOnMobile);
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-card", className)}>
      {(title || collapsibleOnMobile) && (
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          {title && <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>}
          {collapsibleOnMobile && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10 sm:hidden"
            >
              {open ? "Hide map" : "Show map"}
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      <div className={cn("relative bg-muted", heightClassName, !open && "hidden sm:block")}>
        {unavailable ? (
          <MapUnavailable />
        ) : (
          <Suspense fallback={<MapSkeleton />}>{children}</Suspense>
        )}
        {toolbar && !unavailable && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-end gap-2 p-3 [&>*]:pointer-events-auto">
            {toolbar}
          </div>
        )}
      </div>
    </div>
  );
};

export default MapPanel;
