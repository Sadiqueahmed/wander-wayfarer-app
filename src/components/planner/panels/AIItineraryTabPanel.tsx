import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2 } from "lucide-react";

interface AIItineraryTabPanelProps {
  generatingItinerary: boolean;
  aiItinerary: any;
  waypointCount: number;
  hasStartDate: boolean;
  hasEndDate: boolean;
  onGenerate: () => void;
}

export default function AIItineraryTabPanel({
  generatingItinerary,
  aiItinerary,
  waypointCount,
  hasStartDate,
  hasEndDate,
  onGenerate,
}: AIItineraryTabPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Sparkles className="h-5 w-5 mr-2" />
          AI-Generated Itinerary
        </CardTitle>
        <p className="text-sm text-muted-foreground mt-1">
          Let AI create a detailed day-by-day plan with activities, timings, and recommendations based on your route.
        </p>
      </CardHeader>
      <CardContent>
        <Button
          onClick={onGenerate}
          disabled={generatingItinerary || waypointCount < 2 || !hasStartDate || !hasEndDate}
          className="w-full mb-4 gradient-hero text-white border-0"
        >
          {generatingItinerary ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Generating Smart Itinerary...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 mr-2" />
              Generate Smart Itinerary
            </>
          )}
        </Button>

        {!hasStartDate || !hasEndDate ? (
          <div className="p-4 bg-muted rounded-lg text-center text-sm text-muted-foreground">
            Please set start and end dates in Trip Settings to generate an itinerary
          </div>
        ) : waypointCount < 2 ? (
          <div className="p-4 bg-muted rounded-lg text-center text-sm text-muted-foreground">
            Add at least start and end locations to generate an itinerary
          </div>
        ) : null}

        {aiItinerary && (
          <div className="space-y-4">
            {aiItinerary.days?.map((day: any, idx: number) => (
              <Card key={idx}>
                <CardHeader>
                  <CardTitle className="text-lg">Day {day.day_number}: {day.location}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div><strong>Morning:</strong> {day.morning?.activity} ({day.morning?.time})</div>
                  <div><strong>Afternoon:</strong> {day.afternoon?.activity} ({day.afternoon?.time})</div>
                  <div><strong>Evening:</strong> {day.evening?.activity} ({day.evening?.time})</div>
                  <div className="text-sm text-muted-foreground mt-2">{day.notes}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
