import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageCircle, SquarePen } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import ConversationList from "@/components/messages/ConversationList";
import MessageThread from "@/components/messages/MessageThread";
import NewMessageDialog from "@/components/messages/NewMessageDialog";
import PickFriendsSheet from "@/components/messages/PickFriendsSheet";
import { useCreateGroup } from "@/hooks/useGroupChats";
import { groupErrorMessage } from "@/lib/messages";
import { useAuth } from "@/hooks/useAuth";
import { useConversations, useGetOrCreateConversation } from "@/hooks/useDirectMessages";
import { isNative } from "@/lib/native/platform";
import { useAppChrome } from "@/lib/native/appChrome";
import { cn } from "@/lib/utils";

/**
 * Messages: a full-height chat screen under the fixed header.
 * Desktop: chats on the left, the open chat on the right.
 * Phones: the chat list, or one open chat (full screen, no bottom tabs).
 * The list leaves room for the bottom tabs, which are fixed (MobileBottomNav).
 */
const LIST_HEIGHT = isNative()
  ? "h-[calc(100dvh-3.5rem-max(env(safe-area-inset-bottom,0px),8px))]"
  : "h-[calc(100dvh-3.5rem-max(env(safe-area-inset-bottom,0px),8px))] md:h-[100dvh]";

const Messages = () => {
  const { user } = useAuth();
  const me = user?.id ?? null;
  const [params, setParams] = useSearchParams();
  const activeId = params.get("chat");
  const withUser = params.get("with");
  const [picking, setPicking] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const { conversationsQuery, totalUnread, groupsReady } = useConversations(me);
  const createGroup = useCreateGroup();
  const getOrCreate = useGetOrCreateConversation(me);
  const conversations = conversationsQuery.data ?? [];
  const active = conversations.find((c) => c.id === activeId);

  const openChat = (id: string, replace = false) => setParams({ chat: id }, { replace });
  const closeChat = () => setParams({}, { replace: true });

  const startWith = (userId: string, replace = false) =>
    getOrCreate.mutate(userId, {
      onSuccess: (id) => {
        setPicking(false);
        openChat(id, replace);
      },
      onError: () => {
        toast.error("Couldn't open this chat. You can message riders you're friends with.");
        if (replace) closeChat();
      },
    });

  // /messages?with=<user> (the Message button on a profile) opens or creates that chat.
  useEffect(() => {
    if (withUser && me && !activeId && !getOrCreate.isPending) startWith(withUser, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per ?with= target
  }, [withUser, me, activeId]);

  const startGroup = (members: string[], title: string) =>
    createGroup.mutate(
      { title, members },
      {
        onSuccess: (id) => {
          setCreatingGroup(false);
          openChat(id);
        },
        onError: (e) => toast.error(groupErrorMessage(e)),
      },
    );

  const chatOpen = !!activeId || !!withUser;

  // The app (P11.8 B6b, 17-messages): the list has New message on the bar; an open chat
  // brings its own header (back, face, name), so the app's bar and the tabs step aside.
  const app = isNative();
  const newButton = useCallback(
    (iconClassName: string) => (
      <button type="button" onClick={() => setPicking(true)} className={iconClassName} aria-label="New message">
        <SquarePen className="h-5 w-5" aria-hidden="true" />
      </button>
    ),
    [],
  );
  const chrome = useMemo(() => (chatOpen ? { hideBar: true, hideTabs: true } : { barAction: newButton }), [chatOpen, newButton]);
  useAppChrome(app ? chrome : null);

  return (
    <div className={cn("flex flex-col bg-background", chatOpen ? "h-[100dvh]" : LIST_HEIGHT)}>
      <Header />
      <main className={cn("flex min-h-0 flex-1 flex-col", app ? (chatOpen ? "pt-0" : "pt-14") : "pt-16 lg:pt-[4.5rem]")}>
        <div className="mx-auto flex min-h-0 w-full min-w-0 max-w-6xl flex-1 md:px-4 md:pb-4 md:pt-4">
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden md:grid md:grid-cols-[340px_1fr] md:rounded-2xl md:border md:border-border md:shadow-sm lg:grid-cols-[380px_1fr]">
            <ConversationList
              className={cn("min-w-0 flex-1 md:flex md:border-r md:border-border", chatOpen ? "hidden" : "flex")}
              conversations={conversations}
              loading={!me || conversationsQuery.isLoading}
              error={conversationsQuery.isError && !conversationsQuery.data}
              onRetry={() => conversationsQuery.refetch()}
              me={me ?? ""}
              activeId={activeId}
              totalUnread={totalUnread}
              onOpen={(id) => openChat(id)}
              onNew={() => setPicking(true)}
              app={app}
            />

            {activeId && me ? (
              <MessageThread key={activeId} conversationId={activeId} conversation={active} me={me} onBack={closeChat} />
            ) : chatOpen ? (
              <div className="flex flex-1 items-center justify-center bg-background text-sm text-muted-foreground">Opening chat…</div>
            ) : (
              <div className="hidden flex-1 flex-col items-center justify-center bg-background px-8 text-center md:flex">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                  <MessageCircle className="h-8 w-8 text-muted-foreground" />
                </span>
                <p className="mt-4 font-display text-xl text-foreground">Your messages</p>
                <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                  Pick a chat on the left, or message a rider you've added as a friend.
                </p>
                <Button className="mt-5 rounded-full" onClick={() => setPicking(true)}>
                  <SquarePen className="mr-2 h-4 w-4" /> New message
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>

      {me && (
        <NewMessageDialog
          open={picking}
          onOpenChange={setPicking}
          me={me}
          onPick={(id) => startWith(id)}
          onNewGroup={
            groupsReady
              ? () => {
                  setPicking(false);
                  setCreatingGroup(true);
                }
              : undefined
          }
        />
      )}
      {me && groupsReady && (
        <PickFriendsSheet
          open={creatingGroup}
          onOpenChange={setCreatingGroup}
          me={me}
          mode="create"
          pending={createGroup.isPending}
          onConfirm={startGroup}
        />
      )}
    </div>
  );
};

export default Messages;
