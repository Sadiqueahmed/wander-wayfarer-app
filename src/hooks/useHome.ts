import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { STAY_LISTING_TYPES, type Stay } from "@/types/stay";
import { unexpiredFilter } from "@/lib/roadReports";
import { placeImage } from "@/data/placePhotos";
import { placeKeyword } from "@/lib/homeTrip";
import { pickCurrentTrip } from "@/lib/trips/tripStage";

/**
 * Read-only queries behind the home page (P2.5). Every section shows an honest
 * empty state when its query returns nothing, so these never invent rows.
 */

export type FeaturedPlace = Pick<
  Tables<"destinations">,
  "id" | "slug" | "name" | "state" | "category" | "best_time" | "description" | "images" | "image_credits"
>;

/** Featured destinations, one per name. Ratings were seed numbers (cleared in P3.1), so order is by name. */
export function useFeaturedPlaces(limit = 6) {
  return useQuery({
    queryKey: ["home", "featured-places", limit],
    queryFn: async (): Promise<FeaturedPlace[]> => {
      const { data, error } = await supabase
        .from("destinations")
        .select("id, slug, name, state, category, best_time, description, images, image_credits")
        .eq("is_featured", true)
        .order("name")
        .limit(limit * 3);
      if (error) throw error;
      const seen = new Set<string>();
      const unique = (data ?? []).filter((d) => !seen.has(d.name) && seen.add(d.name));
      // Places with a real photo first.
      const hasPhoto = (d: FeaturedPlace) => (d.images ?? []).some((src) => src && src !== "/placeholder.svg");
      return [...unique.filter(hasPhoto), ...unique.filter((d) => !hasPhoto(d))].slice(0, limit);
    },
    staleTime: 30 * 60_000,
  });
}

/**
 * Verified stays only. Pending ones never reach the home page. Stays with a
 * photo come first, so the home row isn't mostly empty photo bands.
 */
export function useVerifiedStays(limit = 3) {
  return useQuery({
    queryKey: ["home", "verified-stays", limit],
    queryFn: async (): Promise<Stay[]> => {
      const { data, error } = await supabase
        .from("stays")
        .select("*")
        .eq("status", "verified")
        .in("listing_type", [...STAY_LISTING_TYPES])
        .order("updated_at", { ascending: false })
        .limit(limit * 4);
      if (error) {
        if (error.code === "PGRST205" || error.code === "42P01") return [];
        throw error;
      }
      // Stable sort: newest first within each group.
      return [...(data ?? [])].sort((a, b) => Number(!a.image_url) - Number(!b.image_url)).slice(0, limit);
    },
    staleTime: 10 * 60_000,
  });
}

export interface PostPreview {
  id: string;
  content: string;
  location: string | null;
  created_at: string;
  author: string | null;
  /** The author's own photo, or null (the list draws initials then). */
  authorAvatar: string | null;
  community: string | null;
  /** The club's cover image, when the post is in a club that has one. */
  communityCover: string | null;
  /** The post's first photo, when it has any. */
  image: string | null;
}

type PostRow = Pick<Tables<"community_posts">, "id" | "content" | "location" | "created_at" | "user_id" | "community_id"> & {
  post_images: Pick<Tables<"post_images">, "image_url" | "display_order">[] | null;
};

async function withAuthorsAndClubs(posts: PostRow[]): Promise<PostPreview[]> {
  const userIds = [...new Set(posts.map((p) => p.user_id))];
  const clubIds = [...new Set(posts.map((p) => p.community_id).filter((id): id is string => !!id))];
  type ProfileRow = { user_id: string; full_name: string | null; avatar_url: string | null };
  type ClubRow = { id: string; name: string; cover_image_url: string | null };
  const [profiles, clubs] = await Promise.all([
    userIds.length
      ? supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds)
      : Promise.resolve({ data: [] as ProfileRow[] }),
    clubIds.length
      ? supabase.from("communities").select("id, name, cover_image_url").in("id", clubIds)
      : Promise.resolve({ data: [] as ClubRow[] }),
  ]);
  const people = new Map((profiles.data ?? []).map((p) => [p.user_id, p]));
  const clubMap = new Map((clubs.data ?? []).map((c) => [c.id, c]));
  return posts.map((p) => {
    const person = people.get(p.user_id);
    const club = p.community_id ? clubMap.get(p.community_id) : undefined;
    const first = [...(p.post_images ?? [])].sort((a, b) => a.display_order - b.display_order)[0];
    return {
      id: p.id,
      content: p.content,
      location: p.location,
      created_at: p.created_at,
      author: person?.full_name ?? null,
      authorAvatar: person?.avatar_url || null,
      community: club?.name ?? null,
      communityCover: club?.cover_image_url || null,
      image: first?.image_url ?? null,
    };
  });
}

const POST_COLUMNS = "id, content, location, created_at, user_id, community_id, post_images(image_url, display_order)";

/** The latest public posts about a place (location set), for the guest community teaser. */
export function useLatestPosts(limit = 3) {
  return useQuery({
    queryKey: ["home", "latest-posts", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_posts")
        .select(POST_COLUMNS)
        .not("location", "is", null)
        .neq("location", "")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return withAuthorsAndClubs((data ?? []) as PostRow[]);
    },
    staleTime: 5 * 60_000,
  });
}

