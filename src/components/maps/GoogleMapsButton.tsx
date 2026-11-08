/**
 * "Open in Google Maps": hands off to Google for its street-level detail and
 * turn-by-turn directions. A plain link, so no API key and no cost.
 */
import { ExternalLink } from "lucide-react";
import { googleMapsLink, googleMapsSearchLink } from "@/lib/maps/googleLink";
import { cn } from "@/lib/utils";

type Props = ({ lngLat: [number, number]; query?: never } | { query: string; lngLat?: never }) & {
  label?: string;
  className?: string;
};

const GoogleMapsButton = ({ lngLat, query, label, className }: Props) => {
  const href = lngLat ? googleMapsLink(lngLat[1], lngLat[0]) : googleMapsSearchLink(query ?? "");
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:border-foreground/30",
        className,
      )}
    >
      <ExternalLink className="h-4 w-4 text-primary" aria-hidden="true" />
      {label ?? (lngLat ? "Open in Google Maps" : "Search on Google Maps")}
    </a>
  );
};

export default GoogleMapsButton;
