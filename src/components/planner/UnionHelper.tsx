import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertTriangle,
  ArrowRight,
  MapPin,
  IndianRupee,
  Car,
  Users,
  Info,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";

/* ── Handover Points ─────────────────────────────────────────────── */

interface HandoverPoint {
  id: string;
  fromState: string;
  toState: string;
  handoverTown: string;
  note: string;
  parkingTip: string;
}

const HANDOVER_POINTS: HandoverPoint[] = [
  {
    id: "ghy-shillong",
    fromState: "Assam (Guwahati)",
    toState: "Meghalaya",
    handoverTown: "Nongpoh / Umiam",
    note: "Guwahati-registered vehicles can enter Meghalaya but local sightseeing in Shillong, Cherrapunji, and Dawki requires union taxis.",
    parkingTip: "Park at Police Bazaar multi-level or hotel parking in Shillong.",
  },
  {
    id: "shillong-dawki",
    fromState: "Meghalaya (Shillong)",
    toState: "Dawki / Bangladesh Border",
    note: "Only Meghalaya-registered union taxis allowed on the Shillong–Dawki stretch for day trips.",
    handoverTown: "Shillong (Police Bazaar Taxi Stand)",
    parkingTip: "Negotiate return fare upfront; shared taxis available.",
  },
  {
    id: "ghy-tawang",
    fromState: "Assam (Guwahati / Tezpur)",
    toState: "Arunachal Pradesh (Tawang)",
    handoverTown: "Bhalukpong Check Gate",
    note: "ILP required. Guwahati vehicles can proceed if ILP is valid, but beyond Bomdila local Sumo/shared cabs are more practical for Sela Pass.",
    parkingTip: "Accommodation parking usually available in Tawang town.",
  },
  {
    id: "dimapur-kohima",
    fromState: "Assam (Dimapur)",
    toState: "Nagaland (Kohima)",
    handoverTown: "Dimapur Railway Station Taxi Stand",
    note: "ILP required for non-Nagaland residents. Dimapur taxis operate up to Kohima. Beyond Kohima, hire local cabs.",
    parkingTip: "Limited street parking in Kohima; use hotel parking.",
  },
  {
    id: "ghy-kaziranga",
    fromState: "Assam (Guwahati)",
    toState: "Kaziranga National Park",
    handoverTown: "No handover needed",
    note: "Guwahati-registered vehicles are allowed. Jeep safaris inside the park use park-operated vehicles only.",
    parkingTip: "Park at your resort; safari jeeps depart from designated entry points.",
  },
  {
    id: "kohima-mon",
    fromState: "Nagaland (Kohima)",
    toState: "Mon District (Konyak territory)",
    handoverTown: "Mokokchung / Mon Town",
    note: "ILP required. Kohima taxis operate up to Mokokchung. Beyond Mokokchung, hire local cabs or shared Sumos to Mon. Roads are rough, especially post-monsoon.",
    parkingTip: "Limited parking in Mon; use guesthouse or homestay parking.",
  },
  {
    id: "itanagar-ziro",
    fromState: "Arunachal Pradesh (Itanagar)",
    toState: "Ziro Valley (Apatani plateau)",
    handoverTown: "Itanagar Taxi Stand / Naharlagun",
    note: "ILP required. Shared Sumos depart from Naharlagun. Private vehicles allowed but roads are narrow and winding. Local taxis available in Ziro for sightseeing.",
    parkingTip: "Park at your homestay in Ziro; local sightseeing is best done on foot or hired two-wheelers.",
  },
];

/* ── Union Rate Card ─────────────────────────────────────────────── */

interface UnionRate {
  route: string;
  vehicleType: string;
  estimatedFare: string;
  distance: string;
  note?: string;
}

