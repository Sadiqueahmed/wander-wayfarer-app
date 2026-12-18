/**
 * TripCard — Single trip card with variant-specific actions.
 * - upcoming: Edit Itinerary button, Delete trip (R1.5)
 * - active: Live status, Delete trip (R1.5)
 * - past: Diary reflections, photos, "Write a story from this trip" (P6.6), documents
 */
import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  MapPin,
  Calendar,
  Edit3,
  Eye,
  BookHeart,
  Camera,
  FileText,
  PenLine,
  ChevronDown,
  ChevronUp,
  Trash2,
  Upload,
  Loader2,
  Star,
  Flag,
  Undo2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useTrips, type Trip } from "@/hooks/useTrips";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import VibeRatingDialog from "@/components/profile/VibeRatingDialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SectionLoader } from "@/components/ui/spinner";
import { isNative } from "@/lib/native/platform";

interface DiaryEntry {
  id: string;
  trip_id: string;
  day_number: number;
  entry_date: string | null;
  reflection: string | null;
  mood: string;
  is_published: boolean;
  photos?: DiaryPhoto[];
}

interface DiaryPhoto {
  id: string;
  image_url: string;
  caption: string | null;
  display_order: number;
}

interface TripCardProps {
  trip: Trip;
  variant: "upcoming" | "active" | "past";
  userId: string;
  onUpdate: () => void;
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  planned: "bg-river/10 text-river border-river/20",
  ongoing: "bg-safe/10 text-safe border-safe/30",
  completed: "bg-forest/10 text-forest border-forest/20",
};

/**
 * The trip-diary bucket is private, so stored URLs (saved as public URLs) can't
 * be opened directly. Swap each for a short-lived signed URL for display.
 */
