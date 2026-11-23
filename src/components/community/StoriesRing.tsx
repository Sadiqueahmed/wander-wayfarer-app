/**
 * Community → the Moments row (24-hour photo moments). Your own face comes
 * first: ringed when you have a live moment (tap to watch it), with a "+" to
 * add one. Then everyone else with a live moment, unwatched first. Rings and
 * the player come from MomentsProvider, so the same ring shows on post cards
 * and profiles. When no one else has a live moment, an "Add moment" tile
 * fills the row so it doesn't look broken (R1.6).
 */
import { useState, useEffect, useRef } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Plus, Upload } from "lucide-react";
import { useStories, type Story } from "@/hooks/useStories";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { supabase } from "@/integrations/supabase/client";
import MomentRing from "@/components/community/moments/MomentRing";
import { useMoments } from "@/components/community/moments/MomentsProvider";

const StoriesRing = () => {
  const { storiesQuery, createStory } = useStories();
  const { ringFor } = useMoments();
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

  // One bubble per author (not me: I'm the first bubble), unwatched first.
  const authors = Object.entries(
    stories.reduce<Record<string, Story[]>>((acc, s) => {
      if (s.user_id !== me?.id) (acc[s.user_id] ||= []).push(s);
      return acc;
    }, {}),
  ).sort(([a], [b]) => Number(ringFor(a) === "seen") - Number(ringFor(b) === "seen"));

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await createStory.mutateAsync({ file });
    setUploadOpen(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-2 pt-1 -mx-1 px-1 scrollbar-thin">
        {/* Me: watch my moment (when live) and add one */}
        {me && (
          <div className="flex flex-col items-center gap-1 flex-shrink-0 w-16">
            <div className="relative">
              <MomentRing
                userId={me.id}
                name="You"
                label="View your moment"
                otherwise={(face) => (
                  <button type="button" onClick={() => setUploadOpen(true)} aria-label="Add a moment" className="rounded-full">
                    {face}
                  </button>
                )}
              >
                <Avatar className="h-14 w-14">
                  <AvatarImage src={me.avatar || getDefaultAvatar({ name: me.name })} />
                  <AvatarFallback>{me.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
              </MomentRing>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                aria-label="Add a moment"
                tabIndex={ringFor(me.id) ? 0 : -1}
                aria-hidden={!ringFor(me.id)}
                className="absolute -bottom-1 -right-1 rounded-full border-2 border-background bg-primary p-0.5 text-primary-foreground"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
            <span className="text-[11px] text-muted-foreground truncate w-full text-center">You</span>
          </div>
        )}
        {authors.map(([userId, list]) => {
          const author = list[0].profile;
          const name = author?.full_name || "Traveller";
          return (
            <div key={userId} className="flex flex-col items-center gap-1 flex-shrink-0 w-16">
              <MomentRing userId={userId} name={name}>
                <Avatar className="h-14 w-14">
                  <AvatarImage src={author?.avatar_url || getDefaultAvatar({ name })} />
                  <AvatarFallback>{name.substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
              </MomentRing>
              <span className="text-[11px] truncate w-full text-center">{name.split(" ")[0]}</span>
            </div>
          );
        })}
        {authors.length === 0 && me && (
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex min-w-16 flex-shrink-0 flex-col items-center gap-1">
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-primary/50 text-primary transition-colors hover:bg-primary/10"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
                <span className="sr-only">Add moment</span>
              </button>
              <span className="whitespace-nowrap text-center text-[11px] font-medium text-primary" aria-hidden="true">
                Add moment
              </span>
            </div>
            <p className="max-w-[14rem] pt-2 text-xs leading-snug text-muted-foreground">
              No moments yet. Share a photo from the road. It's gone in 24 hours.
            </p>
          </div>
        )}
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
    </>
  );
};

export default StoriesRing;
