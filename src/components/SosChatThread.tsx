import { useState, useRef, useEffect } from "react";
import { useSosChat } from "@/hooks/useSosChat";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Send, MessageCircle } from "lucide-react";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

interface SosChatThreadProps {
  sosId: string;
  requesterId: string;
}

const SosChatThread = ({ sosId, requesterId }: SosChatThreadProps) => {
  const [text, setText] = useState("");
  const { messagesQuery, sendMessage } = useSosChat(sosId);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: currentUser } = useQuery({
    queryKey: ["current-user"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user;
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesQuery.data]);

  const handleSend = () => {
    if (!text.trim()) return;
    sendMessage.mutate(text.trim(), { onSuccess: () => setText("") });
  };

  return (
    <div className="border-t pt-3 mt-3 space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <MessageCircle className="h-3.5 w-3.5" />
        Coordination Chat
      </div>

      <ScrollArea className="max-h-48 pr-2">
        <div className="space-y-2">
          {messagesQuery.isLoading ? (
            <>
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-8 w-1/2 ml-auto" />
            </>
          ) : messagesQuery.data?.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-3">
              No messages yet — start coordinating!
            </p>
          ) : (
            messagesQuery.data?.map((msg) => {
              const isMe = msg.user_id === currentUser?.id;
              const isRequester = msg.user_id === requesterId;
              return (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${isMe ? "flex-row-reverse" : ""}`}
                >
                  <Avatar className="h-6 w-6 shrink-0">
                    <AvatarImage
                      src={msg.profile?.avatar_url || "/placeholder.svg"}
                    />
                    <AvatarFallback className="text-[11px]">
                      {(msg.profile?.full_name || "?")[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div
                    className={`rounded-lg px-3 py-1.5 max-w-[75%] ${
                      isMe
                        ? "bg-primary text-primary-foreground"
                        : isRequester
                        ? "bg-destructive/10 border border-destructive/20"
                        : "bg-muted"
                    }`}
                  >
                    <p className="text-[11px] font-medium opacity-70">
                      {isMe
                        ? "You"
                        : msg.profile?.full_name || "Rider"}
                      {isRequester && !isMe && " (SOS)"}
                    </p>
                    <p className="text-xs break-words">{msg.content}</p>
                    <p className="text-[11px] opacity-50 mt-0.5">
                      {formatDistanceToNow(new Date(msg.created_at), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  {/* Report only: during an SOS nobody is blocked out of the chat. */}
                  <ModerationMenu
                    targetType="sos_message"
                    targetId={msg.id}
                    ownerId={msg.user_id}
                    ownerName={msg.profile?.full_name}
                    allowBlock={false}
                    className="h-8 w-8 desk:h-7 desk:w-7"
                    label="More options for this message"
                  />
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="flex gap-2">
        <Input
          placeholder="Type a message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          className="flex-1 h-8 text-xs"
        />
        <Button
          size="sm"
          className="h-8 w-8 p-0"
          onClick={handleSend}
          disabled={!text.trim() || sendMessage.isPending}
        >
          <Send className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
};

export default SosChatThread;
