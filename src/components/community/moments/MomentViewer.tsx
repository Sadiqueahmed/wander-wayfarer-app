/**
 * The full-screen moment player (moved out of StoriesRing so any ringed face
 * can open it). Tap left/right to step. A photo shows for 5 s, a video plays
 * to its end (up to 30 s). Built to feel instant on hill-road signal:
 *  - the clock starts only once the photo or video is ready, so a slow load
 *    never skips a moment you didn't see;
 *  - the progress bar is a CSS animation (no re-render 20 times a second);
 *  - the next moment's photo loads while you watch this one.
 * Paused while the Report / Block menu is open.
 */
import { useCallback, useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { momentDurationMs } from "@/lib/community/moments";
import type { Story } from "@/hooks/useStories";

export const MomentViewer = ({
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
  // Paused while the Report / Block menu or its dialogs are open.
  const [paused, setPaused] = useState(false);
  const onMenuActive = useCallback((active: boolean) => setPaused(active), []);
  // Keyed by moment id, so a new moment starts "not ready" with no reset step
  // (a cached photo can finish loading before an effect would run).
  const [readyId, setReadyId] = useState<string | null>(null);
  const [videoLength, setVideoLength] = useState<{ id: string; seconds: number } | null>(null);
  const ready = readyId === story.id;
  const markReady = () => setReadyId(story.id);
  const duration = momentDurationMs(story.media_type, videoLength?.id === story.id ? videoLength.seconds : null);

  // Load the next photo now, so the tap to it is instant.
  useEffect(() => {
    const next = stories[index + 1];
    if (next && next.media_type !== "video") {
      const img = new Image();
      img.decoding = "async";
      img.src = next.media_url;
    }
  }, [stories, index]);

  const running = ready && !paused;

  return (
    <div className="relative aspect-[9/16] bg-espresso flex items-center justify-center">
      {/* Progress bars */}
      <div className="absolute top-2 left-2 right-2 z-20 flex gap-1">
        {stories.map((s, i) => (
          <div key={s.id} className="flex-1 h-0.5 bg-white/30 rounded overflow-hidden">
            {i < index && <div className="h-full bg-card" />}
            {i === index && (
              <div
                key={`${s.id}-${duration}`}
                data-testid="moment-progress"
                className="h-full origin-left bg-card"
                style={{
                  transform: "scaleX(0)",
                  animation: `moment-progress ${duration}ms linear forwards`,
                  animationPlayState: running ? "running" : "paused",
                }}
                onAnimationEnd={() => onAdvance(index + 1)}
              />
            )}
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
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <Loader2 className="h-6 w-6 animate-spin text-white/70" />
        </div>
      )}
      {story.media_type === "video" ? (
        <video
          key={story.id}
          src={story.media_url}
          className="w-full h-full object-contain"
          autoPlay
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => setVideoLength({ id: story.id, seconds: e.currentTarget.duration })}
          onCanPlay={markReady}
          onError={markReady}
        />
      ) : (
        <img
          key={story.id}
          src={story.media_url}
          alt=""
          className="w-full h-full object-contain"
          decoding="async"
          onLoad={markReady}
          onError={markReady}
        />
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

export default MomentViewer;
