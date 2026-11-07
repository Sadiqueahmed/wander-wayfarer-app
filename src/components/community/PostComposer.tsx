import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Camera, MapPin, Send, X, HandCoins, BarChart3, Plus, Smile, Video, Play, Heart, Sparkles, Sun, PartyPopper, Leaf, Brain, Moon, Footprints, Mountain, Waves, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useCommunityPosts } from "@/hooks/useCommunityPosts";
import { createPollForPost } from "@/hooks/usePolls";
import { supabase } from "@/integrations/supabase/client";

export type ComposerMode = "photo" | "video" | "location" | "feeling" | "poll";

type Feeling = { icon: LucideIcon; label: string };
const FEELINGS: Feeling[] = [
  { icon: Smile, label: "happy" },
  { icon: Heart, label: "loved" },
  { icon: Sparkles, label: "excited" },
  { icon: Sun, label: "cool" },
  { icon: PartyPopper, label: "celebrating" },
  { icon: Leaf, label: "relaxed" },
  { icon: Brain, label: "thoughtful" },
  { icon: Moon, label: "tired" },
  { icon: Footprints, label: "adventurous" },
  { icon: Mountain, label: "in the mountains" },
  { icon: Waves, label: "by the water" },
  { icon: UtensilsCrossed, label: "hungry" },
];

interface PostComposerProps {
  initialText?: string;
  onClear?: () => void;
  communityId?: string;
  initialMode?: ComposerMode;
}