export type ActiveTrip = Pick<
  Tables<"trips">,
  "id" | "title" | "start_location" | "end_location" | "start_date" | "end_date" | "status" | "total_distance" | "updated_at"
>;

/**
 * The current trip (T0.2): the one on the road today, else the one touched last that's still
 * ahead, drafts included. The rule lives in pickCurrentTrip.
 */
export function useActiveTrip(userId: string) {
  return useQuery({
    queryKey: ["home", "active-trip", userId],
    queryFn: async (): Promise<ActiveTrip | null> => {
      const { data, error } = await supabase
        .from("trips")
        .select("id, title, start_location, end_location, start_date, end_date, status, total_distance, updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return pickCurrentTrip(data ?? []);
    },
    staleTime: 60_000,
  });
}

export type RoadAlert = Pick<
  Tables<"road_reports">,
  "id" | "route_name" | "location" | "description" | "severity" | "report_type" | "created_at"
>;

/** Lower-cased words of 4+ letters, used to match reports against a trip's start and end. */
const placeWords = (...values: (string | null | undefined)[]) =>
  values
    .flatMap((v) => (v ?? "").toLowerCase().split(/[^a-z]+/))
    .filter((w) => w.length >= 4 && !["road", "district", "india", "state", "pradesh"].includes(w));

/**
 * Live road reports (same rule as /road: active and not expired). With a trip, reports that mention its start or end come
 * first and are flagged onRoute. Text matching only until trips store route geometry.
 */
export function useRoadAlerts(trip: Pick<ActiveTrip, "start_location" | "end_location"> | null, limit = 4) {
  return useQuery({
    queryKey: ["home", "road-alerts", trip?.start_location, trip?.end_location, limit],
    queryFn: async (): Promise<(RoadAlert & { onRoute: boolean })[]> => {
      const { data, error } = await supabase
        .from("road_reports")
        .select("id, route_name, location, description, severity, report_type, created_at")
        .eq("is_active", true)
        .or(unexpiredFilter())
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      const words = trip ? placeWords(trip.start_location, trip.end_location) : [];
      const tagged = (data ?? []).map((r) => {
        const text = `${r.route_name} ${r.location}`.toLowerCase();
        return { ...r, onRoute: words.some((w) => text.includes(w)) };
      });
      return [...tagged.filter((r) => r.onRoute), ...tagged.filter((r) => !r.onRoute)].slice(0, limit);
    },
    staleTime: 2 * 60_000,
  });
}

export interface ClubActivity {
  clubCount: number;
  posts: PostPreview[];
  events: Pick<Tables<"community_events">, "id" | "title" | "event_date" | "location" | "community_id">[];
}

/** Recent posts and upcoming events in the clubs the user has joined. */
export function useClubActivity(userId: string) {
  return useQuery({
    queryKey: ["home", "club-activity", userId],
    queryFn: async (): Promise<ClubActivity> => {
      const { data: memberships, error } = await supabase
        .from("community_members")
        .select("community_id")
        .eq("user_id", userId)
        .eq("status", "approved");
      if (error) throw error;
      const clubIds = (memberships ?? []).map((m) => m.community_id);
      if (clubIds.length === 0) return { clubCount: 0, posts: [], events: [] };
      const [posts, events] = await Promise.all([
        supabase
          .from("community_posts")
          .select(POST_COLUMNS)
          .in("community_id", clubIds)
          .order("created_at", { ascending: false })
          .limit(3),
        supabase
          .from("community_events")
          .select("id, title, event_date, location, community_id")
          .in("community_id", clubIds)
          .gte("event_date", new Date().toISOString())
          .order("event_date", { ascending: true })
          .limit(2),
      ]);
      return {
        clubCount: clubIds.length,
        posts: await withAuthorsAndClubs((posts.data ?? []) as PostRow[]),
        events: events.data ?? [],
      };
    },
    staleTime: 2 * 60_000,
  });
}

/** First name from the profile, or null. */
export function useFirstName(userId: string) {
  return useQuery({
    queryKey: ["home", "first-name", userId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name").eq("user_id", userId).maybeSingle();
      return data?.full_name?.trim().split(/\s+/)[0] || null;
    },
    staleTime: 30 * 60_000,
  });
}

/**
 * A real photo of where the trip ends, for the app's Home hero (P11.8 B2):
 * the first destination whose name starts with the end place's first part.
 * Null when there's no match or no photo; the hero then uses its own.
 */
export function useTripPhoto(endLocation: string | null | undefined) {
  const key = placeKeyword(endLocation);
  return useQuery({
    queryKey: ["home", "trip-photo", key],
    enabled: !!key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("destinations")
        .select("name, images, image_credits")
        .ilike("name", `${key!.replace(/[%_]/g, "")}%`)
        .limit(5);
      if (error) throw error;
      for (const d of data ?? []) {
        const img = placeImage(d);
        if (img) return img;
      }
      return null;
    },
    staleTime: 30 * 60_000,
  });
}
