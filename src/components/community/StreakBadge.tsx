import { Flame } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useStreak } from "@/hooks/useStreak";

const StreakBadge = () => {
  const { streakQuery } = useStreak();
  const s = streakQuery.data;
  if (!s) return null;
  return (
    <Card className="p-3 flex items-center gap-3 bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/30">
      <div className="rounded-full bg-orange-500/20 p-2">
        <Flame className="h-5 w-5 text-orange-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-tight">
          {s.current_streak} day streak {s.current_streak >= 3 && "🔥"}
        </p>
        <p className="text-xs text-muted-foreground">
          Longest: {s.longest_streak} · Total: {s.total_check_ins} days
        </p>
      </div>
    </Card>
  );
};

export default StreakBadge;
