import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calculator, Bed, Utensils, Fuel, Star, Route, Loader2 } from "lucide-react";

interface BudgetTabPanelProps {
  generatingBudget: boolean;
  aiBudget: any;
  waypointCount: number;
  onGenerate: () => void;
}

export default function BudgetTabPanel({
  generatingBudget,
  aiBudget,
  waypointCount,
  onGenerate,
}: BudgetTabPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Calculator className="h-5 w-5 mr-2" />
          AI Budget Breakdown
        </CardTitle>
        <p className="text-sm text-muted-foreground mt-1">
          Get a detailed cost estimate for accommodation, food, fuel, and activities based on your trip details.
        </p>
      </CardHeader>
      <CardContent>
        <Button
          onClick={onGenerate}
          disabled={generatingBudget || waypointCount < 1}
          className="w-full mb-4 bg-primary text-primary-foreground border-0"
        >
          {generatingBudget ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Calculating Budget...
            </>
          ) : (
            <>
              <Calculator className="h-4 w-4 mr-2" />
              Generate Budget Breakdown
            </>
          )}
        </Button>

        {waypointCount < 1 && (
          <div className="p-4 bg-muted rounded-lg text-center text-sm text-muted-foreground">
            Add destinations to generate a budget breakdown
          </div>
        )}

        {aiBudget && (
          <div className="space-y-4">
            <div className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg border border-primary/20">
              <div className="text-3xl font-bold text-primary">₹{aiBudget.total_estimated_cost?.toLocaleString()}</div>
              <div className="text-sm text-muted-foreground mt-1">Total Estimated Cost</div>
            </div>
            {aiBudget.categories && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm mb-3">Category Breakdown</h4>
                <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded">
                  <span className="flex items-center gap-2"><Bed className="h-4 w-4" />Accommodation</span>
                  <span className="font-semibold">₹{aiBudget.categories.accommodation?.total?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded">
                  <span className="flex items-center gap-2"><Utensils className="h-4 w-4" />Food</span>
                  <span className="font-semibold">₹{aiBudget.categories.food?.total?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded">
                  <span className="flex items-center gap-2"><Fuel className="h-4 w-4" />Fuel</span>
                  <span className="font-semibold">₹{aiBudget.categories.fuel?.total?.toLocaleString()}</span>
                </div>
                {aiBudget.categories.tolls && (
                  <div className="flex justify-between p-3 border-b hover:bg-muted/50 transition-colors rounded" data-testid="ai-budget-tolls">
                    <span className="flex items-center gap-2"><Route className="h-4 w-4" />Tolls</span>
                    <span className="font-semibold">₹{aiBudget.categories.tolls.total?.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between p-3 hover:bg-muted/50 transition-colors rounded">
                  <span className="flex items-center gap-2"><Star className="h-4 w-4" />Activities</span>
                  <span className="font-semibold">₹{aiBudget.categories.activities?.total?.toLocaleString()}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
