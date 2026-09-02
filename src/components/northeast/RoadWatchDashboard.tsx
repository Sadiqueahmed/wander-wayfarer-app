/**
 * RoadWatchDashboard — "State of the Region" widget with five data tabs:
 * 1. Google Maps Traffic API (real-time congestion)
 * 2. BRO/NHAI scraping via Firecrawl + AI parsing
 * 3. Community-sourced reports from users
 * 4. Seasonal "Northeast Outlook" monthly forecast
 * 5. Infrastructure Health — major highway status
 */
import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Clock,
  RefreshCw,
  Navigation,
  Globe,
  Users,
  Satellite,
  CalendarDays,
  Route,
  CloudRain,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { REPORT_TYPE_MAP } from "./roadwatch/constants";
import { getRelativeTime } from "./roadwatch/utils";
import ConditionCard from "./roadwatch/ConditionCard";
import LoadingSkeleton from "./roadwatch/LoadingSkeleton";
import SeasonalOutlookTab from "./roadwatch/SeasonalOutlookTab";
import InfrastructureHealthTab from "./roadwatch/InfrastructureHealthTab";
import type { TrafficCondition, CommunityReport, RoadStatus, HighwayStatus } from "./roadwatch/types";

export type { RoadStatus } from "./roadwatch/types";

interface RoadWatchDashboardProps {
  filterRoute?: string[];
}

const RoadWatchDashboard = ({ filterRoute }: RoadWatchDashboardProps) => {
  const [activeTab, setActiveTab] = useState("outlook");
  const [trafficData, setTrafficData] = useState<TrafficCondition[]>([]);
  const [scrapeData, setScrapeData] = useState<TrafficCondition[]>([]);
  const [communityData, setCommunityData] = useState<TrafficCondition[]>([]);
  const [highwayData, setHighwayData] = useState<HighwayStatus[] | null>(null);
  const [loadingTraffic, setLoadingTraffic] = useState(false);
  const [loadingScrape, setLoadingScrape] = useState(false);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [loadingHighways, setLoadingHighways] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const fetchTrafficData = useCallback(async (includeHighways = false) => {
    setLoadingTraffic(true);
    if (includeHighways) setLoadingHighways(true);
    try {
      const body: any = {};
      if (filterRoute) body.routeIds = filterRoute;
      if (includeHighways) body.includeHighways = true;

      const { data, error } = await supabase.functions.invoke('road-traffic', { body });
      if (error) throw error;
      if (data?.data) {
        setTrafficData(data.data.map((item: any) => ({
          ...item,
          updatedAt: 'Just now',
        })));
      }
      if (data?.highways) {
        setHighwayData(data.highways);
      }
    } catch (err) {
      console.error('Failed to fetch traffic data:', err);
    } finally {
      setLoadingTraffic(false);
      setLoadingHighways(false);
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
    await Promise.all([fetchTrafficData(true), fetchScrapeData(), fetchCommunityData()]);
    setLastRefreshed(new Date());
  };

  const fetchHighwaysOnly = async () => {
    setLoadingHighways(true);
    try {
      const { data, error } = await supabase.functions.invoke('road-traffic', {
        body: { includeHighways: true, routeIds: [] },
      });
      if (error) throw error;
      if (data?.highways) setHighwayData(data.highways);
    } catch (err) {
      console.error('Failed to fetch highway data:', err);
    } finally {
      setLoadingHighways(false);
    }
  };

  useEffect(() => {
    fetchTrafficData();
    fetchCommunityData();
  }, [fetchTrafficData, fetchCommunityData]);

  // Auto-refresh highways every 10 minutes when infra tab is active
  useEffect(() => {
    if (activeTab !== "infra") return;
    // Fetch immediately if no data yet
    if (!highwayData) fetchHighwaysOnly();
    const interval = setInterval(fetchHighwaysOnly, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const allConditions = [...trafficData, ...scrapeData, ...communityData];
  const restrictedCount = allConditions.filter(c => c.status === "restricted").length;
  const cautionCount = allConditions.filter(c => c.status === "caution").length;
  const isRefreshing = loadingTraffic || loadingScrape || loadingCommunity || loadingHighways;

  // Monsoon Advisory: June (5) through September (8)
  const currentMonth = new Date().getMonth();
  const isMonsoonSeason = currentMonth >= 5 && currentMonth <= 8;

  return (
    <Card className="border-2 border-river/20">
      {/* Monsoon Advisory Banner */}
      {isMonsoonSeason && (
        <div className="mx-4 mt-4 flex items-start gap-3 p-3 rounded-lg bg-travel-warning/10 border border-travel-warning/30">
          <CloudRain className="h-5 w-5 text-travel-warning mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-foreground">🌧️ Monsoon Advisory (June – September)</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Heavy rainfall may cause landslides, road blocks, and bridge closures across Northeast hill routes — especially NH-13 (Tawang), NH-6 (Shillong–Cherrapunji), and NH-2 (Kohima–Imphal). Check conditions before departing and carry emergency supplies.
            </p>
          </div>
        </div>
      )}
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-safe animate-pulse" />
            <Navigation className="h-4 w-4 text-river" />
            <span>Northeast Outlook & Route Status</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={refreshAll}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-3 w-3 mr-1 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardTitle>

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
          <TabsList className="mb-3 flex w-full scroll-x justify-start md:grid md:grid-cols-5">
            <TabsTrigger value="outlook" className="text-xs">
              <CalendarDays className="h-3 w-3 mr-1" />
              Seasonal
            </TabsTrigger>
            <TabsTrigger value="infra" className="text-xs">
              <Route className="h-3 w-3 mr-1" />
              Highways
            </TabsTrigger>
            <TabsTrigger value="traffic" className="text-xs">
              <Satellite className="h-3 w-3 mr-1" />
              Live
            </TabsTrigger>
            <TabsTrigger value="scrape" className="text-xs">
              <Globe className="h-3 w-3 mr-1" />
              BRO
            </TabsTrigger>
            <TabsTrigger value="community" className="text-xs">
              <Users className="h-3 w-3 mr-1" />
              Reports
            </TabsTrigger>
          </TabsList>

          <TabsContent value="outlook" className="mt-0">
            <SeasonalOutlookTab />
          </TabsContent>

          <TabsContent value="infra" className="mt-0">
            <InfrastructureHealthTab
              liveData={highwayData}
              loading={loadingHighways}
              onRefresh={fetchHighwaysOnly}
            />
          </TabsContent>

          <TabsContent value="traffic" className="space-y-2 mt-0">
            {loadingTraffic ? (
              <LoadingSkeleton />
            ) : trafficData.length > 0 ? (
              trafficData.map(cond => <ConditionCard key={cond.id} cond={cond} />)
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">
                No traffic data available. Click "Refresh" to fetch live data.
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

export default RoadWatchDashboard;
