/**
 * /stories/write (P6.6): write or edit a story (?edit=<slug>), or start from
 * one of your trip diaries (?fromTrip=<tripId> preselects it), or from a
 * convoy you rode (?fromConvoy=<eventId>: a first draft with your ride photos,
 * and the story links to the convoy and its festival). Save a draft or
 * publish. Diary photos you pick are copied to public story photos; the trip
 * itself stays private.
 */
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { BookOpen, Check, Flag, ImagePlus, Loader2, NotebookPen, Plus, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import StoryBody from "@/components/stories/StoryBody";
import { useAuth } from "@/hooks/useAuth";
import { useConvoy, useConvoyRidePosts } from "@/hooks/useConvoys";
import { canWriteRideStory, isConvoyRider, readConvoyRoute } from "@/lib/community/convoys";
import {
  copyDiaryPhotos,
  uploadStoryPhoto,
  useDiariesForStory,
  useSaveStory,
  useStory,
  type DiaryForStory,
} from "@/hooks/useTravelStories";
import { NE_STATES } from "@/lib/places";
import {
  EMPTY_STORY,
  LIMITS,
  STORY_CATEGORIES,
  cleanTag,
  convoyToStory,
  diaryToStory,
  photoLine,
  readTime,
  storyDraftError,
  storyErrorMessage,
  wordCount,
  type StoryCategory,
  type StoryDraft,
} from "@/lib/stories";
import { cn } from "@/lib/utils";

const MAX_DIARY_PHOTOS = 8;
const MAX_RIDE_PHOTOS = 8;

const chip = (on: boolean) =>
  cn(
    "h-10 rounded-full border px-3.5 text-sm font-medium transition-colors desk:h-9",
    on ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-card hover:border-foreground/30",
  );

function DiaryPicker({
  diaries,
  initialTrip,
  busy,
  onUse,
}: {
  diaries: DiaryForStory[];
  initialTrip: string | null;
  busy: boolean;
  onUse: (d: DiaryForStory, photoIds: string[]) => void;
}) {
  const [tripId, setTripId] = useState<string | null>(initialTrip && diaries.some((d) => d.trip.id === initialTrip) ? initialTrip : null);
  const [picked, setPicked] = useState<string[]>([]);
  const current = diaries.find((d) => d.trip.id === tripId);

  useEffect(() => {
    setPicked(current ? current.photos.slice(0, MAX_DIARY_PHOTOS).map((p) => p.id) : []);
  }, [current]);

  return (
    <section aria-labelledby="diary-h" className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <NotebookPen className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <h2 id="diary-h" className="font-semibold text-foreground">
            Start from a trip diary
          </h2>
          <p className="text-sm text-muted-foreground">
            We'll turn your day notes into a first draft you can edit. Your trip and diary stay private.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Your trips with diary notes">
        {diaries.map((d) => (
          <button key={d.trip.id} type="button" aria-pressed={tripId === d.trip.id} onClick={() => setTripId(d.trip.id)} className={chip(tripId === d.trip.id)}>
            {d.trip.title || "Untitled trip"}
          </button>
        ))}
      </div>
      {current && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {current.days.filter((x) => x.reflection?.trim()).length} days with notes
            {current.photos.length > 0 && ` · ${current.photos.length} photos. Pick up to ${MAX_DIARY_PHOTOS} to add (the first becomes the cover).`}
          </p>
          {current.photos.length > 0 && (
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {current.photos.map((p) => {
                const on = picked.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={p.caption || "Diary photo"}
                      disabled={!on && picked.length >= MAX_DIARY_PHOTOS}
                      onClick={() => setPicked((x) => (on ? x.filter((y) => y !== p.id) : [...x, p.id]))}
                      className={cn(
                        "relative block aspect-square w-full overflow-hidden rounded-lg border-2 disabled:opacity-40",
                        on ? "border-primary" : "border-transparent",
                      )}
                    >
                      <img src={p.preview} alt="" className="h-full w-full object-cover" />
                      {on && (
                        <span className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Button type="button" onClick={() => onUse(current, picked)} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Use this diary
          </Button>
        </div>
      )}
    </section>
  );
}

const WriteStory = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editSlug = params.get("edit");
  const fromTrip = params.get("fromTrip");
  const { user } = useAuth();
  const existing = useStory(editSlug ?? undefined);
  const editing = existing.data?.story && existing.data.story.author_id === user?.id ? existing.data.story : null;
  const diaries = useDiariesForStory(!editSlug);
  const save = useSaveStory();
  const [draft, setDraft] = useState<StoryDraft>(EMPTY_STORY);
  const [sourceDiaryId, setSourceDiaryId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<"cover" | "photo" | "diary" | null>(null);
  const [loaded, setLoaded] = useState(false);
  const fromConvoy = editSlug ? null : params.get("fromConvoy");
  const convoy = useConvoy(fromConvoy ?? undefined);
  const ridePosts = useConvoyRidePosts(fromConvoy ?? undefined);
  const [eventId, setEventId] = useState<string | null>(null);
  const convoyApplied = useRef(false);
  const coverInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing && !loaded) {
      setDraft({
        title: editing.title,
        excerpt: editing.excerpt ?? "",
        content: editing.content,
        category: (STORY_CATEGORIES.some((c) => c.value === editing.category) ? editing.category : "bike-expeditions") as StoryCategory,
        state: editing.state ?? "",
        tags: editing.tags ?? [],
        cover: editing.cover_image ?? "",
        destination: editing.destination_preload ?? "",
      });
      setLoaded(true);
    }
  }, [editing, loaded]);

  // From a convoy you rode: a first draft with your own photos from the ride, linked to the convoy.
  useEffect(() => {
    const c = convoy.data;
    if (convoyApplied.current || !c || !user || ridePosts.isLoading) return;
    convoyApplied.current = true;
    if (!isConvoyRider(c, user.id) || !canWriteRideStory(c)) return;
    const mine = (ridePosts.data?.photos ?? [])
      .filter((p) => p.authorId === user.id)
      .reverse() // oldest first, the order they were taken in
      .slice(0, MAX_RIDE_PHOTOS)
      .map((p) => p.url);
    const made = convoyToStory({ title: c.title, festival: c.festival, route: readConvoyRoute(c.route), night_stop: c.night_stop }, mine);
    setDraft((cur) => (cur.title.trim() || cur.content.trim() ? cur : { ...cur, ...made }));
    setEventId(c.id);
  }, [convoy.data, ridePosts.isLoading, ridePosts.data, user]);

  const set = <K extends keyof StoryDraft>(k: K, v: StoryDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setError(null);
  };
  const words = useMemo(() => wordCount(draft.content), [draft.content]);

  const pickFile = async (e: ChangeEvent<HTMLInputElement>, kind: "cover" | "photo") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    setUploading(kind);
    try {
      const url = await uploadStoryPhoto(user.id, file, file.name);
      if (kind === "cover") set("cover", url);
      else {
        const el = body.current;
        const at = el ? el.selectionEnd : draft.content.length;
        const line = `\n\n${photoLine(url)}\n\n`;
        set("content", (draft.content.slice(0, at) + line + draft.content.slice(at)).replace(/\n{3,}/g, "\n\n"));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't upload the photo.");
    } finally {
      setUploading(null);
    }
  };

  const useDiary = async (d: DiaryForStory, photoIds: string[]) => {
    if (!user) return;
    setUploading("diary");
    try {
      const chosen = d.photos.filter((p) => photoIds.includes(p.id));
      const copied = await copyDiaryPhotos(user.id, chosen);
      const dayOf = new Map(d.days.map((x) => [x.id, x.day_number]));
      const lines: Record<number, string[]> = {};
      chosen.forEach((p, i) => {
        const day = dayOf.get(p.diary_entry_id) ?? 1;
        (lines[day] ??= []).push(photoLine(copied[i].url, copied[i].caption));
      });
      const made = diaryToStory(d.trip, d.days, lines);
      setDraft((cur) => ({
        ...cur,
        title: cur.title.trim() ? cur.title : made.title,
        content: cur.content.trim() ? `${cur.content.trim()}\n\n${made.content}` : made.content,
        state: cur.state || made.state,
        category: made.category,
        cover: cur.cover || copied[0]?.url || "",
      }));
      setSourceDiaryId(d.days[0]?.id ?? null);
      toast.success("Your diary is in. Edit it into a story.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't use the diary.");
    } finally {
      setUploading(null);
    }
  };

  const addTag = () => {
    const t = cleanTag(tagInput);
    if (t && !draft.tags.includes(t) && draft.tags.length < LIMITS.tags) set("tags", [...draft.tags, t]);
    setTagInput("");
  };

  const submit = (publish: boolean) => {
    const problem = storyDraftError(draft);
    setError(problem);
    if (problem) return;
    save.mutate(
      { id: editing?.id, draft, publish, sourceDiaryId, eventId: editing ? null : eventId },
      {
        onSuccess: (slug) => {
          toast.success(publish ? (editing?.is_published ? "Story updated." : "Your story is live.") : "Saved as a draft.");
          navigate(`/stories/${slug}`);
        },
        onError: (err) => setError(storyErrorMessage(err)),
      },
    );
  };

  if (editSlug && existing.isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-3xl space-y-4 px-4 pt-28 sm:px-6">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (editSlug && !editing) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-xl px-4 pb-16 pt-28 text-center sm:px-6">
          <h1 className="font-display text-3xl">You can't edit this story</h1>
          <p className="mt-2 text-muted-foreground">Only its author can. It may also have been deleted.</p>
          <Button asChild className="mt-6">
            <Link to="/stories">Back to stories</Link>
          </Button>
        </div>
        <Footer />
      </div>
    );
  }

  const busy = save.isPending || !!uploading;

  return (
    <div className="min-h-screen bg-background">
      <SEO title={editing ? "Edit your story" : "Write a story"} description="Share a ride, a road trip or a place in Northeast India." />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          back={{ to: editing ? `/stories/${editing.slug}` : "/stories", label: editing ? "Back to the story" : "All stories" }}
          eyebrow="Stories"
          title={editing ? "Edit your story" : "Write a story"}
          description="Where you went, how the road was, what you'd tell a friend going next. Plain words are best."
          className="max-w-3xl"
        />

        <div className="mx-auto w-full max-w-3xl space-y-8 px-4 pb-16 sm:px-6">
          {!editing && eventId && convoy.data && (
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <Flag className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">
                  The story of {convoy.data.title}
                  {convoy.data.festival && <> to {convoy.data.festival.name}</>}
                </p>
                <p className="text-sm text-muted-foreground">
                  We started a draft with your photos from the ride. Once published, it shows on the convoy page
                  {convoy.data.festival && " and the festival page"}.
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setEventId(null)} aria-label="Don't link this story to the convoy">
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}

          {!editing && diaries.data && diaries.data.length > 0 && (
            <DiaryPicker diaries={diaries.data} initialTrip={fromTrip} busy={uploading === "diary"} onUse={useDiary} />
          )}

          <div className="space-y-1.5">
            <Label htmlFor="story-title">Title</Label>
            <Input
              id="story-title"
              value={draft.title}
              maxLength={LIMITS.titleMax}
              onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. Sela Pass in the first snow"
              className="font-display text-lg"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="story-excerpt">Summary (optional)</Label>
            <Textarea
              id="story-excerpt"
              rows={2}
              value={draft.excerpt}
              maxLength={LIMITS.excerptMax}
              onChange={(e) => set("excerpt", e.target.value)}
              placeholder="One or two lines that make people want to read on"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Cover photo</p>
            {draft.cover ? (
              <div className="relative overflow-hidden rounded-2xl">
                <img src={draft.cover} alt="Cover preview" className="aspect-[16/9] w-full bg-muted object-cover" />
                <Button type="button" size="sm" variant="secondary" className="absolute right-3 top-3" onClick={() => set("cover", "")}>
                  <X className="h-4 w-4" /> Remove
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => coverInput.current?.click()}
                disabled={busy}
                className="flex aspect-[16/7] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card text-sm text-muted-foreground hover:border-foreground/30"
              >
                {uploading === "cover" ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" aria-hidden="true" />}
                Add a cover photo (your own, JPG/PNG/WebP, up to 8 MB)
              </button>
            )}
            <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickFile(e, "cover")} />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Kind of story</legend>
            <div className="flex flex-wrap gap-2">
              {STORY_CATEGORIES.map((c) => (
                <button key={c.value} type="button" aria-pressed={draft.category === c.value} onClick={() => set("category", c.value)} className={chip(draft.category === c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">State (optional)</legend>
            <div className="flex flex-wrap gap-2">
              {NE_STATES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={draft.state === s.value}
                  onClick={() => set("state", draft.state === s.value ? "" : s.value)}
                  className={chip(draft.state === s.value)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-muted p-0.5" role="group" aria-label="Write or preview">
                {(["write", "preview"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tab === t}
                    onClick={() => setTab(t)}
                    className={cn("min-h-10 rounded-md px-3 py-1.5 text-sm font-medium capitalize desk:min-h-0", tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {tab === "write" && (
                <Button type="button" size="sm" variant="outline" onClick={() => photoInput.current?.click()} disabled={busy}>
                  {uploading === "photo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Add a photo
                </Button>
              )}
              <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickFile(e, "photo")} />
            </div>
            {tab === "write" ? (
              <>
                <Label htmlFor="story-body" className="sr-only">
                  Your story
                </Label>
                <Textarea
                  id="story-body"
                  ref={body}
                  rows={18}
                  value={draft.content}
                  maxLength={LIMITS.contentMax}
                  onChange={(e) => set("content", e.target.value)}
                  placeholder={"## Day 1 · Guwahati to Bhalukpong\n\nWe left at 5 am to beat the trucks...\n\n## What I'd tell you\n\n- Fill up at Tezpur\n- **Carry your ILP printout**"}
                  className="font-mono text-base leading-relaxed desk:text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  <span className="tabular-nums">{words}</span> words · about {readTime(draft.content)} min read. Use{" "}
                  <code>## </code> for a heading, <code>- </code> for a list, <code>**bold**</code>, and <code>&gt; </code> for a quote.
                </p>
              </>
            ) : (
              <div className="min-h-[18rem] rounded-xl border border-border bg-card p-5">
                {draft.content.trim() ? <StoryBody content={draft.content} /> : <p className="text-sm text-muted-foreground">Nothing to preview yet.</p>}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="story-tag">Tags (optional, up to {LIMITS.tags})</Label>
            <div className="flex flex-wrap gap-1.5">
              {draft.tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs">
                  #{t}
                  <button type="button" onClick={() => set("tags", draft.tags.filter((x) => x !== t))} aria-label={`Remove tag ${t}`}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                id="story-tag"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="e.g. sela-pass, monsoon"
                disabled={draft.tags.length >= LIMITS.tags}
              />
              <Button type="button" variant="outline" onClick={addTag} disabled={!tagInput.trim() || draft.tags.length >= LIMITS.tags} aria-label="Add tag">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="story-destination">Plan-a-trip destination (optional)</Label>
            <Input
              id="story-destination"
              value={draft.destination}
              maxLength={80}
              onChange={(e) => set("destination", e.target.value)}
              placeholder="e.g. Tawang"
            />
            <p className="text-xs text-muted-foreground">Readers get a "Plan this trip" button that starts a route there.</p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-5">
            <Button type="button" variant="ghost" onClick={() => submit(false)} disabled={busy}>
              {editing?.is_published ? "Move to drafts" : "Save draft"}
            </Button>
            <Button type="button" onClick={() => submit(true)} disabled={busy}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
              {editing?.is_published ? "Update story" : "Publish"}
            </Button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default WriteStory;
