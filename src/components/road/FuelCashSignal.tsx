/**
 * Fuel, cash and signal (P7.4) on /road: around the rider (or a town they
 * search), the nearest fuel stations and ATMs with riders' latest "had fuel" /
 * "no cash" reports, and what phone signal each carrier gets there.
 *
 * Places come from rider-added help points (P7.3) and live OpenStreetMap
 * data, which is labelled unverified and credited.
 */
import { useState } from "react";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";
import { useQuietLocation } from "@/hooks/useQuietLocation";
import { OSM_COPYRIGHT_URL } from "@/lib/osm";
import FuelCashRadar from "./FuelCashRadar";
import SignalReports from "./SignalReports";

export type Origin = { lat: number; lng: number; label: string };

const FuelCashSignal = () => {
  const [here, locate, locateFailed] = useQuietLocation();
  const [place, setPlace] = useState<Origin | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");

  const origin: Origin | null = place ?? (here ? { ...here, label: "you" } : null);

  const search = (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <PlacesAutocomplete
          inputId="radar-place"
          value={query}
          onChange={setQuery}
          placeholder="Search a town, e.g. Tawang"
          onPlaceSelect={(p) => {
            setPlace({ lat: p.lat, lng: p.lng, label: p.address.split(",")[0] || p.address });
            setSearching(false);
            setQuery("");
          }}
        />
      </div>
      {origin && (
        <Button variant="ghost" size="sm" className="h-11" onClick={() => setSearching(false)}>
          Cancel
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {!origin || searching ? (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
          {!origin && (
            <>
              <Button onClick={locate} className="h-11">
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                Use my location
              </Button>
              {locateFailed && (
                <p className="text-sm text-muted-foreground">
                  Couldn't find your location. Allow location for this site, or search a town instead.
                </p>
              )}
              <label htmlFor="radar-place" className="block text-sm text-muted-foreground">
                Or check a town on your route
              </label>
            </>
          )}
          {search}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
            Near {origin.label}
          </p>
          <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-foreground" onClick={() => setSearching(true)}>
            <Search className="h-4 w-4" aria-hidden="true" />
            Check another town
          </Button>
          {place && here && (
            <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-foreground" onClick={() => setPlace(null)}>
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              Back to my location
            </Button>
          )}
        </div>
      )}

      {origin && <FuelCashResults origin={origin} />}
      {!origin && <FuelCashCredit />}
    </div>
  );
};

const FuelCashCredit = () => (
  <p className="text-sm text-muted-foreground">
    Fuel stations and ATMs come from help points riders added and from{" "}
    <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">
      © OpenStreetMap contributors
    </a>
    . Reports from riders count for 24 hours for fuel and cash. Stock runs out on remote stretches, so fill up
    when you can.
  </p>
);

/** The radar and signal for one place, without the place picker (the app's screen has its own, R1.59b). */
export const FuelCashResults = ({ origin }: { origin: Origin }) => (
  <div className="space-y-5">
    <FuelCashRadar origin={origin} />
    <SignalReports origin={origin} />
    <FuelCashCredit />
  </div>
);

export default FuelCashSignal;
