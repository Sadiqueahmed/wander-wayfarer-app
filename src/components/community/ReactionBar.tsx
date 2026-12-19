import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Smile } from "lucide-react";
import { REACTION_META, ReactionType, usePostReactions } from "@/hooks/useReactions";
import { cn } from "@/lib/utils";

const ReactionIcon = ({ type, className }: { type: ReactionType; className?: string }) => {
  const { icon: Icon, color } = REACTION_META[type];
  return <Icon className={cn(color, className)} fill="currentColor" fillOpacity={0.15} aria-hidden="true" />;
};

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
          aria-label={total > 0 ? `Reactions (${total})` : "React"}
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
            <ReactionIcon type={mine} className="h-4 w-4" />
          ) : topThree.length ? (
            <span className="flex -space-x-1">
              {topThree.map(([t]) => (
                <span key={t} className="flex h-5 w-5 items-center justify-center rounded-full bg-card ring-1 ring-border">
                  <ReactionIcon type={t} className="h-3 w-3" />
                </span>
              ))}
            </span>
          ) : (
            <Smile className="h-4 w-4" />
          )}
          {/* A 0 reads as an empty app (R1.61d): show the count from 1. */}
          {total > 0 && <span className="text-xs">{total}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-1.5 flex gap-1" side="top" align="start">
        {(Object.keys(REACTION_META) as ReactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handlePick(t)}
            aria-label={REACTION_META[t].label}
            className={`flex h-9 w-9 items-center justify-center hover:scale-125 transition-transform rounded ${
              mine === t ? "bg-primary/10" : ""
            }`}
            title={REACTION_META[t].label}
          >
            <ReactionIcon type={t} className="h-5 w-5" />
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
};

export default ReactionBar;
