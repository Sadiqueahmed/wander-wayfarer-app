import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VEHICLE_LABELS, type VehicleKind } from "@/lib/route-intel/vehicle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, Fuel, Sparkles, Save, Loader2, Zap } from "lucide-react";
import type { TripData } from "@/hooks/useTripPlanner";

interface TripSettingsPanelProps {
  user: any;
  tripData: TripData;
  setTripData: React.Dispatch<React.SetStateAction<TripData>>;
  calculateFuelCost: () => number;
  routeDistance: number | undefined;
  saving: boolean;
  optimizing: boolean;
  canOptimizeRoute: boolean;
  waypointCount: number;
  onOptimize: () => void;
  onSave: () => void;
}

export default function TripSettingsPanel({
  user,
  tripData,
  setTripData,
  calculateFuelCost,
  routeDistance,
  saving,
  optimizing,
  canOptimizeRoute,
  waypointCount,
  onOptimize,
  onSave,
}: TripSettingsPanelProps) {
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-border/30">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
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
            placeholder="My Amazing Trip"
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
          <Input
            type="number"
            value={tripData.budget}
            onChange={(e) => setTripData(prev => ({ ...prev, budget: Number(e.target.value) }))}
            placeholder="50000"
            className="rounded-xl bg-muted/30 border-border/40"
          />
        </div>

        {/* Travelers + Vehicle */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Travelers</label>
            <Input
              type="number"
              min="1"
              value={tripData.travelers}
              onChange={(e) => setTripData(prev => ({ ...prev, travelers: Number(e.target.value) }))}
              placeholder="2"
              className="rounded-xl bg-muted/30 border-border/40"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Vehicle</label>
            <Select value={tripData.vehicleType} onValueChange={(value) => setTripData(prev => ({ ...prev, vehicleType: value }))}>
              <SelectTrigger className="rounded-xl bg-muted/30 border-border/40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {(Object.keys(VEHICLE_LABELS) as VehicleKind[]).map((k) => (
                  <SelectItem key={k} value={k}>{VEHICLE_LABELS[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Fuel Calculator ── */}
        <div className="border-t border-border/30 pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-gradient-to-br from-emerald-500 to-teal-400 flex items-center justify-center">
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
              <Input
                type="number"
                value={tripData.fuelPrice}
                onChange={(e) => setTripData(prev => ({ ...prev, fuelPrice: Number(e.target.value) }))}
                className="rounded-xl bg-muted/30 border-border/40 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Mileage (km/L)</label>
            <Input
              type="number"
              value={tripData.mileage}
              onChange={(e) => setTripData(prev => ({ ...prev, mileage: Number(e.target.value) }))}
              className="rounded-xl bg-muted/30 border-border/40 text-sm"
            />
          </div>

          {/* Fuel Cost Result */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-500/5 to-teal-500/5 border border-emerald-500/10">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Zap className="h-3 w-3 text-emerald-500" />
                Estimated Fuel
              </span>
              <span className="font-bold text-gradient-cool text-lg tabular-nums">
                ₹{calculateFuelCost().toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-1">
          <Button
            onClick={onOptimize}
            disabled={optimizing || saving}
            aria-disabled={!canOptimizeRoute}
            className={`flex-1 rounded-xl bg-gradient-to-r from-primary to-orange-400 text-white border-0 shadow-md hover:shadow-lg hover:shadow-primary/20 transition-all duration-300 btn-shimmer ${!canOptimizeRoute ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={!canOptimizeRoute ? "All selected stops need valid coordinates before optimization" : "AI-powered route optimization for efficiency"}
          >
            {optimizing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Optimizing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                AI Optimize
              </>
            )}
          </Button>
          <Button
            onClick={onSave}
            disabled={saving || waypointCount < 2}
            variant="outline"
            className={`rounded-xl glass-subtle ${!user ? "cursor-not-allowed opacity-50" : ""}`}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
