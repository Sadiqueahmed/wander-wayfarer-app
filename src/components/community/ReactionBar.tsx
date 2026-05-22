import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Smile } from "lucide-react";
import { REACTION_META, ReactionType, usePostReactions } from "@/hooks/useReactions";

interface Props {
  postId: string;
}

const ReactionBar = ({ postId }: Props) => {
  const { reactionsQuery, setReaction } = usePostReactions(postId);
  const [open, setOpen] = useState(false);
  const data = reactionsQuery.data;
  const mine = data?.mine ?? null;
  const total = data?.total ?? 0;

  const topThree = (Object.entries(data?.counts || {}) as [ReactionType, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const handlePick = (t: ReactionType) => {
    setReaction.mutate(mine === t ? null : t);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={`gap-1.5 ${mine ? "text-primary" : "text-muted-foreground hover:text-primary"}`}
          onClick={(e) => {
            // quick-tap = toggle heart; long-press / second click opens picker handled by Popover
            if (!mine && !open) {
              e.preventDefault();
              setReaction.mutate("heart");
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setOpen(true);
          }}
        >
          {mine ? (
            <span className="text-base leading-none">{REACTION_META[mine].emoji}</span>
          ) : topThree.length ? (
            <span className="flex -space-x-1">
              {topThree.map(([t]) => (
                <span key={t} className="text-sm leading-none">{REACTION_META[t].emoji}</span>
              ))}
            </span>
          ) : (
            <Smile className="h-4 w-4" />
          )}
          <span className="text-xs">{total}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-1.5 flex gap-1" side="top" align="start">
        {(Object.keys(REACTION_META) as ReactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handlePick(t)}
            className={`text-2xl hover:scale-125 transition-transform p-1 rounded ${
              mine === t ? "bg-primary/10" : ""
            }`}
            title={REACTION_META[t].label}
          >
            {REACTION_META[t].emoji}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
};

export default ReactionBar;
