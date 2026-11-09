import { Globe } from "lucide-react";

/** The trust label for places that come straight from OpenStreetMap, unchecked by riders or us. */
const OsmBadge = () => (
  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
    <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
    OpenStreetMap, unverified
  </span>
);

export default OsmBadge;
