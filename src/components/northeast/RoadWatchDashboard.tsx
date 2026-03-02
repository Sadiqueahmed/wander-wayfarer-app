/**
 * RoadWatchDashboard — Live Route Status widget with three data sources:
 * 1. Google Maps Traffic API (real-time congestion)
 * 2. BRO/NHAI scraping via Firecrawl + AI parsing
 * 3. Community-sourced reports from users
 */
import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  MapPin,
  Navigation,
  Info,
  Globe,
  Users,
  Satellite,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export type RoadStatus = "clear" | "restricted" | "caution" | "unknown";

interface TrafficCondition {
  id: string;
  name: string;
  location?: string;
  status: RoadStatus;
  statusText: string;
  trafficDuration?: string;
  normalDuration?: string;
  distance?: string;
  source?: string;
  sourceUrl?: string;
  updatedAt?: string;
}

interface CommunityReport {
  id: string;
  report_type: string;
  route_name: string;
  location: string;
  description: string | null;
  severity: string;
  created_at: string;
  upvotes: number;
}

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

const REPORT_TYPE_MAP: Record<string, RoadStatus> = {
  landslide: "restricted",
  road_closure: "restricted",
  heavy_fog: "caution",
  construction: "caution",
  clear: "clear",
  caution: "caution",
};

interface RoadWatchDashboardProps {
  filterRoute?: string[];
}

