import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Star, Gem, ShieldAlert, Route, Loader2, Lightbulb, CalendarDays, Wallet } from "lucide-react";

interface RecommendationsTabPanelProps {
  generatingRecommendations: boolean;
  aiRecommendations: any;
  onGenerate: () => void;
  onAddToRoute: (rec: any) => void;
}

export default function RecommendationsTabPanel({
  generatingRecommendations,
  aiRecommendations,
  onGenerate,
  onAddToRoute,
}: RecommendationsTabPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Star className="h-5 w-5 mr-2" />
          AI Northeast India Recommendations
        </CardTitle>
        <p className="text-sm text-muted-foreground mt-1">
          Discover unexplored Northeast India gems — personalized from our database of 50+ destinations plus AI-discovered hidden spots.
        </p>
      </CardHeader>
      <CardContent>
        <Button
          onClick={onGenerate}
          disabled={generatingRecommendations}
          className="w-full mb-4 bg-primary text-primary-foreground border-0"
        >
          {generatingRecommendations ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Discovering Northeast Gems...
            </>
          ) : (
            <>
              <Star className="h-4 w-4 mr-2" />
              Get NE Recommendations
            </>
          )}
        </Button>
        {aiRecommendations?.recommendations && (
          <div className="space-y-3">
            {aiRecommendations.overall_tips && aiRecommendations.overall_tips.length > 0 && (
              <Card className="bg-muted/50 border-dashed">
                <CardContent className="p-4">
                  <h4 className="font-semibold text-sm mb-2">Travel tips</h4>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {aiRecommendations.overall_tips.map((tip: string, i: number) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
            {aiRecommendations.recommendations.map((rec: any, idx: number) => (
              <Card key={idx} className="hover:border-primary/40 transition-colors">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{rec.name}</h4>
                      {rec.discovery_status === 'hidden_gem' && (
                        <Badge variant="secondary" className="text-xs bg-safe/10 text-safe">
                          <Gem className="h-3 w-3 mr-1" />Hidden Gem
                        </Badge>
                      )}
                      {rec.discovery_status === 'off_the_map' && (
                        <Badge variant="secondary" className="text-xs bg-brand/10 text-primary">
                          Off the beaten path
                        </Badge>
                      )}
                      {rec.permit_required && (
                        <Badge variant="outline" className="text-xs">
                          <ShieldAlert className="h-3 w-3 mr-1" />Permit
                        </Badge>
                      )}
                    </div>
                    <Badge className="bg-primary text-primary-foreground border-0">{rec.match_score}% Match</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{rec.location}, {rec.state}</p>
                  <p className="text-sm mt-2">{rec.description}</p>
                  {rec.why_recommended && (
                    <p className="text-sm text-primary mt-2"><Lightbulb className="inline h-3.5 w-3.5 mr-1" aria-hidden="true" />{rec.why_recommended}</p>
                  )}
                  <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground flex-wrap">
                    {rec.best_time_to_visit && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" aria-hidden="true" />{rec.best_time_to_visit}</span>}
                    {rec.estimated_cost_per_day && <span className="inline-flex items-center gap-1"><Wallet className="h-3 w-3" aria-hidden="true" />₹{rec.estimated_cost_per_day}/day</span>}
                    {rec.best_for && rec.best_for.length > 0 && (
                      <div className="flex gap-1">
                        {rec.best_for.slice(0, 3).map((tag: string, i: number) => (
                          <Badge key={i} variant="outline" className="text-xs">{tag}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3 w-full border-primary/30 hover:bg-primary/10 text-primary"
                    onClick={() => onAddToRoute(rec)}
                  >
                    <Route className="h-4 w-4 mr-2" />
                    Plan this route
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
