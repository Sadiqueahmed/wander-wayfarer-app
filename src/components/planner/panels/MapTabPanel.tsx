import { useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { MapPin, Bike, Fuel } from "lucide-react";
import MapCanvas from "@/components/planner/MapCanvas";
import CollaboratorsLayer from "@/components/planner/CollaboratorsLayer";
import InteractiveMap from "@/components/InteractiveMap";
import type { Waypoint, RouteData } from "@/types";
import type { Stay } from "@/types/stay";

interface MapTabPanelProps {
  waypoints: Waypoint[];
  routeData: RouteData;
  currentTripId: string | null;
  bikerMapMode: boolean;
  setBikerMapMode: (v: boolean) => void;
  isPickerMode: boolean;
  pickingFor: 'start' | 'end' | 'waypoint' | null;
  showPOIs: boolean;
  setShowPOIs: (v: boolean) => void;
  poiFilters: { fuel: boolean; food: boolean };
  setPoiFilters: React.Dispatch<React.SetStateAction<{ fuel: boolean; food: boolean }>>;
  onEnablePickerMode: (type: 'start' | 'end' | 'waypoint') => void;
  onCancelPicker: () => void;
  onWaypointDrag: (id: string, lat: number, lng: number) => void;
  onLocationSelect: (lat: number, lng: number, address: string) => void;
  routeOptions?: RouteData[];
  selectedRouteIndex?: number;
  onSelectRoute?: (index: number) => void;
  onAddStay?: (stay: Stay) => void;
  /** "card": tab content (default). "fill": fills its parent (split-screen / full-screen map). */
  variant?: "card" | "fill";
}

export default function MapTabPanel({
  waypoints,
  routeData,
  currentTripId,
  bikerMapMode,
  setBikerMapMode,
  isPickerMode,
  pickingFor,
  showPOIs,
  setShowPOIs,
  poiFilters,
  setPoiFilters,
  onEnablePickerMode,
  onCancelPicker,
  onWaypointDrag,
  onLocationSelect,
  routeOptions,
  selectedRouteIndex,
  onSelectRoute,
  onAddStay,
  variant = "card",
}: MapTabPanelProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const fill = variant === "fill";
  const Shell = fill ? FillShell : CardShell;

  return (
    <Shell>
        <div className={fill ? "space-y-2 shrink-0" : "space-y-4"}>
          <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${fill ? "sm:gap-2" : ""}`}>
            <h3 className={fill ? "sr-only" : "text-lg font-semibold"}>Interactive Route Map</h3>
            {/* Phones: tighter padding so all three fit one row at 360px. */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {/* Biker Mode toggle */}
              <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border bg-muted/50">
                <Bike className="h-4 w-4 text-primary" />
                <Label className="text-xs font-medium cursor-pointer" htmlFor="plan-biker-mode">Biker</Label>
                <Switch
                  id="plan-biker-mode"
                  checked={bikerMapMode}
                  onCheckedChange={setBikerMapMode}
                />
              </div>

              {!bikerMapMode && (
                <>
                  {!isPickerMode ? (
                    <>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => onEnablePickerMode('waypoint')}
                        className="bg-primary text-primary-foreground border-0 px-3"
                      >
                        <MapPin className="hidden sm:inline-block h-4 w-4 mr-1" />
                        <span className="hidden sm:inline">Add Location on Map</span>
                        <span className="sm:hidden">Add on Map</span>
                      </Button>
                      <Button
                        variant={showPOIs ? "default" : "outline"}
                        size="sm"
                        onClick={() => setShowPOIs(!showPOIs)}
                        className="px-3"
                      >
                        <MapPin className="h-4 w-4 mr-1" />
                        <span className="hidden sm:inline">Points of Interest</span>
                        <span className="sm:hidden">POIs</span>
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 px-3 py-1 bg-primary/10 rounded-md text-xs sm:text-sm font-medium">
                        <span className="sm:hidden">Tap</span><span className="hidden sm:inline">Click</span> map to select {pickingFor === 'start' ? 'start' : pickingFor === 'end' ? 'end' : 'stop'}
                      </div>
                      <Button variant="outline" size="sm" onClick={onCancelPicker}>
                        Cancel
                      </Button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {!bikerMapMode && isPickerMode && (
            <div className="flex gap-2 p-3 bg-muted rounded-lg flex-wrap">
              <span className="text-sm font-medium">Select type:</span>
              <Button variant={pickingFor === 'start' ? "default" : "outline"} size="sm" onClick={() => onEnablePickerMode('start')}>
                Start
              </Button>
              <Button variant={pickingFor === 'waypoint' ? "default" : "outline"} size="sm" onClick={() => onEnablePickerMode('waypoint')}>
                Stop
              </Button>
              <Button variant={pickingFor === 'end' ? "default" : "outline"} size="sm" onClick={() => onEnablePickerMode('end')}>
                End
              </Button>
            </div>
          )}

          {!bikerMapMode && showPOIs && (
            <div className="flex gap-2 p-3 bg-muted rounded-lg">
              <span className="text-sm font-medium">Show:</span>
              <Button
                variant={poiFilters.fuel ? "default" : "outline"}
                size="sm"
                onClick={() => setPoiFilters(prev => ({ ...prev, fuel: !prev.fuel }))}
              >
                <Fuel className="h-4 w-4 mr-1" />
                Fuel Stations
              </Button>
              <Button
                variant={poiFilters.food ? "default" : "outline"}
                size="sm"
                onClick={() => setPoiFilters(prev => ({ ...prev, food: !prev.food }))}
              >
                Restaurants
              </Button>
            </div>
          )}
        </div>

        <div
          ref={mapContainerRef}
          className={fill ? "relative flex-1 min-h-0 overflow-hidden rounded-xl" : "relative h-[350px] sm:h-[450px] lg:h-[600px] overflow-hidden rounded-xl"}
        >
          <CollaboratorsLayer tripKey={currentTripId} containerRef={mapContainerRef} />
          {bikerMapMode ? (
            <InteractiveMap
              className="h-full w-full"
              showSearch={true}
              showControls={true}
              initialCenter={{ lat: 26.0, lng: 92.5 }}
              initialZoom={7}
              waypoints={waypoints}
            />
          ) : (
            <MapCanvas
              waypoints={waypoints}
              routeData={routeData}
              isPickerMode={isPickerMode}
              onWaypointDrag={onWaypointDrag}
              showPOIs={showPOIs}
              poiFilters={poiFilters}
              onLocationSelect={onLocationSelect}
              routeOptions={routeOptions}
              selectedRouteIndex={selectedRouteIndex}
              onSelectRoute={onSelectRoute}
              onAddStay={onAddStay}
            />
          )}
        </div>
    </Shell>
  );
}

const CardShell = ({ children }: { children: React.ReactNode }) => (
  <Card>
    <CardContent className="p-4">{children}</CardContent>
  </Card>
);

const FillShell = ({ children }: { children: React.ReactNode }) => (
  <div className="h-full flex flex-col gap-2">{children}</div>
);
