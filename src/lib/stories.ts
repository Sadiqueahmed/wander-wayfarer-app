/**
 * Stories (P6.6): travellers' write-ups, stored in `guides`.
 * Rules mirror the database (20261114120000_stories.sql).
 */
import { NE_STATES } from "@/lib/places";

export const STORY_CATEGORIES = [
  { value: "bike-expeditions", label: "Rides & road trips" },
  { value: "itinerary", label: "Itineraries" },
  { value: "food-culture", label: "Food & culture" },
  { value: "photography", label: "Photography" },
  { value: "permits-logistics", label: "Permits & logistics" },
  { value: "bike-maintenance", label: "Bike care" },
] as const;
export type StoryCategory = (typeof STORY_CATEGORIES)[number]["value"];

export function categoryLabel(value: string): string {
  return STORY_CATEGORIES.find((c) => c.value === value)?.label ?? "Story";
}

export const LIMITS = { titleMin: 5, titleMax: 140, excerptMax: 300, contentMin: 100, contentMax: 60000, tags: 8 } as const;

export interface StoryDraft {
  title: string;
  excerpt: string;
  content: string;
  category: StoryCategory;
  state: string;
  tags: string[];
  cover: string;
  destination: string;
}

export const EMPTY_STORY: StoryDraft = {
  title: "",
  excerpt: "",
  content: "",
  category: "bike-expeditions",
  state: "",
  tags: [],
  cover: "",
  destination: "",
};

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Minutes to read at 200 words a minute, at least 1 (same as the database). */
export function readTime(text: string): number {
  return Math.max(1, Math.ceil(wordCount(text) / 200));
}

