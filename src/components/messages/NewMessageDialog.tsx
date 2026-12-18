import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Search, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useFriendRequests } from "@/hooks/useFriendRequests";

interface Friend {
  user_id: string;
  full_name?: string | null;
  avatar_url?: string | null;
  location?: string | null;
  is_verified?: boolean | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  me: string;
  onPick: (userId: string) => void;
  /** Shown once the database has group chats. */
  onNewGroup?: () => void;
}

/** Pick a friend to message. Messages are between friends (the database checks it too). */
const NewMessageDialog = ({ open, onOpenChange, me, onPick, onNewGroup }: Props) => {
  const { friendsQuery } = useFriendRequests(open ? me : null);
  const [term, setTerm] = useState("");
  const friends = ((friendsQuery.data ?? []) as Friend[])
    .slice()
    .sort((a, b) => (a.full_name || "").localeCompare(b.full_name || ""));
  const q = term.trim().toLowerCase();
  const shown = q ? friends.filter((f) => f.full_name?.toLowerCase().includes(q)) : friends;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80dvh] flex-col gap-0 p-0 sm:max-w-md">
        <DialogHeader className="px-5 pb-3 pt-5 text-left">
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>Message a rider you've added as a friend.</DialogDescription>
        </DialogHeader>
        <div className="px-5 pb-3">
          <label className="relative block">
            <span className="sr-only">Search friends</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              autoFocus
              placeholder="Search friends"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="h-10 w-full rounded-full border-0 bg-muted pl-9 pr-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {onNewGroup && (
            <button
              type="button"
              onClick={onNewGroup}
              className="mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted/70"
            >
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary" aria-hidden="true">
                <Users className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">New group</span>
                <span className="block truncate text-xs text-muted-foreground">Chat with up to 49 friends at once</span>
              </span>
            </button>
          )}
          {friendsQuery.isLoading ? (
            <div className="space-y-1 px-3" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <Skeleton className="h-3.5 w-1/2" />
                </div>
              ))}
            </div>
          ) : friends.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              <p>No friends yet.</p>
              <p className="mt-1">
                Find riders in{" "}
                <Link to="/community" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => onOpenChange(false)}>
                  Community
                </Link>{" "}
                and add them from their profile.
              </p>
            </div>
          ) : shown.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No friends match "{term.trim()}".</p>
          ) : (
            <ul>
              {shown.map((f) => {
                const name = f.full_name || "Traveller";
                return (
                  <li key={f.user_id}>
                    <button
                      type="button"
                      onClick={() => onPick(f.user_id)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted/70"
                    >
                      <Avatar className="h-10 w-10 flex-shrink-0">
                        <AvatarImage src={f.avatar_url || undefined} alt="" />
                        <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">{name[0]?.toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1 font-medium text-foreground">
                          <span className="truncate">{name}</span>
                          {f.is_verified && <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-safe" aria-label="Verified" />}
                        </span>
                        {f.location && <span className="block truncate text-xs text-muted-foreground">{f.location}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NewMessageDialog;