const PostComposer = ({ initialText = "", onClear, communityId, initialMode }: PostComposerProps) => {
  const [content, setContent] = useState(initialText);
  const [location, setLocation] = useState("");
  const [showLocation, setShowLocation] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [videoFiles, setVideoFiles] = useState<File[]>([]);
  const [videoPreviews, setVideoPreviews] = useState<string[]>([]);
  const [costSharing, setCostSharing] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQ, setPollQ] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [showFeelings, setShowFeelings] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const { createPost } = useCommunityPosts();
  const [me, setMe] = useState<{ name: string; avatar: string | null }>({ name: "You", avatar: null });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
      setMe({
        name: profile?.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "You",
        avatar: profile?.avatar_url || user.user_metadata?.avatar_url || null,
      });
    })();
  }, []);

  // Auto-activate UI per initialMode
  useEffect(() => {
    if (!initialMode) return;
    if (initialMode === "photo") {
      // Trigger file picker shortly after mount
      setTimeout(() => fileRef.current?.click(), 100);
    } else if (initialMode === "video") {
      setTimeout(() => videoRef.current?.click(), 100);
    } else if (initialMode === "location") {
      setShowLocation(true);
    } else if (initialMode === "poll") {
      setPollOpen(true);
    } else if (initialMode === "feeling") {
      setShowFeelings(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles((prev) => [...prev, ...files]);
    files.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => setPreviews((p) => [...p, ev.target?.result as string]);
      reader.readAsDataURL(f);
    });
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setVideoFiles((prev) => [...prev, ...files]);
    files.forEach((f) => {
      const url = URL.createObjectURL(f);
      setVideoPreviews((p) => [...p, url]);
    });
  };

  const removeFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeVideo = (idx: number) => {
    setVideoFiles((prev) => prev.filter((_, i) => i !== idx));
    setVideoPreviews((prev) => {
      const url = prev[idx];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSubmit = () => {
    const hasMedia = selectedFiles.length > 0 || videoFiles.length > 0;
    if (!content.trim() && !hasMedia) return;
    let finalContent = content;
    if (feeling) {
      finalContent = `Feeling ${feeling.label}${content ? "\n\n" + content : ""}`;
    }
    const tags = finalContent.match(/#\w+/g)?.map((t) => t.slice(1)) || [];
    if (costSharing && !tags.includes("cost-sharing")) tags.push("cost-sharing");
    if (feeling && !tags.includes("feeling")) tags.push("feeling");
    if (videoFiles.length && !tags.includes("video")) tags.push("video");
    const hasPoll = pollOpen && pollQ.trim() && pollOptions.filter((o) => o.trim()).length >= 2;
    if (hasPoll && !tags.includes("poll")) tags.push("poll");
    const allMedia = [...selectedFiles, ...videoFiles];
    createPost.mutate(
      { content: finalContent, location: location || undefined, tags, imageFiles: allMedia, communityId },
      {
        onSuccess: async (post: any) => {
          if (hasPoll && post?.id) {
            try {
              await createPollForPost(post.id, pollQ.trim(), pollOptions);
            } catch {
              // ignore
            }
          }
          setContent("");
          setLocation("");
          setSelectedFiles([]);
          setPreviews([]);
          videoPreviews.forEach((u) => URL.revokeObjectURL(u));
          setVideoFiles([]);
          setVideoPreviews([]);
          setShowLocation(false);
          setCostSharing(false);
          setPollOpen(false);
          setPollQ("");
          setPollOptions(["", ""]);
          setFeeling(null);
          setShowFeelings(false);
          onClear?.();
        },
      }
    );
  };

  return (
    <Card className="p-5">
      <div className="space-y-4">
        <div className="flex gap-3 items-start">
          <Avatar className="h-10 w-10">
            {me.avatar && <AvatarImage src={me.avatar} alt={me.name} />}
            <AvatarFallback className="bg-primary/10 text-primary">
              {me.name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            {feeling && (
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-accent/20 px-2.5 py-1 text-xs">
                <feeling.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>is feeling <strong>{feeling.label}</strong></span>
                <button onClick={() => setFeeling(null)} className="ml-1 text-muted-foreground hover:text-foreground">
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <Textarea
              placeholder="Share your latest travel experience, tips, or ask questions..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[80px] resize-none border-0 bg-muted"
            />
          </div>
        </div>

        {previews.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {previews.map((src, i) => (
              <div key={i} className="relative w-20 h-20">
                <img src={src} alt="" className="w-full h-full object-cover rounded-lg" loading="lazy" decoding="async" />
                <button
                  onClick={() => removeFile(i)}
                  className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {videoPreviews.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {videoPreviews.map((src, i) => (
              <div key={i} className="relative w-32 h-20 rounded-lg overflow-hidden bg-espresso">
                <video src={src} className="w-full h-full object-cover" muted />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <Play className="h-6 w-6 text-white/90 drop-shadow" />
                </div>
                <button
                  onClick={() => removeVideo(i)}
                  className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {showFeelings && (
          <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium flex items-center gap-1.5">
                <Smile className="h-4 w-4" /> How are you feeling?
              </span>
              <Button variant="ghost" size="sm" onClick={() => setShowFeelings(false)}>
                <X className="h-3 w-3" />
              </Button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {FEELINGS.map((f) => (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => { setFeeling(f); setShowFeelings(false); }}
                  className={`flex items-center gap-1.5 rounded-md border bg-background px-2 py-1.5 text-xs hover:bg-accent/20 transition ${feeling?.label === f.label ? "border-primary bg-accent/30" : ""}`}
                >
                  <f.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="truncate">{f.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {showLocation && (
          <Input
            placeholder="Add a location..."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="max-w-xs"
          />
        )}

        {costSharing && (
          <Badge className="bg-accent/20 text-accent-foreground border border-accent/30 gap-1.5">
            <HandCoins className="h-3.5 w-3.5" />
            Looking for Buddies to split costs
          </Badge>
        )}

        {pollOpen && (
          <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4" /> Poll
              </span>
              <Button variant="ghost" size="sm" onClick={() => setPollOpen(false)}>
                <X className="h-3 w-3" />
              </Button>
            </div>
            <Input
              placeholder="Ask a question..."
              value={pollQ}
              onChange={(e) => setPollQ(e.target.value)}
            />
            {pollOptions.map((opt, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  placeholder={`Option ${i + 1}`}
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((p) => p.map((o, idx) => (idx === i ? e.target.value : o)))
                  }
                />
                {pollOptions.length > 2 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPollOptions((p) => p.filter((_, idx) => idx !== i))}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            ))}
            {pollOptions.length < 5 && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1"
                onClick={() => setPollOptions((p) => [...p, ""])}
              >
                <Plus className="h-3 w-3" /> Add option
              </Button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex gap-1.5 flex-wrap">
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFileChange} />
            <input ref={videoRef} type="file" accept="video/*" multiple className="hidden" onChange={handleVideoChange} />
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <Camera className="h-4 w-4 mr-1.5" />
              Photo
            </Button>
            <Button variant="ghost" size="sm" onClick={() => videoRef.current?.click()}>
              <Video className="h-4 w-4 mr-1.5" />
              Video
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowLocation(!showLocation)}>
              <MapPin className="h-4 w-4 mr-1.5" />
              Location
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowFeelings((s) => !s)}>
              <Smile className="h-4 w-4 mr-1.5" />
              Feeling
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPollOpen((o) => !o)}>
              <BarChart3 className="h-4 w-4 mr-1.5" />
              Poll
            </Button>
            <div className="flex items-center gap-1.5 ml-1">
              <Switch id="cost-share" checked={costSharing} onCheckedChange={setCostSharing} className="scale-75" />
              <Label htmlFor="cost-share" className="text-xs text-muted-foreground cursor-pointer">
                Split Costs
              </Label>
            </div>
          </div>
          <Button
            className="bg-primary text-primary-foreground"
            onClick={handleSubmit}
            disabled={(!content.trim() && selectedFiles.length === 0 && videoFiles.length === 0) || createPost.isPending}
          >
            <Send className="h-4 w-4 mr-2" />
            {createPost.isPending ? "Sharing..." : "Share"}
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default PostComposer;