const UNION_RATES: UnionRate[] = [
  { route: "Shillong → Cherrapunji", vehicleType: "Sumo / Taxi", estimatedFare: "₹2,500 – ₹3,000", distance: "~55 km", note: "Round trip; includes Nohkalikai & Seven Sisters Falls stops" },
  { route: "Shillong → Dawki", vehicleType: "Taxi", estimatedFare: "₹3,500 – ₹4,000", distance: "~82 km", note: "Round trip; Umngot River boating not included" },
  { route: "Shillong → Krang Suri Falls", vehicleType: "Taxi", estimatedFare: "₹4,000 – ₹4,500", distance: "~100 km", note: "Round trip; entry fee separate" },
  { route: "Shillong → Mawlynnong", vehicleType: "Taxi", estimatedFare: "₹3,000 – ₹3,500", distance: "~78 km", note: "Often combined with Dawki" },
  { route: "Shillong → Living Root Bridge (Nongriat)", vehicleType: "Taxi to Tyrna", estimatedFare: "₹2,000 – ₹2,500", distance: "~65 km", note: "Taxi to Tyrna village; 3,500-step trek down" },
  { route: "Guwahati → Shillong", vehicleType: "Shared Sumo", estimatedFare: "₹400 – ₹600 /person", distance: "~100 km", note: "Departs from Paltan Bazaar" },
  { route: "Guwahati → Shillong", vehicleType: "Reserved Taxi", estimatedFare: "₹3,000 – ₹3,500", distance: "~100 km" },
  { route: "Dimapur → Kohima", vehicleType: "Shared Sumo", estimatedFare: "₹300 – ₹500 /person", distance: "~74 km" },
  { route: "Tezpur → Tawang", vehicleType: "Shared Sumo", estimatedFare: "₹800 – ₹1,000 /person", distance: "~320 km", note: "12-14 hr journey; overnight halt at Bomdila common" },
  { route: "Shillong → Jowai (Krang Suri)", vehicleType: "Shared Sumo", estimatedFare: "₹250 – ₹400 /person", distance: "~65 km" },
  { route: "Dimapur → Mon", vehicleType: "Shared Sumo", estimatedFare: "₹800 – ₹1,200 /person", distance: "~290 km", note: "10-12 hr journey; road conditions vary seasonally" },
  { route: "Dimapur → Mon", vehicleType: "Reserved Taxi", estimatedFare: "₹8,000 – ₹10,000", distance: "~290 km", note: "ILP required; overnight halt at Mokokchung common" },
  { route: "Kohima → Mokokchung", vehicleType: "Shared Sumo", estimatedFare: "₹500 – ₹700 /person", distance: "~150 km", note: "6-7 hr journey via Wokha" },
  { route: "Kohima → Mokokchung", vehicleType: "Reserved Taxi", estimatedFare: "₹5,000 – ₹6,000", distance: "~150 km", note: "Road may be rough post-monsoon" },
  { route: "Itanagar → Ziro", vehicleType: "Shared Sumo", estimatedFare: "₹400 – ₹600 /person", distance: "~115 km", note: "4-5 hr journey; ILP required" },
  { route: "Itanagar → Ziro", vehicleType: "Reserved Taxi", estimatedFare: "₹4,000 – ₹5,000", distance: "~115 km", note: "Best during Ziro Music Festival (Sep)" },
  { route: "Tezpur → Dirang", vehicleType: "Shared Sumo", estimatedFare: "₹500 – ₹700 /person", distance: "~150 km", note: "6-7 hr journey; ILP checked at Bhalukpong" },
  { route: "Tezpur → Dirang", vehicleType: "Reserved Taxi", estimatedFare: "₹5,000 – ₹6,000", distance: "~150 km", note: "Scenic route via Bomdila; stop at Sela Pass" },
];

/* ── Component ───────────────────────────────────────────────────── */

interface UnionHelperProps {
  destination: string;
}

