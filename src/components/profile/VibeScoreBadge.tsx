/**
 * VibeScoreBadge — Shows a user's average vibe rating and top tags.
 */
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface VibeScoreBadgeProps {
  userId: string;
  compact?: boolean;
}

const VibeScoreBadge = ({ userId, compact = false }: VibeScoreBadgeProps) => {
  const [score, setScore] = useState<{ avg_rating: number; total_ratings: number; top_tags: string[] } | null>(null);

  useEffect(() => {
    (supabase as any).rpc("get_user_vibe_score", { _user_id: userId }).then(({ data }: any) => {
      if (data?.[0] && data[0].total_ratings > 0) setScore(data[0]);
    });
  }, [userId]);

  if (!score) return null;

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className="text-xs gap-1 cursor-help border-amber-400/30 text-amber-600">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {score.avg_rating}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p className="font-medium">{score.avg_rating}/5 Vibe Score ({score.total_ratings} ratings)</p>
          {score.top_tags?.length > 0 && (
            <p className="text-xs text-muted-foreground mt-1">{score.top_tags.join(", ")}</p>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star
            key={s}
            className={`h-4 w-4 ${s <= Math.round(score.avg_rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/20"}`}
          />
        ))}
        <span className="text-sm font-medium ml-1">{score.avg_rating}</span>
        <span className="text-xs text-muted-foreground">({score.total_ratings})</span>
      </div>
      {score.top_tags?.length > 0 && (
        <div className="flex gap-1 flex-wrap">
          {score.top_tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="secondary" className="text-[10px]">{tag}</Badge>
          ))}
        </div>
      )}
    </div>
  );
};

export default VibeScoreBadge;
