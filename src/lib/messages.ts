/**
 * Chat helpers for /messages: times, day dividers, grouped bubbles, receipts.
 * Pure functions, so the screen stays simple and the rules are tested.
 */

export interface ChatMessage {
  id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

/** Messages from one person within this many minutes share one bubble run. */
const RUN_GAP_MS = 5 * 60 * 1000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000);

/** "9:14 pm" */
export const clockTime = (d: Date) =>
  d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();

/** The inbox time: today "9:14 pm", "Yesterday", this week "Mon", older "12 Nov", other years "12 Nov 2025". */
export function inboxTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = daysBetween(d, now);
  if (days <= 0) return clockTime(d);
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-IN", { weekday: "short" });
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** The divider above a day's messages: "Today", "Yesterday", "Monday", "12 November", "12 November 2025". */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = daysBetween(d, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-IN", { weekday: "long" });
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export type ThreadItem<M extends ChatMessage = ChatMessage> =
  | { kind: "day"; key: string; label: string }
  | { kind: "message"; key: string; message: M; mine: boolean; first: boolean; last: boolean };

/**
 * Messages in order, with a divider at each new day. `first`/`last` mark the
 * ends of a run (same sender, same day, a few minutes apart) so the screen can
 * round the run's corners and show the time once.
 */
export function threadItems<M extends ChatMessage>(messages: M[], me: string | null, now = new Date()): ThreadItem<M>[] {
  const items: ThreadItem<M>[] = [];
  let lastDay: number | null = null;
  messages.forEach((m, i) => {
    const at = new Date(m.created_at);
    const day = startOfDay(at);
    if (day !== lastDay) {
      items.push({ kind: "day", key: `day-${day}`, label: dayLabel(m.created_at, now) });
      lastDay = day;
    }
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const joins = (a: M | undefined, b: M | undefined) =>
      !!a &&
      !!b &&
      a.sender_id === b.sender_id &&
      startOfDay(new Date(a.created_at)) === startOfDay(new Date(b.created_at)) &&
      Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) <= RUN_GAP_MS;
    items.push({
      kind: "message",
      key: m.id,
      message: m,
      mine: m.sender_id === me,
      first: !joins(prev, m),
      last: !joins(m, next),
    });
  });
  return items;
}

export type Receipt = "sending" | "sent" | "seen";

/** Your message's state: still sending, delivered, or read by the other person. */
export const receiptFor = (m: Pick<ChatMessage, "id" | "is_read">): Receipt =>
  m.id.startsWith("optimistic-") ? "sending" : m.is_read ? "seen" : "sent";

/** The inbox preview line: "You: Ok", or their text; nothing yet → a prompt. */
export function previewLine(
  last: { content: string | null | undefined; sender_id?: string | null } | null | undefined,
  me: string | null,
): string {
  const text = last?.content?.replace(/\s+/g, " ").trim();
  if (!text) return "Say hello";
  return last?.sender_id && last.sender_id === me ? `You: ${text}` : text;
}

/** Enter sends; Shift+Enter (or a phone keyboard's return) adds a new line. */
export const sendsOnEnter = (e: { key: string; shiftKey: boolean; isComposing?: boolean }, coarsePointer: boolean) =>
  e.key === "Enter" && !e.shiftKey && !e.isComposing && !coarsePointer;

/** An open chat (/messages?chat=… or ?with=…) is full screen on phones: no bottom tabs. */
export const inOpenChat = (pathname: string, search: string) => {
  if (pathname !== "/messages") return false;
  const q = new URLSearchParams(search);
  return q.has("chat") || q.has("with");
};
