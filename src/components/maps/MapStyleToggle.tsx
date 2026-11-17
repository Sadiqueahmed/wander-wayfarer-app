/**
 * Map / Satellite switch for single-pin maps. Satellite helps find the exact
 * house or turn-off; Map (streets) reads like Google Maps.
 */
import { MAP_STYLE_LABELS, type MapStyleKey } from "@/config/mapbox";
import { cn } from "@/lib/utils";

export type PinMapStyle = Extract<MapStyleKey, "streets" | "satellite">;

interface Props {
  value: PinMapStyle;
  onChange: (style: PinMapStyle) => void;
  className?: string;
}

const MapStyleToggle = ({ value, onChange, className }: Props) => (
  <div role="group" aria-label="Map style" className={cn("flex rounded-full border border-border bg-paper p-0.5 shadow-sm", className)}>
    {(["streets", "satellite"] as const).map((s) => (
      <button
        key={s}
        type="button"
        aria-pressed={value === s}
        onClick={() => onChange(s)}
        className={cn(
          "h-10 rounded-full px-3.5 text-xs font-medium desk:h-7 desk:px-3 transition-colors",
          value === s ? "bg-secondary text-secondary-foreground" : "text-espresso/70 hover:text-espresso",
        )}
      >
        {MAP_STYLE_LABELS[s]}
      </button>
    ))}
  </div>
);

export default MapStyleToggle;
