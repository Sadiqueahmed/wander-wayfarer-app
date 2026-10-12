import { Mountain, MapPin, Route, Clock, Fuel, Navigation } from "lucide-react";
import type { Waypoint, RouteData } from "@/types";

interface TripOverviewPanelProps {
  waypoints: Waypoint[];
  routeData: RouteData;
  adjustedDuration: number | null;
  isHillRoute: boolean;
  calculateFuelCost: () => number;
}

export default function TripOverviewPanel({
  waypoints,
  routeData,
  adjustedDuration,
  isHillRoute,
  calculateFuelCost,
}: TripOverviewPanelProps) {
  const startName = waypoints.find(wp => wp.type === 'start')?.name || 'Not set';
  const endName = waypoints.find(wp => wp.type === 'end')?.name || 'Not set';
  const stopCount = waypoints.filter(wp => wp.type === 'waypoint' && wp.lat !== 0).length;

  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-border/30">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-400 flex items-center justify-center">
            <Route className="h-4 w-4 text-white" />
          </div>
          <span className="font-semibold text-sm">Trip Overview</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Route Visual */}
        <div className="relative pl-6 space-y-4">
          {/* Start */}
          <div className="relative">
            <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center ring-2 ring-background shadow-sm">
              <div className="h-1.5 w-1.5 rounded-full bg-white" />
            </div>
            <div className="absolute -left-[0.7rem] top-6 bottom-0 w-[2px] bg-gradient-to-b from-emerald-400/40 to-primary/40" />
            <div>
              <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Start</div>
              <div className="text-sm font-medium truncate">{startName}</div>
            </div>
          </div>

          {/* Stops indicator */}
          {stopCount > 0 && (
            <div className="relative">
              <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full bg-gradient-to-br from-amber-400 to-orange-400 flex items-center justify-center ring-2 ring-background shadow-sm">
                <span className="text-[8px] font-bold text-white">{stopCount}</span>
              </div>
              <div className="absolute -left-[0.7rem] top-6 bottom-0 w-[2px] bg-gradient-to-b from-primary/40 to-rose-400/40" />
              <div>
                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Stops</div>
                <div className="text-sm font-medium">{stopCount} waypoint{stopCount !== 1 ? 's' : ''}</div>
              </div>
            </div>
          )}

          {/* End */}
          <div className="relative">
            <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full bg-gradient-to-br from-rose-400 to-red-500 flex items-center justify-center ring-2 ring-background shadow-sm">
              <MapPin className="h-2.5 w-2.5 text-white" />
            </div>
            <div>
              <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">End</div>
              <div className="text-sm font-medium truncate">{endName}</div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/30">
          {/* Distance */}
          <div className="p-2.5 rounded-xl bg-muted/30 border border-border/20">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Distance</div>
            <div className="text-sm font-bold tabular-nums">
              {routeData.distance ? `${routeData.distance.toFixed(0)} km` : '—'}
            </div>
          </div>

          {/* Fuel */}
          <div className="p-2.5 rounded-xl bg-muted/30 border border-border/20">
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Fuel Cost</div>
            <div className="text-sm font-bold tabular-nums">
              {routeData.distance ? `₹${calculateFuelCost().toLocaleString()}` : '—'}
            </div>
          </div>

          {/* Travel Time */}
          <div className="p-2.5 rounded-xl bg-muted/30 border border-border/20 col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Travel Time</div>
                <div className="text-sm font-bold tabular-nums">
                  {adjustedDuration ? `${Math.floor(adjustedDuration / 60)}h ${Math.floor(adjustedDuration % 60)}m` : '—'}
                </div>
              </div>
              {isHillRoute && adjustedDuration && (
                <div className="flex items-center gap-1 text-[10px] text-amber-500 bg-amber-500/10 px-2 py-1 rounded-lg">
                  <Mountain className="h-3 w-3" />
                  1.5× Buffer
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
