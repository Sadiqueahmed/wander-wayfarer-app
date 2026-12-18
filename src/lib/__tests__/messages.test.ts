import { describe, expect, it } from "vitest";
import {
  cleanGroupTitle,
  dayLabel,
  firstName,
  groupErrorMessage,
  chatPhotoPath,
  isGroupLike,
  photoCaption,
  ridersGoingLine,
  groupPreviewLine,
  inOpenChat,
  inboxTime,
  membersLine,
  previewLine,
  receiptFor,
  sendsOnEnter,
  threadItems,
  validGroupTitle,
  type ChatMessage,
} from "@/lib/messages";

// Local times, so the tests don't depend on the machine's time zone.
const NOW = new Date(2026, 10, 23, 21, 0); // Mon 23 Nov 2026, 9 pm
const at = (y: number, mo: number, d: number, h = 10, mi = 0) => new Date(y, mo, d, h, mi).toISOString();

const msg = (id: string, sender: string, created_at: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  sender_id: sender,
  content: `m ${id}`,
  is_read: false,
  created_at,
  ...over,
});

describe("inboxTime", () => {
  it("shows the clock for today", () => {
    expect(inboxTime(at(2026, 10, 23, 9, 14), NOW)).toMatch(/^9:14\s?am$/);
  });
  it("says Yesterday, then the weekday, then the date", () => {
    expect(inboxTime(at(2026, 10, 22), NOW)).toBe("Yesterday");
    expect(inboxTime(at(2026, 10, 18), NOW)).toBe("Wed");
    expect(inboxTime(at(2026, 10, 12), NOW)).toBe("12 Nov");
  });
  it("adds the year for older years", () => {
    expect(inboxTime(at(2026, 2, 8), NOW)).toBe("8 Mar");
    expect(inboxTime(at(2025, 2, 8), NOW)).toBe("8 Mar 2025");
  });
});

describe("dayLabel", () => {
  it("names the day above messages", () => {
    expect(dayLabel(at(2026, 10, 23), NOW)).toBe("Today");
    expect(dayLabel(at(2026, 10, 22), NOW)).toBe("Yesterday");
    expect(dayLabel(at(2026, 10, 19), NOW)).toBe("Thursday");
    expect(dayLabel(at(2026, 10, 2), NOW)).toBe("2 November");
    expect(dayLabel(at(2025, 10, 2), NOW)).toBe("2 November 2025");
  });
});

describe("threadItems", () => {
  const ME = "me";
  const THEM = "them";

  it("puts a divider at each new day", () => {
    const items = threadItems(
      [msg("a", THEM, at(2026, 10, 22, 9)), msg("b", ME, at(2026, 10, 23, 9))],
      ME,
      NOW,
    );
    expect(items.map((i) => (i.kind === "day" ? i.label : i.key))).toEqual(["Yesterday", "a", "Today", "b"]);
  });

  it("groups one person's quick messages into a run", () => {
    const items = threadItems(
      [
        msg("a", THEM, at(2026, 10, 23, 9, 0)),
        msg("b", THEM, at(2026, 10, 23, 9, 2)),
        msg("c", THEM, at(2026, 10, 23, 9, 30)), // too long after b
        msg("d", ME, at(2026, 10, 23, 9, 31)),
      ],
      ME,
      NOW,
    ).filter((i) => i.kind === "message");
    expect(items.map((i) => i.kind === "message" && [i.key, i.first, i.last, i.mine])).toEqual([
      ["a", true, false, false],
      ["b", false, true, false],
      ["c", true, true, false],
      ["d", true, true, true],
    ]);
  });

  it("never runs across midnight", () => {
    const items = threadItems([msg("a", ME, at(2026, 10, 22, 23, 59)), msg("b", ME, at(2026, 10, 23, 0, 1))], ME, NOW);
    const msgs = items.filter((i) => i.kind === "message");
    expect(msgs.every((i) => i.kind === "message" && i.first && i.last)).toBe(true);
  });
});

