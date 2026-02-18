/**
 * RoadWatchDashboard — Live Route Status widget with mock road condition data.
 * Shows status of key mountain passes and highways in Northeast India.
 * Designed to be swapped with a real API feed in production.
 */
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  MapPin,
  Navigation,
  Info,
} from "lucide-react";

export type RoadStatus = "clear" | "restricted" | "caution" | "unknown";

export interface RoadCondition {
  id: string;
  name: string;
  location: string;
  status: RoadStatus;
  statusText: string;
  updatedAt: string;
  elevation?: string;
  alternateRoute?: string;
}

// Mock data — replace with API call in production
const MOCK_CONDITIONS: RoadCondition[] = [
  {
    id: "sela-pass",
    name: "Sela Pass",
    location: "Arunachal Pradesh (13,700 ft)",
    status: "restricted",
    statusText: "Heavy snowfall — 4WD vehicles only",
    updatedAt: "2 hours ago",
    elevation: "13,700 ft",
    alternateRoute: "Bomdila alternate road via Tenga",
  },
  {
    id: "shillong-bypass",
    name: "Shillong Bypass",
    location: "Meghalaya",
    status: "clear",
    statusText: "All clear — normal traffic",
    updatedAt: "30 min ago",
  },
  {
    id: "nathu-la-corridor",
    name: "Nathu La Road",
    location: "Sikkim",
    status: "caution",
    statusText: "Fog advisory — reduce speed",
    updatedAt: "1 hour ago",
    alternateRoute: "Gangtok via NH-10",
  },
  {
    id: "kaziranga-nh37",
    name: "NH-37 Kaziranga",
    location: "Assam",
    status: "clear",
    statusText: "Open — wildlife safari season",
    updatedAt: "15 min ago",
  },
  {
    id: "imphal-jiribam",
    name: "Imphal–Jiribam Rd",
    location: "Manipur (NH-37)",
    status: "caution",
    statusText: "Landslide repair work underway",
    updatedAt: "3 hours ago",
    alternateRoute: "Moreh highway (longer route)",
  },
  {
    id: "tawang-highway",
    name: "Tawang Highway",
    location: "Arunachal Pradesh",
    status: "clear",
    statusText: "Open — check local weather",
    updatedAt: "1 hour ago",
    elevation: "10,000–14,000 ft",
  },
];

const STATUS_CONFIG: Record<RoadStatus, { label: string; icon: typeof CheckCircle2; colorClass: string; badgeClass: string }> = {
  clear: {
    label: "Clear",
    icon: CheckCircle2,
    colorClass: "text-safe",
    badgeClass: "bg-safe/10 text-safe border-safe/30",
  },
  restricted: {
    label: "Restricted",
    icon: AlertTriangle,
    colorClass: "text-danger",
    badgeClass: "bg-danger/10 text-danger border-danger/30",
  },
  caution: {
    label: "Caution",
    icon: AlertTriangle,
    colorClass: "text-travel-warning",
    badgeClass: "bg-travel-warning/10 text-travel-warning border-travel-warning/30",
  },
  unknown: {
    label: "Unknown",
    icon: Info,
    colorClass: "text-muted-foreground",
    badgeClass: "bg-muted text-muted-foreground",
  },
};

interface RoadWatchDashboardProps {
  filterRoute?: string[]; // Optional: show only relevant passes
}

const RoadWatchDashboard = ({ filterRoute }: RoadWatchDashboardProps) => {
  const [lastRefreshed, setLastRefreshed] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);

  const conditions = filterRoute
    ? MOCK_CONDITIONS.filter(c =>
        filterRoute.some(r => c.name.toLowerCase().includes(r.toLowerCase()) || c.location.toLowerCase().includes(r.toLowerCase()))
      )
    : MOCK_CONDITIONS;

  const handleRefresh = async () => {
    setRefreshing(true);
    await new Promise(r => setTimeout(r, 1200));
    setLastRefreshed(new Date());
    setRefreshing(false);
  };

  const restrictedCount = conditions.filter(c => c.status === "restricted").length;
  const cautionCount = conditions.filter(c => c.status === "caution").length;

  return (
    <Card className="border-2 border-river/20">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-safe animate-pulse" />
            <Navigation className="h-4 w-4 text-river" />
            <span>Live Route Status</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-3 w-3 mr-1 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardTitle>

        {/* Summary pills */}
        <div className="flex gap-2 flex-wrap">
          {restrictedCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-danger/10 text-danger border border-danger/20">
              <AlertTriangle className="h-3 w-3" />
              {restrictedCount} Restricted
            </span>
          )}
          {cautionCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-travel-warning/10 text-travel-warning border border-travel-warning/20">
              <AlertTriangle className="h-3 w-3" />
              {cautionCount} Caution
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
            <Clock className="h-3 w-3" />
            Updated {lastRefreshed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-2 pt-0">
        {conditions.map((cond) => {
          const cfg = STATUS_CONFIG[cond.status];
          const Icon = cfg.icon;
          return (
            <div
              key={cond.id}
              className="rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 flex-1 min-w-0">
                  <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${cfg.colorClass}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{cond.name}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{cond.location}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{cond.statusText}</p>
                    {cond.alternateRoute && (
                      <p className="text-xs text-river mt-0.5">
                        Alt: {cond.alternateRoute}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <Badge
                    variant="outline"
                    className={`text-xs ${cfg.badgeClass}`}
                  >
                    {cfg.label}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{cond.updatedAt}</span>
                </div>
              </div>
            </div>
          );
        })}

        <p className="text-xs text-muted-foreground text-center pt-1">
          ℹ️ Mock data for demo. Production will integrate BRO / NHAI live feeds.
        </p>
      </CardContent>
    </Card>
  );
};

export default RoadWatchDashboard;
