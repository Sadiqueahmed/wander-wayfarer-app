/**
 * LocationPicker: find a spot by search, "I'm here now" or a tap on the map,
 * then drag the pin to fine-tune. Used by Add a place (P3.3) and Add a
 * homestay (P5.2). Search results and pins are limited to Northeast India.
 */
import { lazy, useEffect, useId, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { MapPanel } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import MapStyleToggle, { type PinMapStyle } from "@/components/maps/MapStyleToggle";
import { DEFAULT_MAP_STYLE } from "@/config/mapbox";
import { reverseGeocode, searchPlaces, type GeocodeResult } from "@/lib/mapbox/geocoding";
import { isInNortheast } from "@/lib/places";
import { googleMapsLink } from "@/lib/maps/googleLink";

const PinPickerMap = lazy(() => import("@/components/place/PinPickerMap"));

export interface LocationPickerProps {
  /** [lng, lat] of the pin, or null before one is dropped. */
  value: [number, number] | null;
  onChange: (pin: [number, number]) => void;
  /**
   * The address of the pin: straight from a search pick, or looked up after
   * the pin is dropped, dragged or set from "I'm here now". Use it to suggest
   * a state or village.
   */
  onAddress?: (address: string | null | undefined) => void;
  /** A search result was picked (after onChange and onAddress). */
  onPick?: (result: GeocodeResult) => void;
  initialQuery?: string;
  searchLabel?: string;
  heightClassName?: string;
}

const LocationPicker = ({
  value,
  onChange,
  onAddress,
  onPick,
  initialQuery = "",
  searchLabel = "Search the place or a town near it",
  heightClassName = "h-[320px] sm:h-[420px]",
}: LocationPickerProps) => {
  const id = useId();
  const [flyKey, setFlyKey] = useState(0);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [styleKey, setStyleKey] = useState<PinMapStyle>(DEFAULT_MAP_STYLE as PinMapStyle);
  const onAddressRef = useRef(onAddress);
  onAddressRef.current = onAddress;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(() => {
      searchPlaces(q, { limit: 5 })
        .then((r) => !cancelled && setResults(r.filter((x) => isInNortheast(x.lng, x.lat))))
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setSearching(false));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  // A search pick already carries its address; only dropped or dragged pins need a lookup.
  const skipLookup = useRef(false);
  useEffect(() => {
    if (!value) return;
    if (skipLookup.current) {
      skipLookup.current = false;
      return;
    }
    let cancelled = false;
    reverseGeocode(value[1], value[0]).then((r) => !cancelled && r && onAddressRef.current?.(r.address));
    return () => {
      cancelled = true;
    };
  }, [value]);

  const pickResult = (r: GeocodeResult) => {
    skipLookup.current = true;
    onAddress?.(r.address);
    onChange([r.lng, r.lat]);
    setFlyKey((k) => k + 1);
    setResults([]);
    setQuery(r.name);
    onPick?.(r);
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      toast.error("Your browser can't share your location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const p: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        if (!isInNortheast(p[0], p[1])) {
          toast.error("You seem to be outside Northeast India. Search or tap the map instead.");
          return;
        }
        onChange(p);
        setFlyKey((k) => k + 1);
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location. Search or tap the map instead.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const searchId = `${id}-search`;
  const resultsId = `${id}-results`;

  return (
    <div className="space-y-4">
      <div className="relative">
        <Label htmlFor={searchId} className="sr-only">
          {searchLabel}
        </Label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks the first result instead of submitting the form.
            if (e.key === "Enter") {
              e.preventDefault();
              if (results[0]) pickResult(results[0]);
            }
          }}
          placeholder={searchLabel}
          className="pl-9"
          autoComplete="off"
          aria-controls={resultsId}
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden="true" />
        )}
        {results.length > 0 && (
          <ul
            id={resultsId}
            className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
          >
            {results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => pickResult(r)}
                  className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:bg-muted"
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground">{r.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{r.address}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <MapPanel
        title={value ? "Drag the pin to fine-tune" : "Or tap the map where it is"}
        heightClassName={heightClassName}
        toolbar={
          <>
            <MapStyleToggle value={styleKey} onChange={setStyleKey} className="mr-auto" />
            <Button type="button" size="sm" variant="secondary" onClick={locateMe} disabled={locating}>
              {locating ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Crosshair className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              )}
              I'm here now
            </Button>
          </>
        }
      >
        <PinPickerMap value={value} onChange={onChange} flyKey={flyKey} styleKey={styleKey} />
      </MapPanel>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {value ? `Pin at ${value[1].toFixed(5)}, ${value[0].toFixed(5)}` : "No pin yet."}
        {value && (
          <>
            {" · "}
            <a
              href={googleMapsLink(value[1], value[0]) ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Check this spot in Google Maps
            </a>
          </>
        )}
      </p>
    </div>
  );
};

export default LocationPicker;
