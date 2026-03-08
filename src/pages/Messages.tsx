import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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

  const handleSend = () => {
    if (!messageInput.trim()) return;
    sendMessage.mutate(messageInput);
    setMessageInput("");
  };

  const activeConvo = conversations.find((c) => c.id === activeConvoId);

  const filteredConversations = searchTerm
    ? conversations.filter((c) =>
        c.other_user?.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : conversations;

  if (!userId) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-6 max-w-5xl">
        <div className="flex items-center gap-3 mb-4">
          <MessageSquare className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Messages</h1>
          {totalUnread > 0 && (
            <Badge variant="destructive" className="text-xs">{totalUnread}</Badge>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-4 h-[calc(100vh-220px)]">
          {/* Conversation List */}
          <Card className={`flex flex-col overflow-hidden ${activeConvoId ? "hidden md:flex" : "flex"}`}>
            <div className="p-3 border-b">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search friends..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
            </div>
            <ScrollArea className="flex-1">
              {conversationsQuery.isLoading ? (
                <div className="p-6 text-center text-sm text-muted-foreground">Loading...</div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  <MessageSquare className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p>No conversations yet</p>
                  <p className="text-xs mt-1">Message a friend from their profile!</p>
                </div>
              ) : (
                filteredConversations.map((convo) => (
                  <button
                    key={convo.id}
                    onClick={() => {
                      setActiveConvoId(convo.id);
                      setSearchParams({ chat: convo.id }, { replace: true });
                    }}
                    className={`w-full text-left px-4 py-3 border-b last:border-0 flex gap-3 items-center hover:bg-muted/50 transition-colors ${
                      activeConvoId === convo.id ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="relative">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={convo.other_user?.avatar_url || undefined} />
                        <AvatarFallback className="bg-primary/10 text-primary text-sm">
                          {(convo.other_user?.full_name || "U")[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {convo.unread_count > 0 && (
                        <div className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center px-1">
                          {convo.unread_count}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <span className={`text-sm truncate ${convo.unread_count > 0 ? "font-bold" : "font-medium"}`}>
                          {convo.other_user?.full_name || "Traveller"}
                        </span>
                        {convo.other_user?.is_verified && <CheckCircle2 className="h-3 w-3 text-accent flex-shrink-0" />}
                      </div>
                      {convo.last_message && (
                        <p className={`text-xs truncate ${convo.unread_count > 0 ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                          {convo.last_message}
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground flex-shrink-0">
                      {formatDistanceToNow(new Date(convo.last_message_at), { addSuffix: false })}
                    </span>
                  </button>
                ))
              )}
            </ScrollArea>
          </Card>

          {/* Message Thread */}
          <Card className={`flex flex-col overflow-hidden ${!activeConvoId ? "hidden md:flex" : "flex"}`}>
            {!activeConvoId ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8">
                <MessageSquare className="h-16 w-16 mb-4 opacity-20" />
                <p className="font-medium">Select a conversation</p>
                <p className="text-sm">Choose a friend to start chatting</p>
              </div>
            ) : (
              <>
                {/* Chat Header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="md:hidden h-8 w-8 p-0"
                    onClick={() => {
                      setActiveConvoId(null);
                      setSearchParams({}, { replace: true });
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  {activeConvo && (
                    <button
                      className="flex items-center gap-2 hover:opacity-80"
                      onClick={() => navigate(`/user/${activeConvo.other_user?.user_id}`)}
                    >
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={activeConvo.other_user?.avatar_url || undefined} />
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">
                          {(activeConvo.other_user?.full_name || "U")[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-left">
                        <p className="text-sm font-semibold flex items-center gap-1">
                          {activeConvo.other_user?.full_name || "Traveller"}
                          {activeConvo.other_user?.is_verified && <CheckCircle2 className="h-3 w-3 text-accent" />}
                        </p>
                      </div>
                    </button>
                  )}
                </div>

                {/* Messages */}
                <ScrollArea className="flex-1 px-4 py-3">
                  <div className="space-y-3">
                    {messages.map((msg) => {
                      const isMine = msg.sender_id === userId;
                      return (
                        <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                              isMine
                                ? "bg-primary text-primary-foreground rounded-br-md"
                                : "bg-muted rounded-bl-md"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            <p className={`text-[10px] mt-1 ${isMine ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                              {new Date(msg.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>

                {/* Input */}
                <div className="border-t p-3">
                  <form
                    onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                    className="flex gap-2"
                  >
                    <Input
                      placeholder="Type a message..."
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value.slice(0, 2000))}
                      className="flex-1"
                      autoFocus
                    />
                    <Button type="submit" size="sm" className="gap-1.5 px-4" disabled={!messageInput.trim() || sendMessage.isPending}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </div>
              </>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
};

export default Messages;
