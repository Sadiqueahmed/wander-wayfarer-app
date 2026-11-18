/** Stories (P6.6): reading, writing, liking and importing from a trip diary. Stored in `guides`. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Tables } from "@/integrations/supabase/types";
import type { DiaryDay, DiaryTrip, StoryDraft } from "@/lib/stories";

export type StoryRow = Tables<"guides">;
export interface Author {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  is_verified: boolean | null;
  bio?: string | null;
}
export type Story = StoryRow & { author: Author | null; liked: boolean };

export const storyKeys = {
  all: ["stories"] as const,
  list: (f: StoryFilters) => ["stories", "list", f] as const,
  one: (slug: string | undefined) => ["stories", "one", slug] as const,
  mine: (uid: string | undefined) => ["stories", "mine", uid] as const,
  diaries: (uid: string | undefined) => ["stories", "diaries", uid] as const,
};

export interface StoryFilters {
  category?: string;
  state?: string;
  search?: string;
}

export async function withAuthors(rows: StoryRow[], userId: string | undefined): Promise<Story[]> {
  const ids = [...new Set(rows.map((r) => r.author_id))];
  const [people, likes] = await Promise.all([
    ids.length
      ? supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified, bio").in("user_id", ids)
      : Promise.resolve({ data: [] as Author[] }),
    userId && rows.length
      ? supabase.from("guide_likes").select("guide_id").eq("user_id", userId).in("guide_id", rows.map((r) => r.id))
      : Promise.resolve({ data: [] as { guide_id: string }[] }),
  ]);
  const byId = new Map((people.data ?? []).map((p) => [p.user_id, p as Author]));
  const liked = new Set((likes.data ?? []).map((l) => l.guide_id));
  return rows.map((r) => ({ ...r, tags: r.tags ?? [], author: byId.get(r.author_id) ?? null, liked: liked.has(r.id) }));
}

/** Published stories, featured first, then newest. */
export function useStoryList(filters: StoryFilters = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...storyKeys.list(filters), user?.id],
    queryFn: async () => {
      let q = supabase
        .from("guides")
        .select("*")
        .eq("is_published", true)
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(60);
      if (filters.category && filters.category !== "all") q = q.eq("category", filters.category);
      if (filters.state) q = q.eq("state", filters.state);
      const term = filters.search?.trim().replace(/[%,()]/g, " ");
      if (term) q = q.or(`title.ilike.%${term}%,excerpt.ilike.%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      return withAuthors(data ?? [], user?.id);
    },
  });
}

/** One story by slug (published, or your own draft), with 3 related stories. */
export function useStory(slug: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...storyKeys.one(slug), user?.id],
    enabled: !!slug,
    queryFn: async () => {
      const { data, error } = await supabase.from("guides").select("*").eq("slug", slug!).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const [[story], convoy] = await Promise.all([withAuthors([data], user?.id), storyConvoy(data.event_id)]);
      let rel = supabase
        .from("guides")
        .select("id, slug, title, cover_image, category, state, read_time_min, excerpt")
        .eq("is_published", true)
        .neq("id", data.id)
        .order("created_at", { ascending: false })
        .limit(3);
      rel = data.state ? rel.eq("state", data.state) : rel.eq("category", data.category);
      const { data: related } = await rel;
      return { story, related: related ?? [], convoy };
    },
  });
}

export interface StoryConvoy {
  id: string;
  title: string;
  festival: { name: string; slug: string } | null;
}

/** The convoy a story came from, when you can see it (a private club's stays hidden). */
async function storyConvoy(eventId: string | null): Promise<StoryConvoy | null> {
  if (!eventId) return null;
  const { data } = await supabase
    .from("community_events")
    .select("id, title, festival:northeast_events!community_events_festival_id_fkey(name, slug)")
    .eq("id", eventId)
    .maybeSingle();
  return (data as unknown as StoryConvoy | null) ?? null;
}

/**
 * Published stories from convoys that rode to this festival, any year (matched
 * by the festival's name, since each year is its own row). The inner join
 * drops stories whose convoy you can't see.
 */
export function useFestivalRideStories(festivalName: string | null | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["stories", "festival-rides", festivalName, user?.id],
    enabled: !!festivalName,
    queryFn: async (): Promise<Story[]> => {
      const { data, error } = await supabase
        .from("guides")
        .select(
          "*, ride:community_events!guides_event_id_fkey!inner(id, festival:northeast_events!community_events_festival_id_fkey!inner(name))",
        )
        .eq("is_published", true)
        .eq("ride.festival.name", festivalName!)
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      const rows = ((data ?? []) as unknown as (StoryRow & { ride?: unknown })[]).map(({ ride: _ride, ...r }) => r as StoryRow);
      return withAuthors(rows, user?.id);
    },
  });
}

/** Published stories written from one convoy's ride. */
export function useConvoyStories(eventId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["stories", "convoy", eventId, user?.id],
    enabled: !!eventId,
    queryFn: async (): Promise<Story[]> => {
      const { data, error } = await supabase
        .from("guides")
        .select("*")
        .eq("event_id", eventId!)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return withAuthors(data ?? [], user?.id);
    },
  });
}

/** Someone's published stories, newest first (their public profile). */
export function useUserStories(authorId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["stories", "by", authorId, user?.id],
    enabled: !!authorId,
    queryFn: async (): Promise<Story[]> => {
      const { data, error } = await supabase
        .from("guides")
        .select("*")
        .eq("author_id", authorId!)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(6);
      if (error) throw error;
      return withAuthors(data ?? [], user?.id);
    },
  });
}

/** My stories, drafts included, newest first. */
export function useMyStories() {
  const { user } = useAuth();
  return useQuery({
    queryKey: storyKeys.mine(user?.id),
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("guides")
        .select("id, slug, title, is_published, updated_at, cover_image")
        .eq("author_id", user!.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useToggleStoryLike() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, liked }: { id: string; liked: boolean }) => {
      if (!user) throw new Error("Sign in to like stories.");
      const { error } = liked
        ? await supabase.from("guide_likes").delete().match({ guide_id: id, user_id: user.id })
        : await supabase.from("guide_likes").insert({ guide_id: id, user_id: user.id });
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: storyKeys.all }),
  });
}

/** Counts a view once per story per browser session. */
export function countStoryView(id: string) {
  const key = `story-viewed:${id}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // storage blocked: count anyway
  }
  supabase.rpc("count_story_view", { p_story: id }).then(() => undefined, () => undefined);
}

