/**
 * N3b: the push for one chat message, to one rider. Pure, so unit tests cover
 * it (src/lib/__tests__/messagePush.test.ts).
 *
 * The app (RidgeloomMessagingService → ChatNotifications) turns `kind: "msg"`
 * into a conversation notification: the sender's photo, the chat's last few
 * lines, and Reply / Mark as read buttons that send `reply` (a signed token)
 * back to the push-action function. Phones on plain pushes and the website get
 * "Name: text" (the website: name as the title).
 */
import type { AppPush } from "./fcmMessage.ts";
import type { PushChannel } from "./notificationPrefs.ts";

export interface ChatMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface MessagePushInput {
  message: ChatMessageRow;
  /** The sender's name as riders see it. */
  senderName: string | null;
  senderAvatar: string | null;
  /** A group's title; null for a 1-to-1 chat. */
  groupTitle: string | null;
  channel: PushChannel;
  /** Signed token for the tray's Reply / Mark as read (pushAction.ts). */
  replyToken: string | null;
}

export const MESSAGE_TEXT_MAX = 300;

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** One line, no control characters, never empty. */
export function messageText(content: string | null | undefined): string {
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  const flat = (content ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return clip(flat || "New message", MESSAGE_TEXT_MAX);
}

export function senderLabel(name: string | null | undefined): string {
  const n = (name ?? "").trim();
  return clip(n || "A rider", 60);
}

/** The chat it opens. */
export const chatLink = (conversationId: string) => `/messages?chat=${conversationId}`;

/** Every message of one chat shares this tag: they replace each other instead of stacking. */
export const chatTag = (conversationId: string) => `chat-${conversationId}`;

export function messagePush(input: MessagePushInput): AppPush {
  const { message: m, groupTitle, channel } = input;
  const sender = senderLabel(input.senderName);
  const text = messageText(m.content);
  const group = groupTitle ? clip(groupTitle.trim(), 60) : "";
  const time = Date.parse(m.created_at);

  return {
    // Plain phones: "Asha" / "Asha · Tawang crew" over the text.
    title: group ? `${sender} · ${group}` : sender,
    body: text,
    channel,
    tag: chatTag(m.conversation_id),
    url: chatLink(m.conversation_id),
    data: {
      type: "message",
      kind: "msg",
      conv: m.conversation_id,
      mid: m.id,
      sender,
      senderId: m.sender_id,
      text,
      ts: String(Number.isFinite(time) ? time : Date.now()),
      ...(group ? { group } : {}),
      ...(input.replyToken ? { reply: input.replyToken } : {}),
    },
    rich: { avatar: input.senderAvatar },
  };
}

/** The website's web push payload (public/sw-push.js). */
export function messageWebPush(push: AppPush, silent: boolean) {
  return {
    title: push.title,
    body: push.body,
    tag: push.tag,
    silent,
    data: { url: push.url, type: "message", conv: push.data?.conv ?? "" },
  };
}
