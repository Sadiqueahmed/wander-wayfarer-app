import { Globe } from "lucide-react";

const Badge = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
    <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
    {label}
  </span>
);

/** The trust label for places that come straight from OpenStreetMap, unchecked by riders or us. */
const OsmBadge = () => <Badge label="OpenStreetMap, unverified" />;

/** The same for Mapbox's places (a saved trip's pumps and ATMs, R1.35d). */
export const MapDataBadge = () => <Badge label="Map data, unverified" />;

export default OsmBadge;
