/**
 * ProfileSettings — Full profile editor with avatar upload, bio, location, preferences.
 */
import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { User, Mail, Camera, MapPin, FileText, Loader2, Save, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { md5 } from "@/utils/md5";
import { useQueryClient } from "@tanstack/react-query";

interface ProfileSettingsProps {
  user: { id: string; email?: string };
  profile: any;
  onProfileUpdate: () => void;
}

const ProfileSettings = ({ user, profile, onProfileUpdate }: ProfileSettingsProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    full_name: profile?.full_name || "",
    bio: profile?.bio || "",
    location: profile?.location || "",
    avatar_url: profile?.avatar_url || "",
  });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "Max 5MB." });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ variant: "destructive", title: "Invalid file", description: "Please select an image." });
      return;
    }

    // Show preview immediately
    setAvatarPreview(URL.createObjectURL(file));
    setUploadingAvatar(true);

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${user.id}/avatar_${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("profile-images")
        .upload(filePath, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("profile-images")
        .getPublicUrl(filePath);

      setFormData((prev) => ({ ...prev, avatar_url: urlData.publicUrl }));
      toast({ title: "Photo uploaded!", description: "Save your profile to apply." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Upload failed", description: err.message });
      setAvatarPreview(null);
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleRemoveAvatar = () => {
    setFormData((prev) => ({ ...prev, avatar_url: "" }));
    setAvatarPreview(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: formData.full_name,
          avatar_url: formData.avatar_url,
          bio: formData.bio,
          location: formData.location,
          updated_at: new Date().toISOString(),
        } as any)
        .eq("user_id", user.id);
      if (error) throw error;
      toast({ title: "Profile saved!", description: "Your changes have been applied." });
      setAvatarPreview(null);
      onProfileUpdate();
      // Refresh any feed/list that embeds this user's name or avatar
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      queryClient.invalidateQueries({ queryKey: ["post-comments"] });
      queryClient.invalidateQueries({ queryKey: ["community-photos"] });
      queryClient.invalidateQueries({ queryKey: ["group-trips"] });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Update failed", description: error.message });
    } finally {
      setSaving(false);
    }
  };

  const getSettingsAvatar = () => {
    const label = encodeURIComponent(formData.full_name || user.email || "U");
    const uiAvatar = `https://ui-avatars.com/api/?name=${label}&background=random&color=fff&size=256&bold=true`;
    if (user.email) {
      const hash = md5(user.email.trim().toLowerCase());
      return `https://www.gravatar.com/avatar/${hash}?s=256&d=${encodeURIComponent(uiAvatar)}`;
    }
    return uiAvatar;
  };
  const displayAvatar = avatarPreview || formData.avatar_url || getSettingsAvatar();

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Avatar Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile Photo</CardTitle>
          <CardDescription>Upload a photo so other travellers can recognise you</CardDescription>
        </CardHeader>
        <CardContent>
          <input ref={avatarInputRef} type="file" accept="image/*" className="hidden"
            onChange={handleAvatarUpload} />
          <div className="flex items-center gap-6">
            <div className="relative">
              <Avatar className="h-24 w-24 border-2 border-border">
                <AvatarImage src={displayAvatar} alt={formData.full_name} />
                <AvatarFallback className="text-2xl font-bold bg-primary text-primary-foreground">
                  {formData.full_name?.charAt(0) || user.email?.charAt(0)?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {uploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/60 rounded-full">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Button type="button" variant="outline" size="sm"
                onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar}>
                <Camera className="h-4 w-4 mr-1.5" />
                {uploadingAvatar ? "Uploading…" : "Upload Photo"}
              </Button>
              {displayAvatar && (
                <Button type="button" variant="ghost" size="sm" onClick={handleRemoveAvatar}
                  className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4 mr-1.5" /> Remove
                </Button>
              )}
              <p className="text-xs text-muted-foreground">JPG, PNG or WebP. Max 5MB.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personal Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Personal Information</CardTitle>
          <CardDescription>Tell the community a bit about yourself</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                className="pl-10"
                placeholder="Your full name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input id="email" value={user.email || ""} disabled className="pl-10 bg-muted" />
            </div>
            <p className="text-xs text-muted-foreground">Email is tied to your login and cannot be changed here</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="pl-10"
                placeholder="e.g. Guwahati, Assam"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <div className="relative">
              <FileText className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Textarea
                id="bio"
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="pl-10 min-h-[100px] resize-none"
                placeholder="A short bio about yourself — favourite routes, bike, travel style…"
                maxLength={300}
              />
            </div>
            <p className="text-xs text-muted-foreground text-right">{formData.bio.length}/300</p>
          </div>
        </CardContent>
      </Card>

      <Button type="submit" className="w-full gradient-hero text-white border-0" disabled={saving}>
        {saving ? (
          <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving…</>
        ) : (
          <><Save className="h-4 w-4 mr-2" /> Save Changes</>
        )}
      </Button>
    </form>
  );
};

export default ProfileSettings;