const ConditionCard = ({ cond }: { cond: TrafficCondition }) => {
  const cfg = STATUS_CONFIG[cond.status];
  const Icon = cfg.icon;
  return (
    <div className="rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <Icon className={`h-4 w-4 mt-0.5 flex-shrink-0 ${cfg.colorClass}`} />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{cond.name}</p>
            {cond.location && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{cond.location}</span>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-0.5">{cond.statusText}</p>
            {cond.trafficDuration && cond.normalDuration && (
              <p className="text-xs text-muted-foreground mt-0.5">
                🕐 {cond.trafficDuration} (normally {cond.normalDuration})
              </p>
            )}
            {cond.source && (
              <p className="text-xs text-river mt-0.5">
                Source: {cond.sourceUrl ? (
                  <a href={cond.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{cond.source}</a>
                ) : cond.source}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <Badge variant="outline" className={`text-xs ${cfg.badgeClass}`}>
            {cfg.label}
          </Badge>
          {cond.updatedAt && <span className="text-xs text-muted-foreground">{cond.updatedAt}</span>}
        </div>
      </div>
    </div>
  );
};

const LoadingSkeleton = () => (
  <div className="space-y-2">
    {[1, 2, 3].map(i => (
      <div key={i} className="rounded-lg border border-border p-3">
        <div className="flex items-start gap-2">
          <Skeleton className="h-4 w-4 mt-0.5 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      </div>
    ))}
  </div>
);

const RoadWatchDashboard = ({ filterRoute }: RoadWatchDashboardProps) => {
  const [activeTab, setActiveTab] = useState("traffic");
  const [trafficData, setTrafficData] = useState<TrafficCondition[]>([]);
  const [scrapeData, setScrapeData] = useState<TrafficCondition[]>([]);
  const [communityData, setCommunityData] = useState<TrafficCondition[]>([]);
  const [loadingTraffic, setLoadingTraffic] = useState(false);
  const [loadingScrape, setLoadingScrape] = useState(false);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const fetchTrafficData = useCallback(async () => {
    setLoadingTraffic(true);
    try {
      const { data, error } = await supabase.functions.invoke('road-traffic', {
        body: filterRoute ? { routeIds: filterRoute } : {},
      });
      if (error) throw error;
      if (data?.data) {
        setTrafficData(data.data.map((item: any) => ({
          ...item,
          updatedAt: 'Just now',
        })));
      }
    } catch (err) {
      console.error('Failed to fetch traffic data:', err);
    } finally {
      setLoadingTraffic(false);
    }
  }, [filterRoute]);

  const fetchScrapeData = useCallback(async () => {
    setLoadingScrape(true);
    try {
      const { data, error } = await supabase.functions.invoke('road-scrape', {
        body: {},
      });
      if (error) throw error;
      if (data?.data) {
        setScrapeData(data.data.map((item: any) => ({
          id: item.id || `scrape-${Math.random()}`,
          name: item.name,
          location: item.location,
          status: item.status as RoadStatus,
          statusText: item.statusText,
          source: item.source,
          sourceUrl: item.sourceUrl,
          updatedAt: 'Via web scrape',
        })));
      }
    } catch (err) {
      console.error('Failed to fetch scraped data:', err);
    } finally {
      setLoadingScrape(false);
    }
  }, []);

  const fetchCommunityData = useCallback(async () => {
    setLoadingCommunity(true);
    try {
      const { data, error } = await supabase
        .from('road_reports')
        .select('*')
        .eq('is_active', true)
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      if (data) {
        setCommunityData(data.map((report: CommunityReport) => ({
          id: report.id,
          name: report.route_name,
          location: report.location,
          status: REPORT_TYPE_MAP[report.report_type] || 'unknown',
          statusText: `${report.report_type.replace('_', ' ')}${report.description ? ` — ${report.description}` : ''}`,
          updatedAt: getRelativeTime(report.created_at),
        })));
      }
    } catch (err) {
      console.error('Failed to fetch community data:', err);
    } finally {
      setLoadingCommunity(false);
    }
  }, []);

  const refreshAll = async () => {
    await Promise.all([fetchTrafficData(), fetchScrapeData(), fetchCommunityData()]);
    setLastRefreshed(new Date());
  };

  // Load data on mount
  useEffect(() => {
    fetchTrafficData();
    fetchCommunityData();
    // Don't auto-fetch scrape (it's slower/costly) — user triggers it
  }, [fetchTrafficData, fetchCommunityData]);

  const allConditions = [...trafficData, ...scrapeData, ...communityData];
  const restrictedCount = allConditions.filter(c => c.status === "restricted").length;
  const cautionCount = allConditions.filter(c => c.status === "caution").length;
  const isRefreshing = loadingTraffic || loadingScrape || loadingCommunity;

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
            onClick={refreshAll}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-3 w-3 mr-1 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh All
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
          {lastRefreshed && (
            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
              <Clock className="h-3 w-3" />
              Updated {lastRefreshed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 mb-3">
            <TabsTrigger value="traffic" className="text-xs">
              <Satellite className="h-3 w-3 mr-1" />
              Google Traffic
            </TabsTrigger>
            <TabsTrigger value="scrape" className="text-xs">
              <Globe className="h-3 w-3 mr-1" />
              BRO/NHAI
            </TabsTrigger>
            <TabsTrigger value="community" className="text-xs">
              <Users className="h-3 w-3 mr-1" />
              Community
            </TabsTrigger>
          </TabsList>

          <TabsContent value="traffic" className="space-y-2 mt-0">
            {loadingTraffic ? (
              <LoadingSkeleton />
            ) : trafficData.length > 0 ? (
              trafficData.map(cond => <ConditionCard key={cond.id} cond={cond} />)
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">
                No traffic data available. Click "Refresh All" to fetch live data.
              </p>
            )}
            <p className="text-xs text-muted-foreground text-center pt-1">
              📡 Real-time data from Google Maps Directions API
            </p>
          </TabsContent>

          <TabsContent value="scrape" className="space-y-2 mt-0">
            {loadingScrape ? (
              <LoadingSkeleton />
            ) : scrapeData.length > 0 ? (
              scrapeData.map(cond => <ConditionCard key={cond.id} cond={cond} />)
            ) : (
              <div className="text-center py-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Scrape BRO/NHAI websites for latest road advisories.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={fetchScrapeData}
                  disabled={loadingScrape}
                  className="text-xs"
                >
                  <Globe className="h-3 w-3 mr-1" />
                  Fetch BRO/NHAI Updates
                </Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground text-center pt-1">
              🔍 AI-parsed from BRO & NHAI web sources via Firecrawl
            </p>
          </TabsContent>

          <TabsContent value="community" className="space-y-2 mt-0">
            {loadingCommunity ? (
              <LoadingSkeleton />
            ) : communityData.length > 0 ? (
              communityData.map(cond => <ConditionCard key={cond.id} cond={cond} />)
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">
                No community reports in the last 24 hours. Use the ⊕ button to report a road condition.
              </p>
            )}
            <p className="text-xs text-muted-foreground text-center pt-1">
              👥 Crowdsourced from travellers — reports expire after 24h
            </p>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

function getRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default RoadWatchDashboard;
