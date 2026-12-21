import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VEHICLE_LABELS, type VehicleKind } from "@/lib/route-intel/vehicle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, Fuel, Save, Loader2, Zap } from "lucide-react";
import type { TripData } from "@/hooks/useTripPlanner";
import NumberField from './NumberField';
import { Link } from "react-router-dom";
import { TYPICAL_FUEL_PRICE, typicalMileage, usesTypicalFuel } from '@/lib/planner/tripDefaults';

interface TripSettingsPanelProps {
  user: any;
  tripData: TripData;
  setTripData: React.Dispatch<React.SetStateAction<TripData>>;
  calculateFuelCost: () => number;
  routeDistance: number | undefined;
  saving: boolean;
  waypointCount: number;
  /** "Guwahati to Tawang": used when the title is left empty. */
  routeTitle: string;
  onSave: () => void;
}

export default function TripSettingsPanel({
  user,
  tripData,
  setTripData,
  calculateFuelCost,
  routeDistance,
  saving,
  waypointCount,
  routeTitle,
  onSave,
}: TripSettingsPanelProps) {
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-border/30">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-river to-river flex items-center justify-center">
            <Settings className="h-4 w-4 text-white" />
          </div>
          <span className="font-semibold text-sm">Trip Settings</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Title */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Trip Title</label>
          <Input
            value={tripData.title}
            onChange={(e) => setTripData(prev => ({ ...prev, title: e.target.value }))}
            placeholder={routeTitle || "e.g. Guwahati to Tawang"}
            className="rounded-xl bg-muted/30 border-border/40 focus:border-primary/40 focus:ring-primary/20"
          />
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</label>
          <Input
            value={tripData.description}
            onChange={(e) => setTripData(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Brief description of your trip"
            className="rounded-xl bg-muted/30 border-border/40 focus:border-primary/40 focus:ring-primary/20"
          />
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Start</label>
            <Input
              type="date"
              value={tripData.startDate}
              onChange={(e) => setTripData(prev => ({ ...prev, startDate: e.target.value }))}
              className="rounded-xl bg-muted/30 border-border/40 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">End</label>
            <Input
              type="date"
              value={tripData.endDate}
              onChange={(e) => setTripData(prev => ({ ...prev, endDate: e.target.value }))}
              className="rounded-xl bg-muted/30 border-border/40 text-sm"
            />
          </div>
        </div>

        {/* Budget */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Budget (₹)</label>
          <NumberField
            value={tripData.budget}
            onChange={(budget) => setTripData(prev => ({ ...prev, budget }))}
            min={0}
            optional
            placeholder="Not set, e.g. 25000"
            aria-label="Budget in rupees"
            className="rounded-xl bg-muted/30 border-border/40"
          />
        </div>

        {/* Travelers + Vehicle */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Travelers</label>
            <NumberField
              value={tripData.travelers}
              onChange={(travelers) => setTripData(prev => ({ ...prev, travelers }))}
              min={1}
              optional
              placeholder="1"
              aria-label="Travelers"
              className="rounded-xl bg-muted/30 border-border/40"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Vehicle</label>
            <Select value={tripData.vehicleType || undefined} onValueChange={(value) => setTripData(prev => ({ ...prev, vehicleType: value }))}>
              <SelectTrigger className="rounded-xl bg-muted/30 border-border/40 data-[placeholder]:text-muted-foreground/80" aria-label="Vehicle">
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {(Object.keys(VEHICLE_LABELS) as VehicleKind[]).map((k) => (
                  <SelectItem key={k} value={k}>{VEHICLE_LABELS[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* S4: riding but flying in? One quiet way to Rent a bike. */}
            {tripData.vehicleType === "bike" && (
              <Link to="/rentals" className="inline-flex h-9 items-center text-xs font-semibold text-primary underline-offset-4 hover:underline">
                No bike? Rent one →
              </Link>
            )}
          </div>
        </div>

        {/* ── Fuel Calculator ── */}
        <div className="border-t border-border/30 pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-gradient-to-br from-safe to-river flex items-center justify-center">
              <Fuel className="h-3 w-3 text-white" />
            </div>
            <span className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Fuel Calculator</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Fuel Type</label>
              <Select value={tripData.fuelType} onValueChange={(value) => setTripData(prev => ({ ...prev, fuelType: value }))}>
                <SelectTrigger className="rounded-xl bg-muted/30 border-border/40 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="petrol">Petrol</SelectItem>
                  <SelectItem value="diesel">Diesel</SelectItem>
                  <SelectItem value="cng">CNG</SelectItem>
                  <SelectItem value="electric">Electric</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Price/L (₹)</label>
              <NumberField
                value={tripData.fuelPrice}
                onChange={(fuelPrice) => setTripData(prev => ({ ...prev, fuelPrice }))}
                min={0}
                decimals
                optional
                placeholder={`${TYPICAL_FUEL_PRICE} (typical)`}
                aria-label="Fuel price per litre"
                className="rounded-xl bg-muted/30 border-border/40 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Mileage (km/L)</label>
            <NumberField
              value={tripData.mileage}
              onChange={(mileage) => setTripData(prev => ({ ...prev, mileage }))}
              min={1}
              decimals
              optional
              placeholder={`${typicalMileage(tripData)} (typical)`}
              aria-label="Mileage in km per litre"
              className="rounded-xl bg-muted/30 border-border/40 text-sm"
            />
          </div>

          {/* Fuel Cost Result */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-safe/5 to-river/5 border border-safe/10">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Zap className="h-3 w-3 text-safe" />
                Estimated Fuel
              </span>
              {routeDistance ? (
                <span className="font-bold text-river text-lg tabular-nums">
                  ₹{calculateFuelCost().toLocaleString('en-IN')}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">Add a route first</span>
              )}
            </div>
            {routeDistance && usesTypicalFuel(tripData) ? (
              <p className="mt-1.5 text-xs text-muted-foreground">Using typical mileage and price. Enter yours for a closer figure.</p>
            ) : null}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-1">
          <Button
            onClick={onSave}
            disabled={saving || waypointCount < 2}
            variant="outline"
            className={`flex-1 rounded-xl glass-subtle ${!user ? "cursor-not-allowed opacity-50" : ""}`}
          >
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save trip
          </Button>
        </div>
      </div>
    </div>
  );
}
