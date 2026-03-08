/**
 * CompatibilityBadge — Shows match % between current user and post author based on interest_tags.
 */
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface CompatibilityBadgeProps {
  authorId: string;
}

const CompatibilityBadge = ({ authorId }: CompatibilityBadgeProps) => {
  const [score, setScore] = useState<number | null>(null);
  const [sharedInterests, setSharedInterests] = useState<string[]>([]);

  useEffect(() => {
    const compute = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || user.id === authorId) return;

      // Fetch both profiles' interest_tags
      const { data: profiles } = await (supabase as any)
        .from("profiles")
        .select("user_id, interest_tags")
        .in("user_id", [user.id, authorId]);

      if (!profiles || profiles.length < 2) return;

      const myProfile = profiles.find((p: any) => p.user_id === user.id);
      const theirProfile = profiles.find((p: any) => p.user_id === authorId);

      const myTags: string[] = myProfile?.interest_tags || [];
      const theirTags: string[] = theirProfile?.interest_tags || [];

      if (myTags.length === 0 || theirTags.length === 0) return;

      const shared = myTags.filter((t: string) => theirTags.includes(t));
      const union = [...new Set([...myTags, ...theirTags])];
      const pct = Math.round((shared.length / union.length) * 100);

      if (pct > 0) {
        setScore(pct);
        setSharedInterests(shared);
      }
    };
    compute();
  }, [authorId]);

  if (!score) return null;

  const color =
    score >= 75 ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" :
    score >= 50 ? "bg-primary/10 text-primary border-primary/30" :
    "bg-amber-500/10 text-amber-600 border-amber-500/30";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className={`text-[10px] gap-0.5 cursor-help ${color}`}>
          <Sparkles className="h-2.5 w-2.5" />
          {score}% Match
        </Badge>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[200px]">
        <p className="text-xs font-medium">Compatibility Score: {score}%</p>
        {sharedInterests.length > 0 && (
          <p className="text-xs text-muted-foreground mt-1">
            Shared: {sharedInterests.join(", ")}
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  );
};

export default CompatibilityBadge;