export function useSaveStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      draft,
      publish,
      sourceDiaryId,
      eventId,
    }: {
      id?: string;
      draft: StoryDraft;
      publish: boolean;
      sourceDiaryId?: string | null;
      /** A new story from a convoy's ride (only its riders; checked by the database). */
      eventId?: string | null;
    }): Promise<string> => {
      const row = {
        title: draft.title.trim(),
        excerpt: draft.excerpt.trim() || null,
        content: draft.content.trim(),
        cover_image: draft.cover || null,
        category: draft.category,
        state: draft.state || null,
        tags: draft.tags,
        destination_preload: draft.destination.trim() || null,
        is_published: publish,
      };
      if (id) {
        const { data, error } = await supabase.from("guides").update(row).eq("id", id).select("slug").single();
        if (error) throw error;
        return data.slug;
      }
      const { data, error } = await supabase
        .from("guides")
        // author_id and slug are set by the database
        .insert({ ...row, source_diary_id: sourceDiaryId ?? null, event_id: eventId ?? null } as never)
        .select("slug")
        .single();
      if (error) throw error;
      return (data as { slug: string }).slug;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: storyKeys.all }),
  });
}

export function useDeleteStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase.from("guides").delete({ count: "exact" }).eq("id", id);
      if (error) throw error;
      if (count === 0) throw new Error("Couldn't delete this story.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: storyKeys.all }),
  });
}

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Uploads a photo to the public community-images bucket under my folder; returns its URL. */
export async function uploadStoryPhoto(userId: string, file: Blob, name = "photo.jpg"): Promise<string> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error("Use a JPG, PNG or WebP photo.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("That photo is over 8 MB. Pick a smaller one.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/stories/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("community-images").upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message || `Couldn't upload ${name}.`);
  return supabase.storage.from("community-images").getPublicUrl(path).data.publicUrl;
}