describe("receiptFor", () => {
  it("is sending, sent or seen", () => {
    expect(receiptFor({ id: "optimistic-1", is_read: false })).toBe("sending");
    expect(receiptFor({ id: "x", is_read: false })).toBe("sent");
    expect(receiptFor({ id: "x", is_read: true })).toBe("seen");
  });
});

describe("previewLine", () => {
  it("prefixes your own last message", () => {
    expect(previewLine({ content: "Ok", sender_id: "me" }, "me")).toBe("You: Ok");
    expect(previewLine({ content: "hiii  \n theree", sender_id: "them" }, "me")).toBe("hiii theree");
  });
  it("prompts when the chat is empty", () => {
    expect(previewLine(null, "me")).toBe("Say hello");
    expect(previewLine({ content: "  " }, "me")).toBe("Say hello");
  });
});

describe("sendsOnEnter", () => {
  it("sends on Enter with a keyboard, not on Shift+Enter or on phones", () => {
    expect(sendsOnEnter({ key: "Enter", shiftKey: false }, false)).toBe(true);
    expect(sendsOnEnter({ key: "Enter", shiftKey: true }, false)).toBe(false);
    expect(sendsOnEnter({ key: "Enter", shiftKey: false, isComposing: true }, false)).toBe(false);
    expect(sendsOnEnter({ key: "Enter", shiftKey: false }, true)).toBe(false);
  });
});

describe("inOpenChat", () => {
  it("is true only for an open chat on /messages", () => {
    expect(inOpenChat("/messages", "?chat=abc")).toBe(true);
    expect(inOpenChat("/messages", "?with=u1")).toBe(true);
    expect(inOpenChat("/messages", "")).toBe(false);
    expect(inOpenChat("/community", "?chat=abc")).toBe(false);
  });
});

describe("group chats", () => {
  it("cleans and checks group names", () => {
    expect(cleanGroupTitle("  Sunday   riders ")).toBe("Sunday riders");
    expect(validGroupTitle("   ")).toBe(false);
    expect(validGroupTitle("a".repeat(60))).toBe(true);
    expect(validGroupTitle("a".repeat(61))).toBe(false);
  });

  it("names the sender in a group's inbox line", () => {
    expect(groupPreviewLine({ content: "Leaving at 7", sender_id: "t" }, "me", "Tenzin Dorjee")).toBe("Tenzin: Leaving at 7");
    expect(groupPreviewLine({ content: "Ok", sender_id: "me" }, "me", "Me")).toBe("You: Ok");
    expect(groupPreviewLine({ content: "Hi", sender_id: "x" }, "me", null)).toBe("Rider: Hi");
    expect(groupPreviewLine(null, "me", null)).toBe("No messages yet");
  });

  it("says how many are in a group", () => {
    expect(membersLine(1)).toBe("1 member");
    expect(membersLine(12)).toBe("12 members");
    expect(firstName("  Asha   Rai ")).toBe("Asha");
    expect(firstName("")).toBe("Rider");
  });

  it("treats convoy chats like groups", () => {
    expect(isGroupLike("group")).toBe(true);
    expect(isGroupLike("convoy")).toBe(true);
    expect(isGroupLike("direct")).toBe(false);
    expect(isGroupLike(undefined)).toBe(false);
    expect(ridersGoingLine(1)).toBe("1 rider going");
    expect(ridersGoingLine(7)).toBe("7 riders going");
  });

  it("handles photo messages", () => {
    expect(photoCaption("📷 Photo")).toBe("");
    expect(photoCaption("  Sela top ")).toBe("Sela top");
    expect(photoCaption(null)).toBe("");
    expect(chatPhotoPath("c1", "u1", "p1")).toBe("c1/u1/p1.jpg");
  });

  it("turns database refusals into plain words", () => {
    expect(groupErrorMessage({ message: "not_friends" })).toMatch(/friends with/);
    expect(groupErrorMessage({ message: "too_many_members" })).toMatch(/up to 50/);
    expect(groupErrorMessage({ message: "rate_limited" })).toMatch(/tomorrow/);
    expect(groupErrorMessage({ message: "not_admin" })).toMatch(/admins/);
    expect(groupErrorMessage(new Error("boom"))).toMatch(/try again/);
  });
});
