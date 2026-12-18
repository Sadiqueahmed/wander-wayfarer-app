import type { ReactNode } from "react";
import { Calculator, Calendar, MapPin, Route } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DayByDay from "@/components/planner/DayByDay";
import type { DayPlan } from "@/types";
import BudgetTab from "./BudgetTab";
import RouteTab from "./RouteTab";
import type { Planner, PlannerTab } from "./types";

interface Props {
  tp: Planner;
  tab: PlannerTab;
  onTabChange: (tab: PlannerTab) => void;
  /** Days pushed in from the co-pilot (an imported itinerary or a split day). */
  importedDays: DayPlan[] | null;
  onOpenTools: () => void;
  /** Tablet only: the map as a fourth tab. */
  map?: ReactNode;
  /** Bump to add an empty stop in Route (the app's "+ Stop"). */
  addStopSignal?: number;
}

const TAB_CLASS = "min-w-0 flex-1 gap-1.5 rounded-lg px-2 [&_svg]:shrink-0 data-[state=active]:bg-background data-[state=active]:shadow-sm";

/** The planner's three tabs: Route · Days · Budget. */
const PlannerTabs = ({ tp, tab, onTabChange, importedDays, onOpenTools, map, addStopSignal }: Props) => (
  <Tabs value={tab} onValueChange={(v) => onTabChange(v as PlannerTab)} className="w-full">
    <TabsList className="flex h-auto w-full gap-1 rounded-xl bg-muted p-1">
      <TabsTrigger value="route" className={TAB_CLASS}>
        <Route className="h-4 w-4" aria-hidden="true" />
        Route
      </TabsTrigger>
      <TabsTrigger value="days" className={TAB_CLASS}>
        <Calendar className="h-4 w-4" aria-hidden="true" />
        Days
      </TabsTrigger>
      <TabsTrigger value="budget" className={TAB_CLASS}>
        <Calculator className="h-4 w-4" aria-hidden="true" />
        Budget
      </TabsTrigger>
      {map && (
        <TabsTrigger value="map" className={TAB_CLASS}>
          <MapPin className="h-4 w-4" aria-hidden="true" />
          Map
        </TabsTrigger>
      )}
    </TabsList>

    <div className="mt-4">
      {/* Route stays mounted so the route planner keeps its state between tabs. */}
      <TabsContent value="route" forceMount className="mt-0 data-[state=inactive]:hidden">
        <RouteTab tp={tp} addStopSignal={addStopSignal} />
      </TabsContent>
      <TabsContent value="days" forceMount className="mt-0 data-[state=inactive]:hidden">
        <DayByDay
          waypoints={tp.waypoints}
          routeData={tp.routeData}
          durationMin={tp.adjustedDuration}
          overnightIds={tp.overnightIds}
          startDate={tp.tripData.startDate}
          onDaysChange={tp.setDayPlans}
          importedDays={importedDays}
        />
      </TabsContent>
      <TabsContent value="budget" className="mt-0">
        <BudgetTab tp={tp} onOpenTools={onOpenTools} />
      </TabsContent>
      {map && (
        <TabsContent value="map" className="mt-0">
          {map}
        </TabsContent>
      )}
    </div>
  </Tabs>
);

export default PlannerTabs;