async function withSignedDiaryUrls<T extends { image_url: string }>(photos: T[]): Promise<T[]> {
  const pathOf = (url: string) => {
    const i = url.indexOf("/trip-diary/");
    return i === -1 ? null : decodeURIComponent(url.slice(i + "/trip-diary/".length).split("?")[0]);
  };
  const paths = photos.map((p) => pathOf(p.image_url)).filter((p): p is string => !!p);
  if (paths.length === 0) return photos;
  const { data } = await supabase.storage.from("trip-diary").createSignedUrls(paths, 60 * 60);
  const signed = new Map((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
  return photos.map((p) => {
    const path = pathOf(p.image_url);
    const url = path ? signed.get(path) : undefined;
    return url ? { ...p, image_url: url } : p;
  });
}

const TripCard = ({ trip, variant, userId, onUpdate }: TripCardProps) => {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [loadingDiary, setLoadingDiary] = useState(false);
  const [savingEntry, setSavingEntry] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState<string | null>(null);
  const [showVibeRating, setShowVibeRating] = useState(false);
  const [vibeTargetUser, setVibeTargetUser] = useState<{ id: string; name: string } | null>(null);
  const [tripParticipants, setTripParticipants] = useState<{ user_id: string; full_name: string }[]>([]);
  const [markingDone, setMarkingDone] = useState(false);
  const { deleteTrip } = useTrips();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /** Delete the trip after the rider confirms (R1.5). deleteTrip shows its own toasts. */
  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteTrip(trip.id);
      setConfirmingDelete(false);
      onUpdate();
    } catch {
      // The error toast comes from deleteTrip; keep the dialog open so they can retry.
    } finally {
      setDeleting(false);
    }
  };

  /** "We made it": a completed trip stamps the Passport (P8.2). */
  const setDone = async (done: boolean) => {
    setMarkingDone(true);
    const { error } = await supabase
      .from("trips")
      .update({ status: done ? "completed" : "planned" })
      .eq("id", trip.id);
    setMarkingDone(false);
    if (error) {
      toast({ variant: "destructive", title: "Couldn't update the trip", description: error.message });
      return;
    }
    toast({ title: done ? "Trip marked as done" : "Trip no longer marked as done", description: done ? "Its states are stamped in your Passport." : undefined });
    onUpdate();
  };

  const tripDays = (() => {
    if (!trip.start_date || !trip.end_date) return 1;
    const diff = new Date(trip.end_date).getTime() - new Date(trip.start_date).getTime();
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1);
  })();

  const fetchDiaryEntries = useCallback(async () => {
    setLoadingDiary(true);
    try {
      const { data, error } = await supabase
        .from("trip_diary_entries" as any)
        .select("*")
        .eq("trip_id", trip.id)
        .order("day_number", { ascending: true });

      if (error) throw error;

      // Fetch photos for each entry
      const entries = (data || []) as any[];
      const entryIds = entries.map((e: any) => e.id);
      let photos: any[] = [];
      if (entryIds.length > 0) {
        const { data: photoData } = await supabase
          .from("trip_diary_photos" as any)
          .select("*")
          .in("diary_entry_id", entryIds)
          .order("display_order", { ascending: true });
        photos = (photoData || []) as any[];
        photos = await withSignedDiaryUrls(photos);
      }

      setDiaryEntries(
        entries.map((e: any) => ({
          ...e,
          photos: photos.filter((p: any) => p.diary_entry_id === e.id),
        }))
      );
    } catch (err) {
      console.error("Failed to fetch diary entries:", err);
    } finally {
      setLoadingDiary(false);
    }
  }, [trip.id]);

  useEffect(() => {
    if (expanded && variant === "past") {
      fetchDiaryEntries();
    }
  }, [expanded, variant, fetchDiaryEntries]);

  const ensureDiaryEntry = async (dayNumber: number): Promise<string> => {
    const existing = diaryEntries.find((e) => e.day_number === dayNumber);
    if (existing) return existing.id;

    const entryDate = trip.start_date
      ? new Date(new Date(trip.start_date).getTime() + (dayNumber - 1) * 86400000)
          .toISOString()
          .split("T")[0]
      : null;

    const { data, error } = await supabase
      .from("trip_diary_entries" as any)
      .insert({
        trip_id: trip.id,
        user_id: userId,
        day_number: dayNumber,
        entry_date: entryDate,
      } as any)
      .select()
      .single();

    if (error) throw error;
    await fetchDiaryEntries();
    return (data as any).id;
  };

  const saveReflection = async (dayNumber: number, reflection: string) => {
    setSavingEntry(`day-${dayNumber}`);
    try {
      const entryId = await ensureDiaryEntry(dayNumber);
      const { error } = await supabase
        .from("trip_diary_entries" as any)
        .update({ reflection } as any)
        .eq("id", entryId);
      if (error) throw error;
      toast({ title: "Saved", description: `Day ${dayNumber} reflection saved.` });
      await fetchDiaryEntries();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "Failed to save reflection." });
    } finally {
      setSavingEntry(null);
    }
  };

  const handlePhotoUpload = async (dayNumber: number, file: File) => {
    setUploadingPhoto(`day-${dayNumber}`);
    try {
      const entryId = await ensureDiaryEntry(dayNumber);
      const ext = file.name.split(".").pop();
      const path = `${userId}/${trip.id}/day-${dayNumber}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("trip-diary")
        .upload(path, file);
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from("trip-diary").getPublicUrl(path);

      const { error } = await supabase
        .from("trip_diary_photos" as any)
        .insert({
          diary_entry_id: entryId,
          user_id: userId,
          image_url: urlData.publicUrl,
          display_order: 0,
        } as any);
      if (error) throw error;

      toast({ title: "Photo uploaded!", description: `Added to Day ${dayNumber}.` });
      await fetchDiaryEntries();
    } catch (err) {
      toast({ variant: "destructive", title: "Upload failed", description: "Could not upload photo." });
    } finally {
      setUploadingPhoto(null);
    }
  };

  const deletePhoto = async (photoId: string) => {
    try {
      const { error } = await supabase
        .from("trip_diary_photos" as any)
        .delete()
        .eq("id", photoId);
      if (error) throw error;
      await fetchDiaryEntries();
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete photo." });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start gap-3">
          <div className="min-w-0">
            <CardTitle className="text-lg [overflow-wrap:anywhere]">{trip.title}</CardTitle>
            {trip.description && <CardDescription className="line-clamp-2">{trip.description}</CardDescription>}
          </div>
          <Badge variant="outline" className={"shrink-0 " + (STATUS_BADGE[trip.status || "draft"] || STATUS_BADGE.draft)}>
            {trip.status || "draft"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Route & dates */}
        <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 sm:gap-4">
          <div className="flex min-w-0 items-center text-muted-foreground">
            <MapPin className="h-4 w-4 mr-2 flex-shrink-0" />
            <span className="truncate">{trip.start_location} → {trip.end_location}</span>
          </div>
          {trip.start_date && (
            <div className="flex items-center text-muted-foreground">
              <Calendar className="h-4 w-4 mr-2 flex-shrink-0" />
              <span>
                {new Date(trip.start_date).toLocaleDateString()}
                {trip.end_date && ` – ${new Date(trip.end_date).toLocaleDateString()}`}
              </span>
            </div>
          )}
        </div>

        {/* Action buttons by variant */}
        <div className="flex flex-wrap gap-2">
          {variant === "upcoming" && (
            <>
              <Button size="sm" asChild>
                <a href={`/plan?trip=${trip.id}`}>
                  <Edit3 className="h-3.5 w-3.5 mr-1.5" />
                  Edit Itinerary
                </a>
              </Button>
              <Button size="sm" variant="outline" asChild>
                {/* The app has the trip's own screen (P11.8 B5b); the website opens the planner. */}
                <Link to={isNative() ? `/trips/${trip.id}` : `/plan?trip=${trip.id}`}>
                  <Eye className="h-3.5 w-3.5 mr-1.5" />
                  Preview
                </Link>
              </Button>
            </>
          )}
          {variant === "active" && (
            <>
              <Button size="sm" asChild>
                <Link to={isNative() ? `/trips/${trip.id}` : `/plan?trip=${trip.id}`}>
                  <Eye className="h-3.5 w-3.5 mr-1.5" />
                  Live View
                </Link>
              </Button>
              <Badge variant="outline" className="bg-safe/10 text-safe border-safe/30 animate-pulse">
                In progress
              </Badge>
            </>
          )}
          {(variant === "past" || variant === "active") && trip.status !== "completed" && (
            <Button size="sm" className="gap-1.5" disabled={markingDone} onClick={() => setDone(true)}>
              {markingDone ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Flag className="h-3.5 w-3.5" />}
              We made it
            </Button>
          )}
          {(variant === "upcoming" || variant === "active") && (
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete trip
            </Button>
          )}
          {variant === "past" && (
            <>
              <Button size="sm" variant="outline" asChild>
                <a href={`/plan?trip=${trip.id}`}>
                  <Eye className="h-3.5 w-3.5 mr-1.5" />
                  View Trip
                </a>
              </Button>
              {trip.status === "completed" && (
                <Button size="sm" variant="ghost" className="gap-1.5 text-muted-foreground" disabled={markingDone} onClick={() => setDone(false)}>
                  <Undo2 className="h-3.5 w-3.5" />
                  Not done
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={async () => {
                  // Fetch group trip participants
                  const { data } = await (supabase as any)
                    .from("group_trip_participants")
                    .select("user_id")
                    .eq("trip_id", trip.id);
                  const participantIds = (data || []).map((p: any) => p.user_id).filter((id: string) => id !== userId);
                  if (participantIds.length === 0) {
                    toast({ title: "No participants", description: "No other participants to rate on this trip." });
                    return;
                  }
                  const { data: profiles } = await (supabase as any)
                    .from("profiles")
                    .select("user_id, full_name")
                    .in("user_id", participantIds);
                  setTripParticipants(profiles || []);
                  if (profiles?.length === 1) {
                    setVibeTargetUser({ id: profiles[0].user_id, name: profiles[0].full_name || "Traveller" });
                    setShowVibeRating(true);
                  } else if (profiles?.length > 1) {
                    // For multiple, rate first one — could expand to a picker
                    setVibeTargetUser({ id: profiles[0].user_id, name: profiles[0].full_name || "Traveller" });
                    setShowVibeRating(true);
                  }
                }}
              >
                <Star className="h-3.5 w-3.5" />
                Rate Companion
              </Button>
            </>
          )}
        </div>

        {/* Expandable diary section for past trips */}
        {variant === "past" && (
          <Collapsible open={expanded} onOpenChange={setExpanded}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between text-xs mt-2">
                <span className="flex items-center gap-1.5">
                  <BookHeart className="h-3.5 w-3.5" />
                  Digital Diary ({tripDays} day{tripDays > 1 ? "s" : ""})
                </span>
                {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </Button>
            </CollapsibleTrigger>

            <CollapsibleContent className="mt-3 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <span>Your diary is private. Turn it into a story to share it.</span>
                <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" asChild>
                  <Link to={`/stories/write?fromTrip=${trip.id}`}>
                    <PenLine className="h-3 w-3" /> Write a story from this trip
                  </Link>
                </Button>
              </div>
              {loadingDiary ? (
                <SectionLoader label="Loading your diary…" className="py-6" />
              ) : (
                Array.from({ length: tripDays }, (_, i) => i + 1).map((day) => {
                  const entry = diaryEntries.find((e) => e.day_number === day);
                  const entryDate = trip.start_date
                    ? new Date(new Date(trip.start_date).getTime() + (day - 1) * 86400000).toLocaleDateString()
                    : null;

                  return (
                    <div key={day} className="rounded-lg border border-border p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-semibold">Day {day}</h4>
                          {entryDate && <p className="text-xs text-muted-foreground">{entryDate}</p>}
                        </div>
                      </div>

                      {/* Reflection text */}
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1">
                          <BookHeart className="h-3 w-3" />
                          Trip Reflection
                        </Label>
                        <Textarea
                          placeholder="How was this day? What did you see, feel, discover?"
                          defaultValue={entry?.reflection || ""}
                          className="min-h-[80px] text-sm"
                          onBlur={(e) => {
                            const val = e.target.value;
                            if (val !== (entry?.reflection || "")) {
                              saveReflection(day, val);
                            }
                          }}
                        />
                        {savingEntry === `day-${day}` && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                          </p>
                        )}
                      </div>

                      {/* Photos */}
                      <div className="space-y-2">
                        <Label className="text-xs flex items-center gap-1">
                          <Camera className="h-3 w-3" />
                          Photos
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          {entry?.photos?.map((photo) => (
                            <div key={photo.id} className="relative group">
                              <img
                                src={photo.image_url}
                                alt={photo.caption || `Day ${day}`}
                                className="w-20 h-20 object-cover rounded-lg border border-border"
                              />
                              <button
                                onClick={() => deletePhoto(photo.id)}
                                className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                          <label className="w-20 h-20 border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors">
                            {uploadingPhoto === `day-${day}` ? (
                              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                            ) : (
                              <>
                                <Upload className="h-4 w-4 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground mt-1">Add</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handlePhotoUpload(day, file);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      {/* Documents for this trip */}
                      <div className="pt-2 border-t border-border">
                        <Label className="text-xs flex items-center gap-1 mb-2">
                          <FileText className="h-3 w-3" />
                          Trip Documents
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" className="text-xs h-7" asChild>
                            <a href={`/plan?trip=${trip.id}`}>
                              <FileText className="h-3 w-3 mr-1" />
                              View Itinerary
                            </a>
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>

      <AlertDialog open={confirmingDelete} onOpenChange={(open) => !deleting && setConfirmingDelete(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{trip.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              The route, stops and day plan are removed for good. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault(); // stay open until the delete finishes
                onDelete();
              }}
            >
              {deleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Delete trip
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Vibe Rating Dialog */}
      {vibeTargetUser && (
        <VibeRatingDialog
          open={showVibeRating}
          onOpenChange={setShowVibeRating}
          tripId={trip.id}
          ratedUserId={vibeTargetUser.id}
          ratedUserName={vibeTargetUser.name}
          raterId={userId}
          onRated={onUpdate}
        />
      )}
    </Card>
  );
};

export default TripCard;
