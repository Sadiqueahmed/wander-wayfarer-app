import { usePostPoll } from "@/hooks/usePolls";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { BarChart3, Check } from "lucide-react";

interface Props {
  postId: string;
}

const PollBlock = ({ postId }: Props) => {
  const { pollQuery, vote } = usePostPoll(postId);
  const poll = pollQuery.data;
  if (!poll) return null;

  const voted = !!poll.my_vote_option_id;
  const expired = poll.expires_at && new Date(poll.expires_at) < new Date();
  const showResults = voted || expired;

  return (
    <div className="mb-4 rounded-lg border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-4 w-4 text-primary" />
        <h4 className="font-semibold">{poll.question}</h4>
      </div>
      <div className="space-y-2">
        {poll.options.map((opt) => {
          const pct = poll.total_votes ? Math.round((opt.votes / poll.total_votes) * 100) : 0;
          const isMine = poll.my_vote_option_id === opt.id;
          if (showResults) {
            return (
              <div key={opt.id} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className={`flex items-center gap-1.5 ${isMine ? "font-semibold text-primary" : ""}`}>
                    {isMine && <Check className="h-3.5 w-3.5" />}
                    {opt.label}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {pct}% · {opt.votes}
                  </span>
                </div>
                <Progress value={pct} className="h-1.5" />
              </div>
            );
          }
          return (
            <Button
              key={opt.id}
              variant="outline"
              className="w-full justify-start"
              disabled={vote.isPending}
              onClick={() => vote.mutate({ pollId: poll.id, optionId: opt.id })}
            >
              {opt.label}
            </Button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {poll.total_votes} vote{poll.total_votes !== 1 ? "s" : ""}
        {expired && " · Closed"}
      </p>
    </div>
  );
};

export default PollBlock;
