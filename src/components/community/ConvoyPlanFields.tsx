/**
 * The convoy plan inside the event form (Ride to the festival, step 2): a
 * meeting-point pin, night stop, vehicles, pillion seats, a route copied from
 * one of your saved trips, and the WhatsApp group link.
 */
import { Suspense, lazy, useState } from "react";
import { Bike, Car, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useRideableTrips } from "@/hooks/useLiveRide";
import { LIMITS, ROUTE_KEEP, ROUTE_NONE, VEHICLES, type EventDraft, type Vehicle } from "@/lib/community/clubs";
import { cn } from "@/lib/utils";

const PinPickerMap = lazy(() => import("@/components/place/PinPickerMap"));

const VEHICLE_ICONS: Record<Vehicle, typeof Bike> = { bike: Bike, car: Car };

interface Props {
  draft: EventDraft;
  set: <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => void;
  /** Editing a convoy that already has a route: offer to keep it. */
  hasRoute: boolean;
}

const ConvoyPlanFields = ({ draft, set, hasRoute }: Props) => {
  const { user } = useAuth();
  const trips = useRideableTrips(user?.id);
  const [mapOpen, setMapOpen] = useState(false);

  const toggleVehicle = (v: Vehicle) =>
    set("vehicles", draft.vehicles.includes(v) ? draft.vehicles.filter((x) => x !== v) : [...draft.vehicles, v]);

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">The plan</p>

      <div className="space-y-1.5">
        <Label>Meeting point on the map</Label>
        {draft.meeting ? (
          <div className="flex items-center gap-2 text-sm">
            <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              Pinned at {draft.meeting[1].toFixed(4)}, {draft.meeting[0].toFixed(4)}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setMapOpen((o) => !o)}>
              {mapOpen ? "Done" : "Move"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove the pin"
              onClick={() => {
                set("meeting", null);
                setMapOpen(false);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          !mapOpen && (
            <Button type="button" variant="outline" size="sm" onClick={() => setMapOpen(true)} className="gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Drop a pin
            </Button>
          )
        )}
        {mapOpen && (
          <div className="h-56 overflow-hidden rounded-xl border border-border">
            <Suspense fallback={<Skeleton className="h-full w-full" />}>
              <PinPickerMap value={draft.meeting} onChange={(lngLat) => set("meeting", lngLat)} />
            </Suspense>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Riders get directions to it in Google Maps.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="convoy-route">Route</Label>
        <Select value={draft.route_trip || "none"} onValueChange={(v) => set("route_trip", v === "none" ? ROUTE_NONE : v)}>
          <SelectTrigger id="convoy-route">
            <SelectValue placeholder="No route" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No route</SelectItem>
            {hasRoute && <SelectItem value={ROUTE_KEEP}>Keep the current route</SelectItem>}
            {(trips.data ?? []).map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.title || `${t.start_location} → ${t.end_location}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {trips.data && trips.data.length === 0 && !hasRoute
            ? "Plan the route in the trip planner and save it; it shows up here."
            : "We copy the route from your saved trip. The trip itself stays private."}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="convoy-night">Night stop or camp (optional)</Label>
        <Input
          id="convoy-night"
          value={draft.night_stop}
          maxLength={LIMITS.nightStop}
          onChange={(e) => set("night_stop", e.target.value)}
          placeholder="e.g. Camp at Kisama, or a homestay in Dimapur"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Who can come</legend>
          <div className="flex gap-2">
            {VEHICLES.map(({ value, label }) => {
              const Icon = VEHICLE_ICONS[value];
              const on = draft.vehicles.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleVehicle(value)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
                    on ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="convoy-pillion">Pillion seats free (optional)</Label>
          <Input
            id="convoy-pillion"
            type="number"
            inputMode="numeric"
            min={0}
            max={LIMITS.pillionSeats}
            value={draft.pillion_seats}
            onChange={(e) => set("pillion_seats", e.target.value)}
            placeholder="e.g. 2"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="convoy-whatsapp">WhatsApp group link (optional)</Label>
        <Input
          id="convoy-whatsapp"
          type="url"
          inputMode="url"
          value={draft.whatsapp_url}
          onChange={(e) => set("whatsapp_url", e.target.value)}
          placeholder="https://chat.whatsapp.com/…"
        />
        <p className="text-xs text-muted-foreground">Only riders who say they're going can see it.</p>
      </div>
    </div>
  );
};

export default ConvoyPlanFields;
