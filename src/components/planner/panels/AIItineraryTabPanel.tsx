import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Loader2, Square, Calendar, ArrowRight, Route, FileCheck } from "lucide-react";

interface AIItineraryTabPanelProps {
  generatingItinerary: boolean;
  aiItinerary: any;
  waypointCount: number;
  hasStartDate: boolean;
  hasEndDate: boolean;
  onGenerate: () => void;
  /** Cancel a running generation stream. */
  onAbort?: () => void;
  /** Called when the user wants to import AI days into DayByDay view. */
  onImportToDayByDay?: () => void;
  /** Whether there are importable AI days ready. */
  hasImportableDays?: boolean;
}

export default function AIItineraryTabPanel({
  generatingItinerary,
  aiItinerary,
  waypointCount,
  hasStartDate,
  hasEndDate,
  onGenerate,
  onAbort,
  onImportToDayByDay,
  hasImportableDays,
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
        <div className="flex gap-2 mb-4">
          {generatingItinerary ? (
            <>
              <Button
                className="flex-1 bg-primary text-white border-0"
                disabled
              >
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating Smart Itinerary…
              </Button>
              {onAbort && (
                <Button
                  variant="destructive"
                  onClick={onAbort}
                  className="shrink-0"
                >
                  <Square className="h-4 w-4 mr-1" />
                  Stop
                </Button>
              )}
            </>
          ) : (
            <Button
              onClick={onGenerate}
              disabled={waypointCount < 2 || !hasStartDate || !hasEndDate}
              className="w-full bg-primary text-white border-0"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Generate Smart Itinerary
            </Button>
          )}
        </div>

        {/* Import to Day-by-Day button */}
        {hasImportableDays && !generatingItinerary && onImportToDayByDay && (
          <Button
            variant="outline"
            onClick={onImportToDayByDay}
            className="w-full mb-4"
          >
            <Calendar className="h-4 w-4 mr-2" />
            Import to Day-by-Day view
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        )}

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
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    Day {day.day_number || idx + 1}: {day.location}
                    {day.drive_distance_km && (
                      <Badge variant="secondary" className="text-xs font-normal">
                        {Math.round(day.drive_distance_km)} km
                      </Badge>
                    )}
                  </CardTitle>
                  {day.date && (
                    <p className="text-xs text-muted-foreground">{day.date}</p>
                  )}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {day.morning?.activity && (
                    <div className="flex gap-2">
                      <span className="font-medium text-amber-500 w-20 shrink-0">Morning</span>
                      <span>{day.morning.activity}{day.morning.time ? ` (${day.morning.time})` : ''}</span>
                    </div>
                  )}
                  {day.afternoon?.activity && (
                    <div className="flex gap-2">
                      <span className="font-medium text-blue-500 w-20 shrink-0">Afternoon</span>
                      <span>{day.afternoon.activity}{day.afternoon.time ? ` (${day.afternoon.time})` : ''}</span>
                    </div>
                  )}
                  {day.evening?.activity && (
                    <div className="flex gap-2">
                      <span className="font-medium text-river w-20 shrink-0">Evening</span>
                      <span>{day.evening.activity}{day.evening.time ? ` (${day.evening.time})` : ''}</span>
                    </div>
                  )}
                  {day.accommodation?.suggestion && (
                    <div className="flex gap-2 pt-1 border-t">
                      <span className="font-medium text-emerald-500 w-20 shrink-0">Stay</span>
                      <span>{day.accommodation.suggestion}
                        {day.accommodation.estimated_cost ? ` — ₹${day.accommodation.estimated_cost.toLocaleString('en-IN')}` : ''}</span>
                    </div>
                  )}
                  {day.road_note && (
                    <p className="text-xs text-muted-foreground bg-muted/50 rounded p-2 mt-1">
                      <Route className="inline h-3 w-3 mr-1" aria-hidden="true" />{day.road_note}
                    </p>
                  )}
                  {day.permit_note && (
                    <p className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded p-2 mt-1">
                      <FileCheck className="inline h-3 w-3 mr-1" aria-hidden="true" />{day.permit_note}
                    </p>
                  )}
                  {day.notes && (
                    <p className="text-xs text-muted-foreground mt-1">{day.notes}</p>
                  )}
                </CardContent>
              </Card>
            ))}
            {aiItinerary.tips?.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <p className="text-sm font-medium mb-2">Tips</p>
                  <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-4">
                    {aiItinerary.tips.map((tip: string, i: number) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