/** Null when the story can be saved, otherwise what to fix. */
export function storyDraftError(d: StoryDraft): string | null {
  const title = d.title.trim();
  if (title.length < LIMITS.titleMin) return "Give it a title (at least 5 characters).";
  if (title.length > LIMITS.titleMax) return `Keep the title under ${LIMITS.titleMax} characters.`;
  if (d.excerpt.trim().length > LIMITS.excerptMax) return `Keep the summary under ${LIMITS.excerptMax} characters.`;
  if (d.content.trim().length < LIMITS.contentMin) return "Write a little more: at least a few sentences.";
  if (d.content.length > LIMITS.contentMax) return "That's too long for one story. Split it into parts.";
  if (d.tags.length > LIMITS.tags) return `Use up to ${LIMITS.tags} tags.`;
  if (d.cover && !/^https:\/\//.test(d.cover)) return "The cover photo didn't upload properly. Try again.";
  return null;
}

/** "Sela Pass!" → "sela-pass"; tags are lowercase words joined by hyphens. */
export function cleanTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

export function storyErrorMessage(err: unknown): string {
  const e = (err ?? {}) as { code?: string; message?: string };
  const msg = e.message ?? "";
  if (e.code === "P0001" && msg) return msg;
  if (e.code === "42501") return "Sign in to write a story.";
  if (/guides_title_len/.test(msg)) return "The title should be 5 to 140 characters.";
  if (/guides_content_len/.test(msg)) return "Write at least a few sentences (and under 60,000 characters).";
  if (/guides_cover_https/.test(msg)) return "The cover photo didn't upload properly. Try again.";
  return "Couldn't save the story. Please try again.";
}

/* ─── from a trip diary ─── */

export interface DiaryDay {
  day_number: number;
  entry_date: string | null;
  reflection: string | null;
  mood?: string | null;
}

export interface DiaryTrip {
  title: string | null;
  start_location?: string | null;
  end_location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

/** The Northeast state named in a trip's places, if exactly one is. */
export function stateFromTrip(trip: DiaryTrip): string {
  const text = [trip.title, trip.start_location, trip.end_location].filter(Boolean).join(" ").toLowerCase();
  const hits = NE_STATES.filter((s) => text.includes(s.value.toLowerCase()) || text.includes(s.label.toLowerCase()));
  return hits.length === 1 ? hits[0].value : "";
}

/**
 * A first draft from the diary: one "## Day N" section per day that has notes
 * or chosen photos, in day order, with that day's photos under its notes.
 * `photoLines` maps a day number to ready-made photo lines (see photoLine).
 */
export function diaryToStory(
  trip: DiaryTrip,
  days: DiaryDay[],
  photoLines: Record<number, string[]> = {},
): Pick<StoryDraft, "title" | "content" | "state" | "category"> {
  const used = [...days]
    .filter((d) => d.reflection?.trim() || photoLines[d.day_number]?.length)
    .sort((a, b) => a.day_number - b.day_number);
  const route = [trip.start_location, trip.end_location].filter(Boolean).join(" to ");
  const sections = used.map((d) => {
    const when = d.entry_date
      ? ` · ${new Date(d.entry_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
      : "";
    return [`## Day ${d.day_number}${when}`, d.reflection?.trim(), ...(photoLines[d.day_number] ?? [])].filter(Boolean).join("\n\n");
  });
  const title = (trip.title?.trim() || route || "My Northeast trip").slice(0, LIMITS.titleMax);
  return {
    title,
    content: sections.join("\n\n"),
    state: stateFromTrip(trip),
    category: "bike-expeditions",
  };
}

export interface ConvoyForStory {
  title: string;
  festival: { name: string; state?: string | null; plan_destination?: string | null } | null;
  route: { from: string; to: string; stops: readonly { name: string }[] } | null;
  night_stop?: string | null;
}

/**
 * A first draft from a convoy (Ride to the festival, step 4): a title, the
 * route as the opening line, headings to fill in, and the rider's own photos
 * from the ride under "On the road" (the first becomes the cover).
 */
export function convoyToStory(
  c: ConvoyForStory,
  photoUrls: readonly string[] = [],
): Pick<StoryDraft, "title" | "content" | "state" | "category" | "cover" | "destination"> {
  const fest = c.festival?.name?.trim();
  const title = (fest ? `Riding to ${fest}` : c.title.trim() || "Our convoy").slice(0, LIMITS.titleMax);
  const via = c.route?.stops.map((s) => s.name.trim()).filter(Boolean).slice(1, -1) ?? [];
  const opening = c.route
    ? `We rode from ${c.route.from} to ${c.route.to}${via.length ? `, by way of ${via.join(", ")}` : ""}.`
    : "";
  const sections = [
    opening,
    "## On the road",
    ...photoUrls.map((u) => photoLine(u)),
    c.night_stop?.trim() ? `## The night at ${c.night_stop.trim()}` : "",
    fest ? `## At ${fest}` : "",
    "## What I'd tell the next convoy",
    "- ",
  ].filter(Boolean);
  const state = NE_STATES.find((s) => s.value === c.festival?.state)?.value ?? "";
  return {
    title,
    content: sections.join("\n\n"),
    state,
    category: "bike-expeditions",
    cover: photoUrls[0] ?? "",
    destination: c.festival?.plan_destination?.trim() || c.route?.to || "",
  };
}

/* ─── reading: a small, safe markdown subset ─── */

export type StoryBlock =
  | { type: "h2" | "h3" | "p" | "quote"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "img"; src: string; alt: string }
  | { type: "hr" };

const IMG = /^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/;

/**
 * Splits story text into blocks: ## and ### headings, - and 1. lists,
 * > quotes, --- rules, ![caption](https://…) photos (https only), paragraphs.
 * Consecutive lines join into one paragraph; blank lines separate.
 */
export function parseStory(content: string): StoryBlock[] {
  const blocks: StoryBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of content.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const img = IMG.exec(line);
    const push = (block: StoryBlock) => {
      flush();
      blocks.push(block);
    };
    if (line.startsWith("### ")) push({ type: "h3", text: line.slice(4).trim() });
    else if (line.startsWith("## ")) push({ type: "h2", text: line.slice(3).trim() });
    else if (line.startsWith("# ")) push({ type: "h2", text: line.slice(2).trim() });
    else if (/^(-{3,}|\*{3,})$/.test(line)) push({ type: "hr" });
    else if (img) push({ type: "img", alt: img[1].trim(), src: img[2] });
    else if (/^[-*]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      flush();
      const kind = /^[-*]\s+/.test(line) ? "ul" : "ol";
      const item = line.replace(kind === "ul" ? /^[-*]\s+/ : /^\d+[.)]\s+/, "");
      const last = blocks[blocks.length - 1];
      if (last?.type === kind) last.items.push(item);
      else blocks.push({ type: kind, items: [item] });
    } else if (line.startsWith("> ")) push({ type: "quote", text: line.slice(2).trim() });
    else para.push(line);
  }
  flush();
  return blocks;
}

/** Splits text on **bold** for rendering. Odd indexes are bold. */
export function splitBold(text: string): string[] {
  return text.split(/\*\*([^*]+)\*\*/g);
}

/** Markdown line for a photo; brackets and parens in the caption are dropped. */
export function photoLine(url: string, caption = ""): string {
  return `![${caption.replace(/[[\]()\n]/g, " ").trim()}](${url})`;
}

/** The lead on /stories: the featured story, else the newest with a cover, else the newest. */
export function pickLead<T extends { is_featured: boolean | null; cover_image: string | null }>(stories: T[]): T | undefined {
  return stories.find((s) => s.is_featured) ?? stories.find((s) => !!s.cover_image) ?? stories[0];
}
