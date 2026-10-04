import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, Fuel, Sparkles, Save, Loader2 } from "lucide-react";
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Settings className="h-5 w-5 mr-2" />
          Trip Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-2 block">Trip Title</label>
          <Input
            value={tripData.title}
            onChange={(e) => setTripData(prev => ({ ...prev, title: e.target.value }))}
            placeholder="My Amazing Trip"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Description</label>
          <Input
            value={tripData.description}
            onChange={(e) => setTripData(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Brief description of your trip"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium mb-2 block">Start Date</label>
            <Input
              type="date"
              value={tripData.startDate}
              onChange={(e) => setTripData(prev => ({ ...prev, startDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">End Date</label>
            <Input
              type="date"
              value={tripData.endDate}
              onChange={(e) => setTripData(prev => ({ ...prev, endDate: e.target.value }))}
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Budget (₹)</label>
          <Input
            type="number"
            value={tripData.budget}
            onChange={(e) => setTripData(prev => ({ ...prev, budget: Number(e.target.value) }))}
            placeholder="50000"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium mb-2 block">Travelers</label>
            <Input
              type="number"
              min="1"
              value={tripData.travelers}
              onChange={(e) => setTripData(prev => ({ ...prev, travelers: Number(e.target.value) }))}
              placeholder="2"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Vehicle Type</label>
            <Select value={tripData.vehicleType} onValueChange={(value) => setTripData(prev => ({ ...prev, vehicleType: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="car">Car</SelectItem>
                <SelectItem value="bike">Motorcycle</SelectItem>
                <SelectItem value="bus">Bus</SelectItem>
                <SelectItem value="suv">SUV</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Fuel Calculator */}
        <div className="border-t pt-4">
          <h4 className="font-medium mb-3 flex items-center">
            <Fuel className="h-4 w-4 mr-2" />
            Fuel Calculator
          </h4>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-2 block">Fuel Type</label>
              <Select value={tripData.fuelType} onValueChange={(value) => setTripData(prev => ({ ...prev, fuelType: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="petrol">Petrol</SelectItem>
                  <SelectItem value="diesel">Diesel</SelectItem>
                  <SelectItem value="cng">CNG</SelectItem>
                  <SelectItem value="electric">Electric</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Price/L (₹)</label>
              <Input
                type="number"
                value={tripData.fuelPrice}
                onChange={(e) => setTripData(prev => ({ ...prev, fuelPrice: Number(e.target.value) }))}
                className="text-sm"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="text-sm font-medium mb-2 block">Mileage (km/L)</label>
            <Input
              type="number"
              value={tripData.mileage}
              onChange={(e) => setTripData(prev => ({ ...prev, mileage: Number(e.target.value) }))}
              className="text-sm"
            />
          </div>

          <div className="mt-3 p-3 bg-muted rounded-lg">
            <div className="flex items-center justify-between text-sm">
              <span>Estimated Fuel Cost:</span>
              <span className="font-bold text-primary">₹{calculateFuelCost().toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={onOptimize}
            disabled={optimizing || saving}
            aria-disabled={!canOptimizeRoute}
            className={`flex-1 gradient-hero text-white border-0 ${!canOptimizeRoute ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={!canOptimizeRoute ? "All selected stops need valid coordinates before optimization" : "AI-powered route optimization for efficiency"}
          >
            {optimizing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Optimizing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                AI Optimize Route
              </>
            )}
          </Button>
          <Button
            onClick={onSave}
            disabled={saving || waypointCount < 2}
            variant="outline"
            className={!user ? "cursor-not-allowed opacity-50" : ""}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
