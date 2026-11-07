import { Badge } from "@/components/ui/badge";
import { Car, Plane, RefreshCw, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STATUS_CONFIG, MAJOR_HIGHWAYS } from "./constants";
import LoadingSkeleton from "./LoadingSkeleton";
import type { HighwayStatus, RoadStatus } from "./types";

interface InfrastructureHealthTabProps {
  liveData?: HighwayStatus[] | null;
  loading?: boolean;
  onRefresh?: () => void;
}

const InfrastructureHealthTab = ({ liveData, loading, onRefresh }: InfrastructureHealthTabProps) => {
  // Merge live data with static fallback: live overrides status/statusText but keeps recommendation
  const highways = MAJOR_HIGHWAYS.map((hw) => {
    const live = liveData?.find((l) => l.id === hw.id);
    if (live) {
      return {
        ...hw,
        status: live.status,
        statusText: live.statusText,
        trafficDuration: live.trafficDuration,
        normalDuration: live.normalDuration,
        distance: live.distance,
      };
    }
    return hw;
  });

  const isLive = !!liveData && liveData.length > 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs text-muted-foreground">
          {isLive ? (
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-safe animate-pulse" />
              Live traffic data
            </span>
          ) : (
            "Static estimates — click refresh for live data"
          )}
        </p>
        {onRefresh && (
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onRefresh} disabled={loading}>
            <RefreshCw className={`h-3 w-3 mr-1 ${loading ? "animate-spin" : ""}`} />
            {isLive ? "Update" : "Go Live"}
          </Button>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : (
        highways.map((hw) => {
          const cfg = STATUS_CONFIG[hw.status];
          const Icon = cfg.icon;
          return (
            <div key={hw.id} className="rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 flex-1 min-w-0">
                  <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${cfg.colorClass}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{hw.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {hw.from} → {hw.to}
                      {hw.distance && ` · ${hw.distance}`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{hw.statusText}</p>
                    {hw.trafficDuration && hw.normalDuration && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        <Clock className="inline h-3 w-3 mr-1" aria-hidden="true" />{hw.trafficDuration} (normally {hw.normalDuration})
                      </p>
                    )}
                    <div className="flex items-center gap-1 mt-1.5">
                      {hw.recommendation.toLowerCase().includes("fly") ? (
                        <Plane className="h-3 w-3 text-river flex-shrink-0" />
                      ) : (
                        <Car className="h-3 w-3 text-river flex-shrink-0" />
                      )}
                      <p className="text-xs text-river font-medium">{hw.recommendation}</p>
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className={`text-xs flex-shrink-0 ${cfg.badgeClass}`}>
                  {cfg.label}
                </Badge>
              </div>
            </div>
          );
        })
      )}

      <p className="text-xs text-muted-foreground text-center pt-1">
        Major highway status — helps decide flight vs. drive
      </p>
    </div>
  );
};

export default InfrastructureHealthTab;
