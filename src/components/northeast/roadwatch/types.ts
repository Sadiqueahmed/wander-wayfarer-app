export type RoadStatus = "clear" | "restricted" | "caution" | "unknown";

export interface TrafficCondition {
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

export interface CommunityReport {
  id: string;
  report_type: string;
  route_name: string;
  location: string;
  description: string | null;
  severity: string;
  created_at: string;
  upvotes: number;
}

export interface SeasonalOutlook {
  id: string;
  region: string;
  month: string;
  advice: string;
  intensity: "ideal" | "good" | "caution" | "avoid";
  details: string;
}

export interface HighwayStatus {
  id: string;
  name: string;
  route: string;
  from: string;
  to: string;
  status: RoadStatus;
  statusText: string;
  recommendation: string;
  trafficDuration?: string;
  normalDuration?: string;
  distance?: string;
}
