import { useEffect, useState } from "react";
import { Check, CheckCircle2, Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet } from "@/components/design";
import { useFriendRequests } from "@/hooks/useFriendRequests";
import { GROUP_MAX_PEOPLE, GROUP_TITLE_MAX, cleanGroupTitle, validGroupTitle } from "@/lib/messages";
import { cn } from "@/lib/utils";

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
  /** "create": a name and friends; "add": friends only. */
  mode: "create" | "add";
  /** Already in the group: not shown. */
  excludeIds?: string[];
  /** People already in the group, you included, for the 50 cap. */
  currentCount?: number;
  pending: boolean;
  onConfirm: (picked: string[], title: string) => void;
}

/** Pick friends for a new group, or to add to one. Groups are friends-only (the database checks it too). */
const PickFriendsSheet = ({ open, onOpenChange, me, mode, excludeIds = [], currentCount = 1, pending, onConfirm }: Props) => {
  const { friendsQuery } = useFriendRequests(open ? me : null);
  const [term, setTerm] = useState("");
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!open) {
      setTerm("");
      setTitle("");
      setPicked([]);
    }
  }, [open]);

  const exclude = new Set(excludeIds);
  const friends = ((friendsQuery.data ?? []) as Friend[])
    .filter((f) => !exclude.has(f.user_id))
    .sort((a, b) => (a.full_name || "").localeCompare(b.full_name || ""));
  const q = term.trim().toLowerCase();
  const shown = q ? friends.filter((f) => f.full_name?.toLowerCase().includes(q)) : friends;

  const room = GROUP_MAX_PEOPLE - currentCount;
  const full = picked.length >= room;
  const toggle = (id: string) =>
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length >= room ? now : [...now, id]));

  const canSend = picked.length > 0 && (mode === "add" || validGroupTitle(title)) && !pending;
  const confirmLabel =
    mode === "create"
      ? pending ? "Creating…" : "Create group"
      : pending ? "Adding…" : picked.length > 1 ? `Add ${picked.length} people` : "Add";

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "create" ? "New group" : "Add people"}
      description={
        mode === "create"
          ? "Name the group and pick friends to ride and chat with."
          : "Add friends to this group. They'll see the messages so far."
      }
      footer={
        <Button className="h-11 w-full" disabled={!canSend} onClick={() => onConfirm(picked, cleanGroupTitle(title))}>
          {confirmLabel}
        </Button>
      }
    >
      {mode === "create" && (
        <label className="mb-4 block">
          <span className="mb-1.5 block text-sm font-medium text-foreground">Group name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, GROUP_TITLE_MAX))}
            placeholder="Sunday riders"
            maxLength={GROUP_TITLE_MAX}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
          />
        </label>
      )}

      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-foreground">Friends</span>
        {picked.length > 0 && (
          <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {picked.length} picked{full ? ` · ${GROUP_MAX_PEOPLE} people max` : ""}
          </span>
        )}
      </div>
      <label className="relative mb-2 block">
        <span className="sr-only">Search friends</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search friends"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-10 w-full rounded-full border-0 bg-muted pl-9 pr-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
        />
      </label>

      {friendsQuery.isLoading ? (
        <div className="space-y-1" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      ) : friends.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {mode === "add" ? "All your friends are already in this group." : "No friends yet. Add riders from their profile first."}
        </p>
      ) : shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No friends match "{term.trim()}".</p>
      ) : (
        <ul aria-label="Friends" className="-mx-2">
          {shown.map((f) => {
            const name = f.full_name || "Rider";
            const on = picked.includes(f.user_id);
            const disabled = !on && full;
            return (
              <li key={f.user_id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={disabled}
                  onClick={() => toggle(f.user_id)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors",
                    on ? "bg-primary/10" : "hover:bg-muted/70",
                    disabled && "opacity-50",
                  )}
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
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                    )}
                  >
                    {on && <Check className="h-4 w-4" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
};

export default PickFriendsSheet;
