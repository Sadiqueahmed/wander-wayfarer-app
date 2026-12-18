import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowLeft, Check, CheckCheck, CheckCircle2, Clock3 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import MessageComposer from "@/components/messages/MessageComposer";
import GroupAvatar from "@/components/messages/GroupAvatar";
import GroupInfoSheet from "@/components/messages/GroupInfoSheet";
import ChatPhoto from "@/components/messages/ChatPhoto";
import { usePhotosReady } from "@/hooks/useChatPhotos";
import { useChatMembers, useProfilesById } from "@/hooks/useGroupChats";
import { useDirectMessages, type Conversation } from "@/hooks/useDirectMessages";
import { useBlockUser, useIsBlocked } from "@/hooks/useModeration";
import {
  clockTime,
  firstName,
  isGroupLike,
  membersLine,
  photoCaption,
  receiptFor,
  ridersGoingLine,
  threadItems,
  type Receipt,
} from "@/lib/messages";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";

interface Props {
  conversationId: string;
  conversation: Conversation | undefined;
  me: string;
  onBack: () => void;
}

/** Pixels from the bottom that still count as "reading the latest". */
const NEAR_BOTTOM = 120;

const ReceiptIcon = ({ receipt }: { receipt: Receipt }) =>
  receipt === "sending" ? (
    <Clock3 className="h-3.5 w-3.5" aria-label="Sending" />
  ) : receipt === "seen" ? (
    <CheckCheck className="h-3.5 w-3.5" aria-label="Seen" />
  ) : (
    <Check className="h-3.5 w-3.5" aria-label="Sent" />
  );

