import { useState } from "react";
import { CheckCircle2, RefreshCw, Search, SquarePen, WifiOff } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import GroupAvatar from "@/components/messages/GroupAvatar";
import { groupPreviewLine, inboxTime, isGroupLike, previewLine } from "@/lib/messages";
import type { Conversation } from "@/hooks/useDirectMessages";

interface Props {
  conversations: Conversation[];
  loading: boolean;
  /** The chats couldn't load (and none are cached): say so, don't claim there are none. */
  error?: boolean;
  onRetry?: () => void;
  me: string;
  activeId: string | null;
  totalUnread: number;
  onOpen: (id: string) => void;
  onNew: () => void;
  /** The app (P11.8 B6b): the bar holds the title and New message, so no title row here. */
  app?: boolean;
  className?: string;
}

/** The inbox: newest chat first, unread in bold with a count. */
const ConversationList = ({ conversations, loading, error = false, onRetry, me, activeId, totalUnread, onOpen, onNew, className, app = false }: Props) => {
  const [term, setTerm] = useState("");
  const q = term.trim().toLowerCase();
  const nameOf = (c: Conversation) =>
    isGroupLike(c.kind) ? c.title || (c.kind === "convoy" ? "Convoy" : "Group") : c.other_user?.full_name || "Traveller";
  const shown = q ? conversations.filter((c) => nameOf(c).toLowerCase().includes(q)) : conversations;

  return (
    <section aria-label="Chats" className={cn("flex min-h-0 flex-col", app ? "bg-background" : "bg-card", className)}>
      <div className={cn("flex items-center gap-2 px-4 pb-2 pt-4", app && "hidden")}>
        <h1 className="font-display text-2xl leading-none text-foreground">Messages</h1>
        {totalUnread > 0 && (
          <span
            className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold tabular-nums text-primary-foreground"
            aria-label={`${totalUnread} unread`}
          >
            {totalUnread}
          </span>
        )}
        <Button variant="ghost" size="icon" className="ml-auto h-10 w-10 rounded-full" onClick={onNew} aria-label="New message">
          <SquarePen className="h-5 w-5" />
        </Button>
      </div>

      <div className={cn("px-4 pb-3", app && "pt-3")}>
        <label className="relative block">
          <span className="sr-only">Search chats</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search chats"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className="h-10 w-full rounded-full border-0 bg-muted pl-9 pr-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {loading ? (
          <div className="space-y-1 px-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 px-2 py-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="px-6 py-10 text-center" role="alert">
            <WifiOff className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 font-medium text-foreground">Couldn't load your chats</p>
            <p className="mt-1 text-sm text-muted-foreground">Check your signal and try again.</p>
            {onRetry && (
              <Button variant="outline" className="mt-4 rounded-full" onClick={onRetry}>
                <RefreshCw className="mr-2 h-4 w-4" /> Try again
              </Button>
            )}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="font-medium text-foreground">No chats yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Message a rider you've added as a friend.</p>
            <Button className="mt-4 rounded-full" onClick={onNew}>
              <SquarePen className="mr-2 h-4 w-4" /> New message
            </Button>
          </div>
        ) : shown.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No chats match "{term.trim()}".</p>
        ) : (
          <ul className="px-2 pb-2">
            {shown.map((c) => {
              const group = isGroupLike(c.kind);
              const name = nameOf(c);
              const unread = c.unread_count > 0;
              const active = c.id === activeId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(c.id)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors",
                      active ? "bg-primary/10" : "hover:bg-muted/70",
                    )}
                  >
                    {group ? (
                      <GroupAvatar className="h-12 w-12" convoy={c.kind === "convoy"} />
                    ) : (
                      <Avatar className="h-12 w-12 flex-shrink-0">
                        <AvatarImage src={c.other_user?.avatar_url || undefined} alt="" />
                        <AvatarFallback className="bg-muted font-semibold text-foreground">{name[0]?.toUpperCase()}</AvatarFallback>
                      </Avatar>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={cn("flex min-w-0 items-center gap-1 text-[15px] text-foreground", unread ? "font-semibold" : "font-medium")}>
                          <span className="truncate">{name}</span>
                          {!group && c.other_user?.is_verified && (
                            <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-safe" aria-label="Verified" />
                          )}
                        </span>
                        <span className={cn("ml-auto flex-shrink-0 text-xs tabular-nums", unread ? "font-semibold text-primary" : "text-muted-foreground")}>
                          {inboxTime(c.last_message_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={cn("min-w-0 flex-1 truncate text-sm", unread ? "font-medium text-foreground" : "text-muted-foreground")}>
                          {group
                            ? groupPreviewLine({ content: c.last_message, sender_id: c.last_sender_id }, me, c.last_sender_name)
                            : previewLine({ content: c.last_message, sender_id: c.last_sender_id }, me)}
                        </span>
                        {unread && (
                          <span
                            className="flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground"
                            aria-label={`${c.unread_count} unread`}
                          >
                            {c.unread_count}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};

export default ConversationList;