export interface DiaryPhoto {
  id: string;
  diary_entry_id: string;
  caption: string | null;
  /** Signed, short-lived URL for previewing the private file. */
  preview: string;
}
export interface DiaryForStory {
  trip: DiaryTrip & { id: string };
  days: Array<DiaryDay & { id: string }>;
  photos: DiaryPhoto[];
}

/** My trips that have diary notes or photos, newest first, for "Start from a trip diary". */
export function useDiariesForStory(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: storyKeys.diaries(user?.id),
    enabled: !!user && enabled,
    queryFn: async (): Promise<DiaryForStory[]> => {
      const { data: entries, error } = await supabase
        .from("trip_diary_entries")
        .select("id, trip_id, day_number, entry_date, reflection, mood")
        .eq("user_id", user!.id)
        .order("day_number", { ascending: true });
      if (error) throw error;
      if (!entries?.length) return [];
      const tripIds = [...new Set(entries.map((e) => e.trip_id))];
      const [{ data: trips }, { data: photos }] = await Promise.all([
        supabase.from("trips").select("id, title, start_location, end_location, start_date, end_date").in("id", tripIds),
        supabase
          .from("trip_diary_photos")
          .select("id, diary_entry_id, image_url, caption, display_order")
          .in("diary_entry_id", entries.map((e) => e.id))
          .order("display_order", { ascending: true }),
      ]);
      const paths = (photos ?? []).map((p) => {
        const i = p.image_url.indexOf("/trip-diary/");
        return i === -1 ? null : decodeURIComponent(p.image_url.slice(i + "/trip-diary/".length).split("?")[0]);
      });
      const valid = paths.filter((p): p is string => !!p);
      const { data: signed } = valid.length
        ? await supabase.storage.from("trip-diary").createSignedUrls(valid, 60 * 60)
        : { data: [] as { signedUrl: string | null }[] };
      const signedByPath = new Map(valid.map((p, i) => [p, signed?.[i]?.signedUrl ?? null]));
      const photoRows: DiaryPhoto[] = (photos ?? [])
        .map((p, i) => ({ id: p.id, diary_entry_id: p.diary_entry_id, caption: p.caption, preview: paths[i] ? signedByPath.get(paths[i]!) ?? "" : "" }))
        .filter((p) => p.preview);
      return (trips ?? [])
        .map((t) => {
          const days = entries.filter((e) => e.trip_id === t.id);
          const dayIds = new Set(days.map((d) => d.id));
          return { trip: t, days, photos: photoRows.filter((p) => dayIds.has(p.diary_entry_id)) };
        })
        .filter((d) => d.days.some((x) => x.reflection?.trim()) || d.photos.length)
        .sort((a, b) => (b.trip.start_date ?? "").localeCompare(a.trip.start_date ?? ""));
    },
  });
}

/** Copies private diary photos into public story photos. Returns URL + caption, in order. */
export async function copyDiaryPhotos(userId: string, photos: DiaryPhoto[]): Promise<Array<{ url: string; caption: string }>> {
  const out: Array<{ url: string; caption: string }> = [];
  for (const p of photos) {
    const res = await fetch(p.preview);
    if (!res.ok) throw new Error("Couldn't read one of your diary photos. Try again.");
    const blob = await res.blob();
    const typed = PHOTO_TYPES.includes(blob.type) ? blob : new Blob([blob], { type: "image/jpeg" });
    out.push({ url: await uploadStoryPhoto(userId, typed), caption: p.caption ?? "" });
  }
  return out;
}
