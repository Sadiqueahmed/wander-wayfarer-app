import { describe, expect, it } from "vitest";
import {
  EMPTY_STORY,
  categoryLabel,
  cleanTag,
  diaryToStory,
  parseStory,
  pickLead,
  photoLine,
  readTime,
  splitBold,
  stateFromTrip,
  storyDraftError,
  storyErrorMessage,
  wordCount,
  type StoryDraft,
} from "@/lib/stories";

const LONG = "We rode from Guwahati to Tawang over Sela Pass and it snowed. ".repeat(3);
const draft = (over: Partial<StoryDraft>): StoryDraft => ({ ...EMPTY_STORY, title: "Sela Pass in snow", content: LONG, ...over });

describe("storyDraftError", () => {
  it("accepts a good story", () => {
    expect(storyDraftError(draft({}))).toBeNull();
  });
  it("mirrors the database limits", () => {
    expect(storyDraftError(draft({ title: "Hi" }))).toMatch(/title/);
    expect(storyDraftError(draft({ title: "x".repeat(141) }))).toMatch(/140/);
    expect(storyDraftError(draft({ excerpt: "x".repeat(301) }))).toMatch(/300/);
    expect(storyDraftError(draft({ content: "Too short." }))).toMatch(/a little more/);
    expect(storyDraftError(draft({ tags: Array.from({ length: 9 }, (_, i) => `t${i}`) }))).toMatch(/8 tags/);
    expect(storyDraftError(draft({ cover: "http://insecure.example/x.jpg" }))).toMatch(/cover/);
    expect(storyDraftError(draft({ cover: "https://x.supabase.co/storage/v1/object/public/community-images/u/stories/a.jpg" }))).toBeNull();
  });
});

describe("words and tags", () => {
  it("counts words and read time like the database", () => {
    expect(wordCount("  ")).toBe(0);
    expect(wordCount("one two\nthree")).toBe(3);
    expect(readTime("word")).toBe(1);
    expect(readTime("w ".repeat(401))).toBe(3);
  });
  it("cleans tags", () => {
    expect(cleanTag("  Sela Pass! ")).toBe("sela-pass");
    expect(cleanTag("###")).toBe("");
  });
  it("labels categories", () => {
    expect(categoryLabel("bike-expeditions")).toBe("Rides & road trips");
    expect(categoryLabel("weird")).toBe("Story");
  });
  it("maps errors", () => {
    expect(storyErrorMessage({ code: "P0001", message: "You've started a lot of stories today. Try again tomorrow." })).toMatch(/tomorrow/);
    expect(storyErrorMessage({ code: "23514", message: 'violates check constraint "guides_content_len"' })).toMatch(/few sentences/);
    expect(storyErrorMessage({ code: "42501" })).toMatch(/Sign in/);
    expect(storyErrorMessage(null)).toMatch(/try again/);
  });
});

describe("diaryToStory", () => {
  const trip = { title: "Tawang ride", start_location: "Guwahati, Assam", end_location: "Tawang, Arunachal Pradesh" };
  it("one section per written day, in order, with photos under their day", () => {
    const out = diaryToStory(
      trip,
      [
        { day_number: 2, entry_date: "2026-10-02", reflection: "Sela Pass in snow." },
        { day_number: 1, entry_date: "2026-10-01", reflection: "  Left at 5 am.  " },
        { day_number: 3, entry_date: null, reflection: "   " },
        { day_number: 4, entry_date: null, reflection: null },
      ],
      { 2: [photoLine("https://x/a.jpg", "The pass")], 4: [photoLine("https://x/b.jpg")] },
    );
    expect(out.title).toBe("Tawang ride");
    expect(out.content).toBe(
      "## Day 1 · 1 Oct\n\nLeft at 5 am.\n\n## Day 2 · 2 Oct\n\nSela Pass in snow.\n\n![The pass](https://x/a.jpg)\n\n## Day 4\n\n![](https://x/b.jpg)",
    );
    expect(out.category).toBe("bike-expeditions");
  });
  it("state only when exactly one is named", () => {
    expect(stateFromTrip(trip)).toBe(""); // Assam and Arunachal both named
    expect(stateFromTrip({ title: "Shillong loop, Meghalaya" })).toBe("Meghalaya");
    expect(stateFromTrip({ title: "Weekend", end_location: "Ziro, Arunachal" })).toBe("Arunachal Pradesh");
  });
  it("falls back to the route or a plain title", () => {
    expect(diaryToStory({ title: null, start_location: "Aizawl", end_location: "Champhai" }, []).title).toBe("Aizawl to Champhai");
    expect(diaryToStory({ title: "  " }, []).title).toBe("My Northeast trip");
  });
});

describe("parseStory", () => {
  it("reads the supported markdown", () => {
    const blocks = parseStory(
      "# Big title\n## Day 1\nLine one\nline two\n\n### Tips\n- Fuel at Tezpur\n- **Carry** cash\n1. First\n2) Second\n> Ride slow\n---\n![Sela lake](https://x/a.jpg)",
    );
    expect(blocks).toEqual([
      { type: "h2", text: "Big title" },
      { type: "h2", text: "Day 1" },
      { type: "p", text: "Line one line two" },
      { type: "h3", text: "Tips" },
      { type: "ul", items: ["Fuel at Tezpur", "**Carry** cash"] },
      { type: "ol", items: ["First", "Second"] },
      { type: "quote", text: "Ride slow" },
      { type: "hr" },
      { type: "img", alt: "Sela lake", src: "https://x/a.jpg" },
    ]);
  });
  it("never turns unsafe links into images", () => {
    expect(parseStory("![x](javascript:alert(1))")).toEqual([{ type: "p", text: "![x](javascript:alert(1))" }]);
    expect(parseStory("![x](http://plain/a.jpg)")[0].type).toBe("p");
  });
  it("handles Windows line endings and blank input", () => {
    expect(parseStory("a\r\nb\r\n\r\nc")).toEqual([{ type: "p", text: "a b" }, { type: "p", text: "c" }]);
    expect(parseStory("")).toEqual([]);
  });
  it("bold splitting and photo lines", () => {
    expect(splitBold("a **b** c")).toEqual(["a ", "b", " c"]);
    expect(photoLine("https://x/a.jpg", "Dawki [river] (clear)")).toBe("![Dawki  river   clear](https://x/a.jpg)");
  });
});

describe("pickLead", () => {
  const s = (id: string, is_featured: boolean, cover_image: string | null) => ({ id, is_featured, cover_image });
  it("prefers the featured story", () => {
    expect(pickLead([s("a", false, "x"), s("b", true, null)])?.id).toBe("b");
  });
  it("else the newest with a cover", () => {
    expect(pickLead([s("a", false, null), s("b", false, "x"), s("c", false, "y")])?.id).toBe("b");
  });
  it("else the newest, and nothing for an empty list", () => {
    expect(pickLead([s("a", false, null), s("b", false, null)])?.id).toBe("a");
    expect(pickLead([])).toBeUndefined();
  });
});
