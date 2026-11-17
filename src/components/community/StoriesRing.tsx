import { useState, useEffect, useRef, useCallback } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Plus, X, Upload } from "lucide-react";
import { useStories, Story } from "@/hooks/useStories";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { supabase } from "@/integrations/supabase/client";
import ModerationMenu from "@/components/moderation/ModerationMenu";

const StoriesRing = () => {
  const { storiesQuery, createStory, markViewed } = useStories();
  const [viewing, setViewing] = useState<{ stories: Story[]; index: number } | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [me, setMe] = useState<{ id: string; name: string; avatar: string | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: p } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
      setMe({
        id: user.id,
        name: p?.full_name || user.email?.split("@")[0] || "You",
        avatar: p?.avatar_url || null,
      });
    })();
  }, []);

  const stories = storiesQuery.data || [];

  // Group stories per user (latest first per author)
  const grouped = stories.reduce<Record<string, Story[]>>((acc, s) => {
    (acc[s.user_id] ||= []).push(s);
    return acc;
  }, {});
  const authors = Object.entries(grouped);

  const openAuthor = (userId: string) => {
    const list = grouped[userId];
    if (!list?.length) return;
    setViewing({ stories: list, index: 0 });
    if (!list[0].has_viewed) markViewed.mutate(list[0].id);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await createStory.mutateAsync({ file });
    setUploadOpen(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin">
        {/* Add story */}
        {me && (
          <button
            onClick={() => setUploadOpen(true)}
            className="flex flex-col items-center gap-1 flex-shrink-0 w-16"
          >
            <div className="relative">
              <Avatar className="h-14 w-14 ring-2 ring-muted">
                <AvatarImage src={me.avatar || getDefaultAvatar({ name: me.name })} />
                <AvatarFallback>{me.name.substring(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-1 -right-1 bg-primary text-primary-foreground rounded-full p-0.5">
                <Plus className="h-3 w-3" />
              </div>
            </div>
            <span className="text-[11px] text-muted-foreground truncate w-full text-center">Your moment</span>
          </button>
        )}
        {authors.map(([userId, list]) => {
          const allViewed = list.every((s) => s.has_viewed);
          const author = list[0].profile;
          const name = author?.full_name || "Traveller";
          return (
            <button
              key={userId}
              onClick={() => openAuthor(userId)}
              className="flex flex-col items-center gap-1 flex-shrink-0 w-16"
            >
              <div
                className={`p-[2px] rounded-full ${
                  allViewed
                    ? "bg-muted"
                    : "bg-gradient-to-tr from-brand via-clay to-river"
                }`}
              >
                <Avatar className="h-14 w-14 ring-2 ring-background">
                  <AvatarImage src={author?.avatar_url || getDefaultAvatar({ name })} />
                  <AvatarFallback>{name.substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
              </div>
              <span className="text-[11px] truncate w-full text-center">{name.split(" ")[0]}</span>
            </button>
          );
        })}
        {authors.length === 0 && !me && (
          <p className="text-sm text-muted-foreground py-3">Sign in to see moments</p>
        )}
      </div>

      {/* Upload dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-md">
          <div className="space-y-4 py-2">
            <h3 className="font-semibold text-lg">Share a 24-hour moment</h3>
            <p className="text-sm text-muted-foreground">
              Post a photo or video — it disappears after 24 hours.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleFile}
            />
            <Button
              className="w-full gap-2"
              onClick={() => fileRef.current?.click()}
              disabled={createStory.isPending}
            >
              <Upload className="h-4 w-4" />
              {createStory.isPending ? "Uploading..." : "Choose photo/video"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Viewer */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-sm p-0 overflow-hidden bg-espresso border-0">
          {viewing && (
            <StoryViewer
              stories={viewing.stories}
              index={viewing.index}
              onAdvance={(idx) => {
                if (idx >= viewing.stories.length) {
                  setViewing(null);
                  return;
                }
                const s = viewing.stories[idx];
                if (!s.has_viewed) markViewed.mutate(s.id);
                setViewing({ ...viewing, index: idx });
              }}
              onClose={() => setViewing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

const StoryViewer = ({
  stories,
  index,
  onAdvance,
  onClose,
}: {
  stories: Story[];
  index: number;
  onAdvance: (i: number) => void;
  onClose: () => void;
}) => {
  const story = stories[index];
  const [progress, setProgress] = useState(0);
  // Paused while the Report / Block menu or its dialogs are open.
  const [paused, setPaused] = useState(false);
  const onMenuActive = useCallback((active: boolean) => setPaused(active), []);
  const elapsedRef = useRef(0);

  useEffect(() => {
    elapsedRef.current = 0;
    setProgress(0);
  }, [index]);

  useEffect(() => {
    if (paused) return;
    const duration = 5000;
    const start = Date.now() - elapsedRef.current;
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      elapsedRef.current = elapsed;
      setProgress(Math.min(100, (elapsed / duration) * 100));
      if (elapsed >= duration) {
        clearInterval(interval);
        onAdvance(index + 1);
      }
    }, 50);
    return () => clearInterval(interval);
  }, [index, paused]);

  return (
    <div className="relative aspect-[9/16] bg-espresso flex items-center justify-center">
      {/* Progress bars */}
      <div className="absolute top-2 left-2 right-2 z-20 flex gap-1">
        {stories.map((_, i) => (
          <div key={i} className="flex-1 h-0.5 bg-white/30 rounded overflow-hidden">
            <div
              className="h-full bg-card transition-all"
              style={{ width: i < index ? "100%" : i === index ? `${progress}%` : "0%" }}
            />
          </div>
        ))}
      </div>
      {/* Author */}
      <div className="absolute top-5 left-2 right-2 z-20 flex items-center gap-2 mt-2 px-2">
        <Avatar className="h-8 w-8">
          <AvatarImage src={story.profile?.avatar_url || getDefaultAvatar({ name: story.profile?.full_name || "" })} />
          <AvatarFallback>{(story.profile?.full_name || "?").substring(0, 1)}</AvatarFallback>
        </Avatar>
        <span className="text-white text-sm font-medium flex-1 truncate">
          {story.profile?.full_name || "Traveller"}
        </span>
        <ModerationMenu
          targetType="moment"
          targetId={story.id}
          ownerId={story.user_id}
          ownerName={story.profile?.full_name}
          onBlocked={onClose}
          onActiveChange={onMenuActive}
          className="text-white hover:bg-white/10 hover:text-white"
          label="More options for this moment"
        />
        <button onClick={onClose} className="text-white p-1" aria-label="Close">
          <X className="h-5 w-5" />
        </button>
      </div>
      {/* Media */}
      {story.media_type === "video" ? (
        <video src={story.media_url} className="w-full h-full object-contain" autoPlay muted playsInline />
      ) : (
        <img src={story.media_url} alt="" className="w-full h-full object-contain" loading="lazy" decoding="async" />
      )}
      {story.caption && (
        <div className="absolute bottom-4 left-2 right-2 z-20 text-white text-sm bg-espresso/40 backdrop-blur-sm rounded p-2">
          {story.caption}
        </div>
      )}
      {/* Tap zones */}
      <button
        className="absolute left-0 top-0 bottom-0 w-1/3 z-10"
        onClick={() => onAdvance(Math.max(0, index - 1))}
      />
      <button
        className="absolute right-0 top-0 bottom-0 w-2/3 z-10"
        onClick={() => onAdvance(index + 1)}
      />
    </div>
  );
};

export default StoriesRing;
