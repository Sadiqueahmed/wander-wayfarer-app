import { useState, useRef, useEffect } from "react";
import { useTripInviteChat } from "@/hooks/useTripInviteChat";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, MessageCircle } from "lucide-react";
import ModerationMenu from "@/components/moderation/ModerationMenu";

interface TripInviteChatProps {
  tripInviteId: string;
  organizerName?: string;
}

const TripInviteChat = ({ tripInviteId, organizerName }: TripInviteChatProps) => {
  const { messages, isLoading, sendMessage, hasEarlier, loadingEarlier, loadEarlier } = useTripInviteChat(tripInviteId);
  const [text, setText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  // Distance from the bottom when "Show earlier" was tapped, to keep your place.
  const keepFromBottom = useRef<number | null>(null);

  // Auto-scroll on new messages; stay put after loading earlier ones.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (keepFromBottom.current !== null) {
      el.scrollTop = el.scrollHeight - keepFromBottom.current;
      keepFromBottom.current = null;
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const showEarlier = () => {
    const el = scrollRef.current;
    if (el) keepFromBottom.current = el.scrollHeight - el.scrollTop;
    loadEarlier();
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage.mutate(trimmed);
    setText("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[360px] border rounded-lg bg-muted/30 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-background flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">
          Chat with {organizerName || "Organizer"}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          Real-time • {messages.length} message{messages.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-start gap-2">
                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                <div className="space-y-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-8 w-48 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-sm">
            <MessageCircle className="h-8 w-8 mb-2 opacity-40" />
            <p>No messages yet</p>
            <p className="text-xs">Start the conversation!</p>
          </div>
        ) : (
          <>
          {hasEarlier && (
            <div className="flex justify-center">
              <Button variant="ghost" size="sm" className="min-h-11 text-muted-foreground" disabled={loadingEarlier} onClick={showEarlier}>
                {loadingEarlier ? "Loading…" : "Show earlier messages"}
              </Button>
            </div>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2 animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
              <Avatar className="h-7 w-7 shrink-0">
                <AvatarImage src={msg.sender?.avatar_url || "/placeholder.svg"} />
                <AvatarFallback className="text-[11px]">
                  {(msg.sender?.full_name || "?").substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-medium">{msg.sender?.full_name || "Anonymous"}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <div className="mt-0.5 flex items-start gap-1">
                  <div className="bg-background border rounded-lg px-3 py-2 text-sm max-w-[320px] break-words">
                    {msg.content}
                  </div>
                  <ModerationMenu
                    targetType="trip_message"
                    targetId={msg.id}
                    ownerId={msg.sender_id}
                    ownerName={msg.sender?.full_name}
                    className="desk:h-7 desk:w-7"
                    label="More options for this message"
                  />
                </div>
              </div>
            </div>
          ))}
          </>
        )}
      </div>

      {/* Input */}
      <div className="px-3 py-2 border-t bg-background flex gap-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          className="text-sm h-9"
        />
        <Button
          size="sm"
          onClick={handleSend}
          disabled={!text.trim() || sendMessage.isPending}
          className="h-9 w-9 p-0 shrink-0"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default TripInviteChat;
