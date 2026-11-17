/**
 * ProfileHeader — Cover banner + avatar with image upload, travel stats bar.
 */
import { useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Camera, MapPin, Calendar, Route, BookHeart, ImagePlus, Loader2, Pencil, BadgeCheck, Sprout } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { useQueryClient } from "@tanstack/react-query";
import VibeScoreBadge from "@/components/profile/VibeScoreBadge";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { Trip } from "@/hooks/useTrips";
import MomentRing from "@/components/community/moments/MomentRing";

interface ProfileHeaderProps {
  user: SupabaseUser;
  profile: any;
  trips: Trip[];
  diaryCount: number;
  onProfileUpdate?: () => void;
}

function computeStats(trips: Trip[]) {
  const completed = trips.filter((t) => t.status === "completed").length;
  const totalDistance = trips.reduce((sum, t) => sum + (t.total_distance || 0), 0);
  const states = new Set(
    trips.map((t) => [t.start_location, t.end_location]).flat().filter(Boolean)
  );
  return { completed, totalDistance: Math.round(totalDistance), statesVisited: Math.min(states.size, 8) };
}

const ProfileHeader = ({ user, profile, trips, diaryCount, onProfileUpdate }: ProfileHeaderProps) => {
  const stats = computeStats(trips);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const memberSince = new Date(user.created_at || "").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const uploadImage = async (file: File, type: "avatar" | "banner") => {
    const isAvatar = type === "avatar";
    const setter = isAvatar ? setUploadingAvatar : setUploadingBanner;
    setter(true);

    try {
      // Verify user session is active
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ variant: "destructive", title: "Session expired", description: "Please sign in again." });
        return;
      }

      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${user.id}/${type}_${Date.now()}.${ext}`;

      // Upload without upsert to avoid UPDATE policy issues — unique filename each time
      const { error: uploadError } = await supabase.storage
        .from("profile-images")
        .upload(filePath, file, { cacheControl: "3600", upsert: false });
      if (uploadError) {
        console.error("Storage upload error:", uploadError);
        throw uploadError;
      }

      const { data: urlData } = supabase.storage
        .from("profile-images")
        .getPublicUrl(filePath);

      const publicUrl = urlData.publicUrl;

      const updateField = isAvatar ? "avatar_url" : "banner_url";
      // Upsert in case the profile row is missing (e.g. legacy users created before signup trigger existed)
      const { error: dbError } = await supabase
        .from("profiles")
        .upsert(
          {
            user_id: user.id,
            [updateField]: publicUrl,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );
      if (dbError) {
        console.error("Profile update error:", dbError);
        throw dbError;
      }

      toast({ title: `${isAvatar ? "Avatar" : "Banner"} updated!` });
      onProfileUpdate?.();
      // Refresh feeds that embed this user's avatar/name
      queryClient.invalidateQueries({ queryKey: ["my-profile"] });
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      queryClient.invalidateQueries({ queryKey: ["post-comments"] });
      queryClient.invalidateQueries({ queryKey: ["community-photos"] });
      queryClient.invalidateQueries({ queryKey: ["group-trips"] });
    } catch (err: any) {
      console.error("Upload failed:", err);
      toast({ variant: "destructive", title: "Upload failed", description: err.message || "Something went wrong" });
    } finally {
      setter(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: "avatar" | "banner") => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "Max 5MB allowed." });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ variant: "destructive", title: "Invalid file", description: "Please select an image." });
      return;
    }
    uploadImage(file, type);
    e.target.value = "";
  };

  return (
    <div className="relative mb-8">
      {/* Hidden file inputs */}
      <input ref={avatarInputRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => handleFileSelect(e, "avatar")} />
      <input ref={bannerInputRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => handleFileSelect(e, "banner")} />

      {/* Cover banner */}
      <div className="h-44 sm:h-56 rounded-2xl overflow-hidden relative group">
        {profile?.banner_url ? (
          <img src={profile.banner_url} alt="Profile banner"
            className="w-full h-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/80 via-secondary/70 to-accent/60">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;charset=utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20100%20100%22%3E%3Cpath%20d%3D%22M20%2080%20Q30%2040%2050%2060%20Q70%2080%2080%2030%22%20fill%3D%22none%22%20stroke%3D%22rgba(255%2C255%2C255%2C0.08)%22%20stroke-width%3D%222%22%2F%3E%3C%2Fsvg%3E')] bg-repeat opacity-60" />
          </div>
        )}
        {/* Banner overlay on hover */}
        <div className="absolute inset-0 bg-espresso/0 group-hover:bg-espresso/30 transition-colors flex items-center justify-center">
          <Button
            size="sm"
            variant="secondary"
            className="absolute right-3 top-3 backdrop-blur-sm transition-opacity sm:static sm:opacity-0 sm:group-hover:opacity-100"
            onClick={() => bannerInputRef.current?.click()}
            disabled={uploadingBanner}
          >
            {uploadingBanner ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <ImagePlus className="h-4 w-4 mr-1.5" />}
            {uploadingBanner ? "Uploading…" : "Change Banner"}
          </Button>
        </div>
        <div className="absolute bottom-3 right-4 flex gap-2">
          {profile?.is_verified && (
            <Badge variant="secondary" className="bg-background/20 backdrop-blur-sm text-primary-foreground border-0 text-xs">
              <BadgeCheck className="h-3 w-3 mr-1" aria-hidden="true" />Verified traveller
            </Badge>
          )}
        </div>
      </div>

      {/* Avatar + info */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-14 sm:-mt-16 px-4 sm:px-6">
        <div className="relative flex-shrink-0 group/avatar">
          <div className="rounded-full bg-background shadow-xl">
            <MomentRing userId={user.id} name="You" label="View your moment" size="lg">
              <Avatar className="h-28 w-28 sm:h-32 sm:w-32 border-4 border-background">
                <AvatarImage src={profile?.avatar_url || getDefaultAvatar({ name: profile?.full_name })} alt={profile?.full_name || user.email} />
                <AvatarFallback className="text-3xl font-bold bg-primary text-primary-foreground">
                  {profile?.full_name?.charAt(0) || user.email?.charAt(0)?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </MomentRing>
          </div>
          <Button
            size="icon"
            variant="secondary"
            className="absolute bottom-1 right-1 h-10 w-10 rounded-full shadow-md desk:h-8 desk:w-8"
            aria-label="Change profile photo"
            onClick={() => avatarInputRef.current?.click()}
            disabled={uploadingAvatar}
          >
            {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          </Button>
        </div>

        <div className="flex-1 min-w-0 pb-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            {profile?.full_name || "Traveller"}
          </h1>
          {profile?.bio && (
            <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{profile.bio}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Joined {memberSince}
            </span>
            {profile?.location ? (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {profile.location}
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {user.email}
              </span>
            )}
            {profile?.eco_points > 0 && (
              <Badge variant="outline" className="text-xs"><Sprout className="h-3 w-3 mr-1" aria-hidden="true" />{profile.eco_points} eco points</Badge>
            )}
            <VibeScoreBadge userId={user.id} compact />
          </div>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-3 mt-6 px-2">
        {[
          { label: "Trips", value: trips.length, icon: Route },
          { label: "Completed", value: stats.completed, icon: MapPin },
          { label: "Distance", value: stats.totalDistance > 0 ? `${stats.totalDistance} km` : "—", icon: Route },
          { label: "Diary Entries", value: diaryCount, icon: BookHeart },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col items-center p-3 rounded-xl bg-card border border-border text-center"
          >
            <stat.icon className="h-4 w-4 text-primary mb-1" />
            <span className="text-lg sm:text-xl font-bold text-foreground">{stat.value}</span>
            <span className="text-xs text-muted-foreground">{stat.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProfileHeader;
