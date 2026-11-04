import { AlertCircle } from "lucide-react";
import { MAP_DEVICE_UNSUPPORTED_MESSAGE } from "@/config/mapbox";

/** Overlay for a map container whose map couldn't start on this device. */
const MapUnavailable = () => (
  <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted/60 p-6 text-center rounded-[inherit]">
    <div className="max-w-sm">
      <AlertCircle className="h-8 w-8 mx-auto mb-2 text-amber-500" />
      <p className="text-sm font-semibold">Map unavailable on this device</p>
      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{MAP_DEVICE_UNSUPPORTED_MESSAGE}</p>
    </div>
  </div>
);

export default MapUnavailable;
