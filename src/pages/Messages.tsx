import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import {
  MessageSquare, Send, ArrowLeft, CheckCircle2, Search, Circle
} from "lucide-react";
import { useConversations, useDirectMessages, useGetOrCreateConversation } from "@/hooks/useDirectMessages";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { useBlockUser, useIsBlocked } from "@/hooks/useModeration";

const Messages = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [userId, setUserId] = useState<string | null>(null);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(searchParams.get("chat"));
  const [messageInput, setMessageInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { conversationsQuery, totalUnread } = useConversations(userId);
  const { messagesQuery, sendMessage } = useDirectMessages(activeConvoId, userId);
  const getOrCreate = useGetOrCreateConversation(userId);
  const conversations = conversationsQuery.data || [];
  const messages = messagesQuery.data || [];

  // Handle ?with= param (open/create convo with specific user)
  const withUserId = searchParams.get("with");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) { navigate("/auth"); return; }
      setUserId(data.session.user.id);
    });
  }, [navigate]);

  useEffect(() => {
    if (withUserId && userId && !activeConvoId) {
      getOrCreate.mutate(withUserId, {
        onSuccess: (convoId) => {
          setActiveConvoId(convoId);
          setSearchParams({ chat: convoId }, { replace: true });
        },
      });
    }
  }, [withUserId, userId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const activeConvo = conversations.find((c) => c.id === activeConvoId);
  const otherId = activeConvo?.other_user?.user_id ?? null;
  const otherName = activeConvo?.other_user?.full_name || "Traveller";
  const iBlocked = useIsBlocked(otherId);
  const unblock = useBlockUser();

  const handleSend = () => {
    if (!messageInput.trim() || iBlocked) return;
    const text = messageInput;
    sendMessage.mutate(text, {
      onError: (err) => {
        setMessageInput(text);
        toast.error(
          (err as { code?: string })?.code === "42501"
            ? "This message can't be sent. You may no longer be able to message each other."
            : "Couldn't send. Please try again.",
        );
      },
    });
    setMessageInput("");
  };

  const filteredConversations = searchTerm
    ? conversations.filter((c) =>
        c.other_user?.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : conversations;

  if (!userId) {
    return (
      <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
        <Header />
        <div className="flex items-center justify-center h-96">
          <div
            className="h-10 w-10 rounded-full border-2 border-t-transparent animate-spin"
            style={{ borderColor: "hsl(var(--brand))", borderTopColor: "transparent" }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "hsl(var(--background))" }}>
      <Header />

      <div className="flex-1 container mx-auto px-4 py-6 max-w-5xl">
        <motion.div
          className="flex items-center gap-3 mb-5"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, hsl(var(--espresso)), hsl(var(--espresso)))",
              boxShadow: "0 4px 12px hsl(var(--espresso) / 0.25)",
            }}
          >
            <MessageSquare className="h-5 w-5 text-white" />
          </div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--foreground))" }}
          >
            Messages
          </h1>
          {totalUnread > 0 && (
            <span
              className="text-xs font-bold px-2 py-0.5 rounded-full"
              style={{
                background: "hsl(0, 72%, 51%)",
                color: "#fff",
              }}
            >
              {totalUnread}
            </span>
          )}
        </motion.div>

        <motion.div
          className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-4 h-[calc(100vh-220px)]"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
        >
          {/* ─── Conversation List ─── */}
          <div
            className={`flex flex-col overflow-hidden rounded-xl ${activeConvoId ? "hidden md:flex" : "flex"}`}
            style={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--muted))",
              boxShadow: "0 1px 3px hsl(var(--espresso) / 0.06), 0 4px 16px hsl(var(--espresso) / 0.04)",
            }}
          >
            <div className="p-3" style={{ borderBottom: "1px solid hsl(var(--muted))" }}>
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                  style={{ color: "hsl(var(--muted-foreground))" }}
                />
                <input
                  placeholder="Search friends..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-10 w-full rounded-lg border-0 pl-9 pr-3 text-base desk:h-9 desk:text-sm"
                  style={{
                    background: "hsl(var(--card))",
                    color: "hsl(var(--foreground))",
                  }}
                />
              </div>
            </div>
            <ScrollArea className="flex-1">
              {conversationsQuery.isLoading ? (
                <div className="p-6 text-center text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Loading...
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-8 text-center">
                  <MessageSquare className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--paper))" }} />
                  <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>No conversations yet</p>
                  <p className="text-xs mt-1" style={{ color: "hsl(35, 15%, 65%)" }}>
                    Message a friend from their profile!
                  </p>
                </div>
              ) : (
                filteredConversations.map((convo) => (
                  <button
                    key={convo.id}
                    onClick={() => {
                      setActiveConvoId(convo.id);
                      setSearchParams({ chat: convo.id }, { replace: true });
                    }}
                    className="w-full text-left px-4 py-3 flex gap-3 items-center transition-all duration-200"
                    style={{
                      borderBottom: "1px solid hsl(var(--muted))",
                      background: activeConvoId === convo.id
                        ? "hsla(38, 80%, 55%, 0.06)"
                        : "transparent",
                    }}
                    onMouseEnter={(e) => {
                      if (activeConvoId !== convo.id) {
                        (e.currentTarget as HTMLElement).style.background = "hsl(35, 20%, 98%)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background =
                        activeConvoId === convo.id ? "hsla(38, 80%, 55%, 0.06)" : "transparent";
                    }}
                  >
                    <div className="relative">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={convo.other_user?.avatar_url || undefined} />
                        <AvatarFallback
                          className="text-sm font-semibold"
                          style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
                        >
                          {(convo.other_user?.full_name || "U")[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {convo.unread_count > 0 && (
                        <div
                          className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full text-[11px] flex items-center justify-center px-1 font-bold"
                          style={{ background: "hsl(0, 72%, 51%)", color: "#fff" }}
                        >
                          {convo.unread_count}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <span
                          className={`text-sm truncate ${convo.unread_count > 0 ? "font-bold" : "font-medium"}`}
                          style={{ color: "hsl(var(--foreground))" }}
                        >
                          {convo.other_user?.full_name || "Traveller"}
                        </span>
                        {convo.other_user?.is_verified && (
                          <CheckCircle2 className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--safe))" }} />
                        )}
                      </div>
                      {convo.last_message && (
                        <p
                          className={`text-xs truncate ${convo.unread_count > 0 ? "font-medium" : ""}`}
                          style={{
                            color: convo.unread_count > 0 ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                          }}
                        >
                          {convo.last_message}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {formatDistanceToNow(new Date(convo.last_message_at), { addSuffix: false })}
                    </span>
                  </button>
                ))
              )}
            </ScrollArea>
          </div>

          {/* ─── Message Thread ─── */}
          <div
            className={`flex flex-col overflow-hidden rounded-xl ${!activeConvoId ? "hidden md:flex" : "flex"}`}
            style={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--muted))",
              boxShadow: "0 1px 3px hsl(var(--espresso) / 0.06), 0 4px 16px hsl(var(--espresso) / 0.04)",
            }}
          >
            {!activeConvoId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8">
                <MessageSquare className="h-16 w-16 mb-4" style={{ color: "hsl(var(--paper))" }} />
                <p className="font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Select a conversation</p>
                <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Choose a friend to start chatting</p>
              </div>
            ) : (
              <>
                {/* Chat Header */}
                <div
                  className="flex min-w-0 items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4"
                  style={{
                    borderBottom: "1px solid hsl(var(--muted))",
                    background: "hsl(var(--card))",
                  }}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className="md:hidden h-9 w-9 flex-shrink-0 p-0"
                    aria-label="Back to conversations"
                    onClick={() => {
                      setActiveConvoId(null);
                      setSearchParams({}, { replace: true });
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  {activeConvo && (
                    <button
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80 transition-opacity"
                      onClick={() => navigate(`/user/${activeConvo.other_user?.user_id}`)}
                    >
                      <Avatar className="h-9 w-9 flex-shrink-0">
                        <AvatarImage src={activeConvo.other_user?.avatar_url || undefined} />
                        <AvatarFallback
                          className="text-xs font-semibold"
                          style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
                        >
                          {(activeConvo.other_user?.full_name || "U")[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p
                          className="flex min-w-0 items-center gap-1 text-sm font-semibold leading-tight"
                          style={{ color: "hsl(var(--foreground))" }}
                        >
                          <span className="truncate">{activeConvo.other_user?.full_name || "Traveller"}</span>
                          {activeConvo.other_user?.is_verified && (
                            <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--safe))" }} aria-label="Verified" />
                          )}
                        </p>
                        <p className="truncate text-xs leading-tight" style={{ color: "hsl(var(--muted-foreground))" }}>
                          View profile
                        </p>
                      </div>
                    </button>
                  )}
                  {activeConvo && otherId && (
                    <ModerationMenu
                      targetType="user"
                      targetId={otherId}
                      ownerId={otherId}
                      ownerName={otherName}
                      className="ml-auto flex-shrink-0"
                      label={`More options for ${otherName}`}
                    />
                  )}
                </div>

                {/* Messages */}
                <ScrollArea className="flex-1 px-4 py-3">
                  <div className="space-y-3">
                    {messages.map((msg) => {
                      const isMine = msg.sender_id === userId;
                      return (
                        <div key={msg.id} className={`group flex items-end gap-1 ${isMine ? "justify-end" : "justify-start"}`}>
                          <div
                            className="max-w-[80%] px-3.5 py-2 text-sm sm:max-w-[70%]"
                            style={{
                              borderRadius: isMine ? "1rem 1rem 0.25rem 1rem" : "1rem 1rem 1rem 0.25rem",
                              background: isMine ? "hsl(var(--primary))" : "hsl(var(--muted))",
                              color: isMine ? "hsl(var(--primary-foreground))" : "hsl(var(--foreground))",
                              border: isMine ? "1px solid transparent" : "1px solid hsl(var(--border))",
                            }}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            <p
                              className={`mt-1 text-[11px] tabular-nums ${isMine ? "text-right" : "text-left"}`}
                              style={{
                                color: isMine ? "hsl(var(--primary-foreground) / 0.8)" : "hsl(var(--muted-foreground))",
                              }}
                            >
                              {new Date(msg.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                          {!isMine && !msg.id.startsWith("optimistic-") && (
                            <ModerationMenu
                              targetType="message"
                              targetId={msg.id}
                              ownerId={msg.sender_id}
                              ownerName={otherName}
                              allowBlock={false}
                              className="h-7 w-7 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                              label="Report this message"
                            />
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>

                {/* Input */}
                <div className="p-3" style={{ borderTop: "1px solid hsl(var(--muted))" }}>
                  {iBlocked ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <span>You blocked {otherName}. Unblock to message again.</span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={unblock.isPending}
                        onClick={() =>
                          unblock.mutate(
                            { userId: otherId!, block: false },
                            { onSuccess: () => toast.success(`${otherName} is unblocked.`) },
                          )
                        }
                      >
                        Unblock
                      </Button>
                    </div>
                  ) : (
                  <form
                    onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                    className="flex gap-2"
                  >
                    <input
                      placeholder="Type a message..."
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value.slice(0, 2000))}
                      aria-label="Message"
                      className="min-w-0 flex-1 h-11 px-4 rounded-xl text-base desk:text-sm"
                      style={{
                        border: "1px solid hsl(var(--border))",
                        background: "hsl(var(--background))",
                        color: "hsl(var(--foreground))",
                      }}
                      autoFocus
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-11 w-11 flex-shrink-0 rounded-xl border-0 p-0"
                      aria-label="Send"
                      style={{
                        background: "hsl(var(--primary))",
                        color: "hsl(var(--primary-foreground))",
                      }}
                      disabled={!messageInput.trim() || sendMessage.isPending}
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                  )}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Messages;