/** One chat: header, messages grouped by day and sender, and the composer. */
const MessageThread = ({ conversationId, conversation, me, onBack }: Props) => {
  const navigate = useNavigate();
  // The app (P11.8 B6b, 17-messages): this header is the screen's top bar, the other
  // rider's bubbles have no outline, and the time and "Seen" sit under the last bubble.
  const app = isNative();
  // Convoy chats (R3.2) work like groups; who's in them follows the convoy's RSVPs.
  const group = isGroupLike(conversation?.kind);
  const convoy = conversation?.kind === "convoy";
  const { messagesQuery, sendMessage, hasEarlier, loadEarlier } = useDirectMessages(conversationId, me, conversation?.kind);
  const messages = useMemo(() => messagesQuery.data ?? [], [messagesQuery.data]);
  const items = useMemo(() => threadItems(messages, me), [messages, me]);
  const [infoOpen, setInfoOpen] = useState(false);
  const photosReady = usePhotosReady().data === true;

  // Groups: who wrote each message. People who left still get their name.
  const members = useChatMembers(conversationId, group);
  const memberNames = useMemo(
    () => new Map((members.data ?? []).map((m) => [m.user_id, m.full_name] as const)),
    [members.data],
  );
  const missingSenders = useMemo(
    () =>
      group && members.data
        ? [...new Set(messages.map((m) => m.sender_id))].filter((id) => id !== me && !memberNames.has(id))
        : [],
    [group, members.data, messages, me, memberNames],
  );
  const formerMembers = useProfilesById(missingSenders);
  const senderName = (id: string) =>
    memberNames.get(id) ?? formerMembers.data?.get(id)?.full_name ?? null;

  const other = group ? null : (conversation?.other_user ?? null);
  const otherId = other?.user_id ?? null;
  const name = group ? conversation?.title || (convoy ? "Convoy" : "Group") : other?.full_name || "Traveller";
  const iBlocked = useIsBlocked(otherId);
  const unblock = useBlockUser();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const lastCount = useRef(0);
  // Distance from the bottom when "Show earlier" was tapped, to keep your place.
  const keepFromBottom = useRef<number | null>(null);

  // Open at the latest message; follow new ones while you're at the bottom
  // or when you sent them.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const grew = messages.length > lastCount.current;
    const first = lastCount.current === 0;
    lastCount.current = messages.length;
    if (!grew) return;
    if (keepFromBottom.current !== null) {
      el.scrollTop = el.scrollHeight - keepFromBottom.current;
      keepFromBottom.current = null;
      return;
    }
    const mineLast = messages[messages.length - 1]?.sender_id === me;
    if (first || atBottom || mineLast) el.scrollTop = el.scrollHeight;
  }, [messages, me, atBottom]);

  // Read without waiting for a render: a photo finishing its load needs it.
  const atBottomRef = useRef(true);
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
    atBottomRef.current = near;
    setAtBottom(near);
  };

  // Photos load after the chat opens at the bottom and push the latest
  // message out of view; follow them down if you were at the bottom.
  const onPhotoLoad = () => {
    const el = scrollRef.current;
    if (el && atBottomRef.current) el.scrollTop = el.scrollHeight;
  };

  const showEarlier = () => {
    const el = scrollRef.current;
    if (el) keepFromBottom.current = el.scrollHeight - el.scrollTop;
    loadEarlier();
  };

  const toLatest = () => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });

  const send = (text: string, photo: File | null) =>
    new Promise<boolean>((resolve) => {
      sendMessage.mutate({ text, photo }, {
        onSuccess: () => resolve(true),
        onError: (err) => {
          toast.error(
            (err as { code?: string })?.code === "42501"
              ? convoy
                ? "This message can't be sent. Only riders who are going can write here."
                : group
                ? "This message can't be sent. You may no longer be in this group."
                : "This message can't be sent. You may no longer be able to message each other."
              : photo
                ? "Couldn't send the photo. Check your signal and try again."
                : "Couldn't send. Please try again.",
          );
          resolve(false);
        },
      });
    });

  return (
    <section aria-label={`Chat with ${name}`} className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
      {/* Header: one row, never wraps */}
      <header className={cn("flex min-w-0 items-center gap-1 border-b border-border px-2 sm:px-3", app ? "bg-background py-2.5" : "bg-card py-2")}>
        <Button variant="ghost" size="icon" className={cn("h-10 w-10 flex-shrink-0 rounded-full", !app && "md:hidden")} aria-label="Back to chats" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        {group && conversation ? (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1 text-left transition-colors hover:bg-muted/60"
            onClick={() => setInfoOpen(true)}
            aria-label={`${name}, ${convoy ? "convoy" : "group"} info`}
          >
            <GroupAvatar className="h-10 w-10" convoy={convoy} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold leading-tight text-foreground">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {(convoy ? ridersGoingLine : membersLine)(members.data?.length ?? conversation.member_count)} ·{" "}
                {convoy ? "Convoy info" : "Group info"}
              </span>
            </span>
          </button>
        ) : otherId ? (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1 text-left transition-colors hover:bg-muted/60"
            onClick={() => navigate(`/user/${otherId}`)}
          >
            <Avatar className="h-10 w-10 flex-shrink-0">
              <AvatarImage src={other?.avatar_url || undefined} alt="" />
              <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">{name[0]?.toUpperCase()}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1 font-semibold leading-tight text-foreground">
                <span className="truncate">{name}</span>
                {other?.is_verified && <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-safe" aria-label="Verified" />}
              </span>
              <span className="block truncate text-xs text-muted-foreground">View profile</span>
            </span>
          </button>
        ) : (
          <div className="flex-1" />
        )}
        {otherId && (
          <ModerationMenu
            targetType="user"
            targetId={otherId}
            ownerId={otherId}
            ownerName={name}
            className="flex-shrink-0"
            label={`More options for ${name}`}
          />
        )}
      </header>

      {/* Messages */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-6"
          role="log"
          aria-live="polite"
          aria-label="Messages"
        >
          {messagesQuery.isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading messages…</p>
          ) : messages.length === 0 ? (
            group ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <GroupAvatar className="h-16 w-16" convoy={convoy} />
                <p className="mt-3 font-semibold text-foreground">{name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {convoy
                    ? "Everyone going is here. Sort out the meet-up, and keep each other posted on the day."
                    : "Say hello to the group and plan the next ride."}
                </p>
              </div>
            ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <Avatar className="h-16 w-16">
                <AvatarImage src={other?.avatar_url || undefined} alt="" />
                <AvatarFallback className="bg-muted text-xl font-semibold text-foreground">{name[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
              <p className="mt-3 font-semibold text-foreground">{name}</p>
              <p className="mt-1 text-sm text-muted-foreground">Say hello and plan your next ride together.</p>
            </div>
            )
          ) : (
            <ol className="mx-auto flex max-w-3xl flex-col">
              {hasEarlier && (
                <li className="mb-3 flex justify-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11 rounded-full text-muted-foreground"
                    disabled={messagesQuery.isFetching}
                    onClick={showEarlier}
                  >
                    {messagesQuery.isFetching ? "Loading…" : "Show earlier messages"}
                  </Button>
                </li>
              )}
              {items.map((item) => {
                if (item.kind === "day") {
                  return (
                    <li key={item.key} className="my-3 flex justify-center first:mt-0">
                      <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{item.label}</span>
                    </li>
                  );
                }
                const { message: m, mine, first, last } = item;
                const time = clockTime(new Date(m.created_at));
                const from = !mine && group ? senderName(m.sender_id) : null;
                const hasPhoto = !!(m.image_path || m.local_image_url);
                const caption = hasPhoto ? photoCaption(m.content) : m.content;
                const receipt = mine ? (group ? (receiptFor(m) === "sending" ? "sending" : null) : receiptFor(m)) : null;
                const bubble = (
                    <div
                      title={new Date(m.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      className={cn(
                        app ? "max-w-full" : "max-w-[82%] sm:max-w-[68%]",
                        "text-[15px] leading-snug",
                        hasPhoto ? "p-1" : "px-3.5 py-2",
                        "rounded-2xl",
                        // The sender's side gets tighter corners inside a run, like a stack.
                        mine
                          ? cn("rounded-br-md bg-primary text-primary-foreground", !first && "rounded-tr-md")
                          : cn("rounded-bl-md bg-card text-foreground", !app && "border border-border", !first && "rounded-tl-md"),
                      )}
                    >
                      {group && !mine && first && (
                        <p className={cn("mb-0.5 truncate text-xs font-semibold text-primary", hasPhoto && "px-2.5 pt-1")}>
                          {from || "Former member"}
                        </p>
                      )}
                      {hasPhoto && (
                        <ChatPhoto
                          path={m.image_path}
                          localUrl={m.local_image_url}
                          onLoad={onPhotoLoad}
                          from={mine ? "you" : group ? from || "a rider" : name}
                        />
                      )}
                      {caption && <p className={cn("whitespace-pre-wrap break-words", hasPhoto && "px-2.5 pb-0.5 pt-1.5")}>{caption}</p>}
                      {last && !app && (
                        <p
                          className={cn(
                            "mt-1 flex items-center justify-end gap-1 text-xs tabular-nums",
                            hasPhoto && "px-2.5 pb-1",
                            mine ? "text-primary-foreground/80" : "text-muted-foreground",
                          )}
                        >
                          <span>{time}</span>
                          {receipt && <ReceiptIcon receipt={receipt} />}
                        </p>
                      )}
                    </div>
                );
                return (
                  <li
                    key={item.key}
                    className={cn("group flex items-end gap-1", mine ? "justify-end" : "justify-start", first ? "mt-2" : "mt-0.5")}
                  >
                    {app ? (
                      <div className={cn("flex min-w-0 max-w-[82%] flex-col", mine ? "items-end" : "items-start")}>
                        {bubble}
                        {last && (
                          <p className="mt-1 px-1 text-xs tabular-nums text-muted-foreground" data-testid="message-meta">
                            {time}
                            {receipt && ` · ${receipt === "seen" ? "Seen" : receipt === "sending" ? "Sending" : "Sent"}`}
                          </p>
                        )}
                      </div>
                    ) : (
                      bubble
                    )}
                    {!mine && !m.id.startsWith("optimistic-") && (
                      <ModerationMenu
                        targetType="message"
                        targetId={m.id}
                        ownerId={m.sender_id}
                        ownerName={group ? from || "Rider" : name}
                        allowBlock={false}
                        className="h-11 w-11 desk:h-7 desk:w-7 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                        label="Report this message"
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        {!atBottom && messages.length > 0 && (
          <Button
            size="icon"
            variant="secondary"
            onClick={toLatest}
            className="absolute bottom-3 right-4 h-10 w-10 rounded-full shadow-md"
            aria-label="Jump to latest message"
          >
            <ArrowDown className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-border bg-card px-3 pt-2 pb-[max(env(safe-area-inset-bottom,0px),0.5rem)] sm:px-4">
        {!group && iBlocked ? (
          <div className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm text-muted-foreground">
            <span>You blocked {name}. Unblock to message again.</span>
            <Button
              size="sm"
              variant="outline"
              disabled={unblock.isPending || !otherId}
              onClick={() =>
                unblock.mutate({ userId: otherId!, block: false }, { onSuccess: () => toast.success(`${name} is unblocked.`) })
              }
            >
              Unblock
            </Button>
          </div>
        ) : (
          <MessageComposer
            key={conversationId}
            onSend={send}
            photos={photosReady}
            placeholder={group ? `Message ${name}` : `Message ${firstName(name)}`}
          />
        )}
      </div>
      {group && conversation && (
        <GroupInfoSheet open={infoOpen} onOpenChange={setInfoOpen} conversation={conversation} me={me} onLeft={onBack} />
      )}
    </section>
  );
};

export default MessageThread;
