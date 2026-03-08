/**
 * DiaryFeed — Displays published trip diary entries from all users
 * as inspiration cards in the community section.
 */
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BookHeart, MapPin, Calendar, Camera } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface PublishedDiaryEntry {
  id: string;
  trip_id: string;
  user_id: string;
  day_number: number;
  entry_date: string | null;
  reflection: string | null;
  created_at: string;
  trip_title: string;
  trip_start: string;
  trip_end: string;
  trip_route: string;
  author_name: string;
  author_avatar: string | null;
  photos: { id: string; image_url: string; caption: string | null }[];
}

const DiaryFeed = () => {
  const [entries, setEntries] = useState<PublishedDiaryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPublishedEntries();
  }, []);

  const fetchPublishedEntries = async () => {
    setLoading(true);
    try {
      // Fetch published diary entries
      const { data: diaryData, error } = await (supabase as any)
        .from("trip_diary_entries")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      if (!diaryData || diaryData.length === 0) {
        setEntries([]);
        setLoading(false);
        return;
      }

      // Get unique trip IDs and user IDs
      const tripIds = [...new Set(diaryData.map((e: any) => e.trip_id))] as string[];
      const userIds = [...new Set(diaryData.map((e: any) => e.user_id))] as string[];
      const entryIds = diaryData.map((e: any) => e.id) as string[];

      // Fetch trips, profiles, and photos in parallel
      const [tripsRes, profilesRes, photosRes] = await Promise.all([
        supabase.from("trips").select("id, title, start_date, end_date, start_location, end_location").in("id", tripIds),
        supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds),
        (supabase as any).from("trip_diary_photos").select("*").in("diary_entry_id", entryIds),
      ]);

      const tripMap = new Map((tripsRes.data || []).map((t: any) => [t.id, t]));
      const profileMap = new Map((profilesRes.data || []).map((p: any) => [p.user_id, p]));
      const photosByEntry = new Map<string, any[]>();
      for (const photo of (photosRes.data || [])) {
        const list = photosByEntry.get(photo.diary_entry_id) || [];
        list.push(photo);
        photosByEntry.set(photo.diary_entry_id, list);
      }

      const mapped: PublishedDiaryEntry[] = diaryData.map((entry: any) => {
        const trip = tripMap.get(entry.trip_id);
        const profile = profileMap.get(entry.user_id);
        return {
          id: entry.id,
          trip_id: entry.trip_id,
          user_id: entry.user_id,
          day_number: entry.day_number,
          entry_date: entry.entry_date,
          reflection: entry.reflection,
          created_at: entry.created_at,
          trip_title: trip?.title || "Untitled Trip",
          trip_start: trip?.start_date || "",
          trip_end: trip?.end_date || "",
          trip_route: trip ? `${trip.start_location} → ${trip.end_location}` : "",
          author_name: profile?.full_name || "Traveller",
          author_avatar: profile?.avatar_url || null,
          photos: photosByEntry.get(entry.id) || [],
        };
      });

      setEntries(mapped);
    } catch (err) {
      console.error("Failed to fetch published diary entries:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <BookHeart className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Travel Diaries</h3>
        </div>
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-3">
              <div className="flex gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-16 w-full mb-3" />
              <Skeleton className="h-40 w-full rounded-lg" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (entries.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <BookHeart className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-semibold">Travel Diaries</h3>
        <Badge variant="secondary" className="text-xs">{entries.length} stories</Badge>
      </div>

      {entries.map((entry) => {
        const initials = entry.author_name.substring(0, 2).toUpperCase();
        return (
          <Card key={entry.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={entry.author_avatar || undefined} />
                  <AvatarFallback className="text-sm">{initials}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-sm">{entry.author_name}</h4>
                    <Badge variant="outline" className="text-xs gap-1 bg-primary/5 text-primary border-primary/20">
                      <BookHeart className="h-3 w-3" />
                      Day {entry.day_number}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                    <span className="font-medium truncate">{entry.trip_title}</span>
                    {entry.trip_route && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-0.5 truncate">
                          <MapPin className="h-3 w-3" />
                          {entry.trip_route}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {entry.entry_date && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1 flex-shrink-0">
                    <Calendar className="h-3 w-3" />
                    {new Date(entry.entry_date).toLocaleDateString()}
                  </span>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-0 space-y-3">
              {/* Reflection text */}
              {entry.reflection && (
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">
                  {entry.reflection}
                </p>
              )}

              {/* Photo grid */}
              {entry.photos.length > 0 && (
                <div className={`grid gap-2 ${
                  entry.photos.length === 1
                    ? "grid-cols-1"
                    : entry.photos.length === 2
                    ? "grid-cols-2"
                    : "grid-cols-3"
                }`}>
                  {entry.photos.slice(0, 6).map((photo) => (
                    <div key={photo.id} className="relative group">
                      <img
                        src={photo.image_url}
                        alt={photo.caption || `Travel photo`}
                        className="w-full h-40 object-cover rounded-lg"
                      />
                      {photo.caption && (
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2 rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-xs text-white">{photo.caption}</p>
                        </div>
                      )}
                    </div>
                  ))}
                  {entry.photos.length > 6 && (
                    <div className="flex items-center justify-center bg-muted rounded-lg h-40">
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Camera className="h-4 w-4" />
                        +{entry.photos.length - 6} more
                      </span>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default DiaryFeed;
