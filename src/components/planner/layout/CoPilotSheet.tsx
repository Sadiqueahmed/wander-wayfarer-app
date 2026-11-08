import { useState } from "react";
import { Sheet } from "@/components/design";
import CoPilotPanel from "@/components/planner/CoPilotPanel";
import { AIItineraryTabPanel, RecommendationsTabPanel } from "@/components/planner/panels";
import { cn } from "@/lib/utils";
import type { Planner } from "./types";

type Mode = "itinerary" | "chat" | "suggest";

const MODES: [Mode, string][] = [
  ["itinerary", "Itinerary"],
  ["chat", "Ask"],
  ["suggest", "Suggest stops"],
];

interface Props {
  tp: Planner;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportDays: () => void;
  onSplitDay: (dayNumber: number) => void;
}

/**
 * The AI help, in one place beside the plan: draft an itinerary, ask the
 * co-pilot, or get stop suggestions. (P4.2 merges these into one conversation.)
 */
const CoPilotSheet = ({ tp, open, onOpenChange, onImportDays, onSplitDay }: Props) => {
  const [mode, setMode] = useState<Mode>("itinerary");

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Co-pilot" description="AI help with your itinerary, questions and stops." className="sm:max-w-lg">
      <div role="tablist" aria-label="Co-pilot" className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {MODES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={cn(
              "flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              mode === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "itinerary" && (
        <AIItineraryTabPanel
          generatingItinerary={tp.generatingItinerary}
          aiItinerary={tp.aiItinerary}
          waypointCount={tp.waypoints.length}
          hasStartDate={!!tp.tripData.startDate}
          hasEndDate={!!tp.tripData.endDate}
          onGenerate={tp.generateAIItinerary}
          onAbort={tp.abortItinerary}
          hasImportableDays={!!tp.aiItineraryAsDays?.length}
          onImportToDayByDay={onImportDays}
        />
      )}
      {mode === "chat" && <CoPilotPanel tripContext={tp.copilotContext} onAddStop={tp.addStopByName} onSplitDay={onSplitDay} />}
      {mode === "suggest" && (
        <RecommendationsTabPanel
          generatingRecommendations={tp.generatingRecommendations}
          aiRecommendations={tp.aiRecommendations}
          onGenerate={tp.getDestinationRecommendations}
          onAddToRoute={tp.addRecommendationAsWaypoint}
        />
      )}
    </Sheet>
  );
};

export default CoPilotSheet;
