/** Settings → Blocked (P6.5): who you've blocked, with Unblock. */
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Ban, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useBlockUser, useBlocks } from "@/hooks/useModeration";
import { blockErrorMessage } from "@/lib/moderation";

const BlockedPeople = () => {
  const { data = [], isLoading, error } = useBlocks();
  const unblock = useBlockUser();

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5" aria-labelledby="blocked-heading">
      <div>
        <h2 id="blocked-heading" className="font-display text-xl text-foreground">
          Blocked
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You and the people here don't see each other's posts, comments or stories. They can't message, follow or friend
          you. They aren't told when you block or unblock them.
        </p>
      </div>

      {isLoading ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      ) : error ? (
        <p className="py-6 text-sm text-destructive">Couldn't load your blocked list.</p>
      ) : data.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          <Ban className="h-4 w-4" aria-hidden="true" /> You haven't blocked anyone. Use the ··· menu on a post, comment or
          profile if you need to.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((b) => {
            const name = b.full_name?.trim() || "Traveller";
            return (
              <li key={b.blocked_id} className="flex items-center gap-3 py-3">
                <Avatar className="h-9 w-9">
                  {b.avatar_url && <AvatarImage src={b.avatar_url} alt="" />}
                  <AvatarFallback className="bg-muted text-xs">{name.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <Link to={`/user/${b.blocked_id}`} className="block truncate text-sm font-medium hover:underline">
                    {name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Blocked {new Date(b.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={unblock.isPending}
                  onClick={() =>
                    unblock.mutate(
                      { userId: b.blocked_id, block: false },
                      {
                        onSuccess: () => toast.success(`${name} is unblocked.`),
                        onError: (err) => toast.error(blockErrorMessage(err)),
                      },
                    )
                  }
                >
                  Unblock
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default BlockedPeople;
