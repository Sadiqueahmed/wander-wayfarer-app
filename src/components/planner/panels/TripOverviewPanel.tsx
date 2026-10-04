import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mountain } from "lucide-react";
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
  return (
    <Card>
      <CardHeader>
        <CardTitle>Trip Overview</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="border-b pb-2">
            <div className="text-sm text-muted-foreground mb-1">Start Location</div>
            <div className="text-sm font-medium">
              {waypoints.find(wp => wp.type === 'start')?.name || 'Not set'}
            </div>
          </div>
          <div className="border-b pb-2">
            <div className="text-sm text-muted-foreground mb-1">End Location</div>
            <div className="text-sm font-medium">
              {waypoints.find(wp => wp.type === 'end')?.name || 'Not set'}
            </div>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Distance</span>
            <span className="font-medium">
              {routeData.distance ? `${routeData.distance.toFixed(0)} km` : 'Not calculated'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Estimated Fuel</span>
            <span className="font-medium">
              {routeData.distance ? `₹${calculateFuelCost().toLocaleString()}` : '-'}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-muted-foreground">Travel Time</span>
            <div className="text-right">
              <span className="font-medium">
                {adjustedDuration ? `${Math.floor(adjustedDuration / 60)}h ${Math.floor(adjustedDuration % 60)}m` : 'Not calculated'}
              </span>
              {isHillRoute && adjustedDuration && (
                <div className="flex items-center gap-1 text-xs text-travel-warning justify-end mt-0.5">
                  <Mountain className="h-3 w-3" />
                  1.5× Mountain Buffer
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Stop Points</span>
            <span className="font-medium">{waypoints.filter(wp => wp.type === 'waypoint' && wp.lat !== 0).length}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