const UnionHelper = ({ destination }: UnionHelperProps) => {
  const [showAllRates, setShowAllRates] = useState(false);
  const lowerDest = destination.toLowerCase();

  // Find relevant handover points
  const relevantHandovers = destination.length > 2
    ? HANDOVER_POINTS.filter(
        (h) =>
          h.toState.toLowerCase().includes(lowerDest) ||
          h.fromState.toLowerCase().includes(lowerDest) ||
          h.handoverTown.toLowerCase().includes(lowerDest) ||
          lowerDest.includes(h.toState.split("(")[0].trim().toLowerCase())
      )
    : [];

  // Filter relevant rates
  const relevantRates = destination.length > 2
    ? UNION_RATES.filter((r) =>
        r.route.toLowerCase().includes(lowerDest) ||
        lowerDest.split(/[,\s]+/).some((w) => w.length > 2 && r.route.toLowerCase().includes(w))
      )
    : [];

  const displayedRates = showAllRates ? UNION_RATES : (relevantRates.length > 0 ? relevantRates : UNION_RATES.slice(0, 4));

  return (
    <div className="space-y-6">
      {/* Handover Alert */}
      {relevantHandovers.length > 0 && (
        <div className="space-y-3">
          {relevantHandovers.map((h) => (
            <Alert key={h.id} className="border-[hsl(var(--permit-alert))]/30 bg-[hsl(var(--permit-alert))]/5">
              <AlertTriangle className="h-5 w-5 text-[hsl(var(--permit-alert))]" />
              <AlertTitle className="flex items-center gap-2 text-sm font-bold">
                <span>Vehicle Handover Zone</span>
                <Badge variant="outline" className="text-xs border-[hsl(var(--permit-alert))]/40 text-[hsl(var(--permit-alert))]">
                  {h.handoverTown}
                </Badge>
              </AlertTitle>
              <AlertDescription className="mt-2 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Badge className="bg-muted text-muted-foreground text-xs">
                    <Car className="h-3 w-3 mr-1" />
                    {h.fromState}
                  </Badge>
                  <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Badge className="bg-[hsl(var(--earth))] text-[hsl(var(--earth-foreground))] text-xs">
                    <Users className="h-3 w-3 mr-1" />
                    {h.toState}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{h.note}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  <strong>Parking:</strong> {h.parkingTip}
                </p>
              </AlertDescription>
            </Alert>
          ))}
        </div>
      )}

      {/* Union Rate Card */}
      <Card className="border-[hsl(var(--earth))]/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-[hsl(var(--earth))]" />
            Union Taxi Rate Card
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Estimated official rates for common routes. Negotiate politely — these are guideline fares.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {relevantRates.length > 0 && !showAllRates && (
            <div className="flex items-center gap-2 text-xs text-[hsl(var(--forest))] font-medium">
              <Info className="h-3 w-3" />
              Showing rates relevant to "{destination}"
            </div>
          )}

          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="text-xs font-bold">Route</TableHead>
                  <TableHead className="text-xs font-bold">Vehicle</TableHead>
                  <TableHead className="text-xs font-bold">Est. Fare</TableHead>
                  <TableHead className="text-xs font-bold hidden sm:table-cell">Dist.</TableHead>
                  <TableHead className="text-xs font-bold hidden md:table-cell">Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedRates.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-sm font-medium">{r.route}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {r.vehicleType}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm font-bold text-[hsl(var(--forest))] whitespace-nowrap">
                      {r.estimatedFare}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">
                      {r.distance}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground hidden md:table-cell max-w-[200px]">
                      {r.note || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="w-full text-xs"
            onClick={() => setShowAllRates(!showAllRates)}
          >
            {showAllRates ? (
              <>
                <ChevronUp className="h-3 w-3 mr-1" />
                Show relevant rates only
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3 mr-1" />
                View all {UNION_RATES.length} routes
              </>
            )}
          </Button>

          <div className="p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground space-y-1">
            <p className="font-semibold text-foreground">💡 Pro Tips</p>
            <ul className="list-disc list-inside space-y-0.5">
              <li>Always confirm fares at the official taxi stand counter before boarding.</li>
              <li>Shared Sumos are the most budget-friendly option between cities.</li>
              <li>For sightseeing day-trips, negotiate a full-day package rather than per-stop pricing.</li>
              <li>Carry small denominations — many drivers don't carry change.</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default UnionHelper;
