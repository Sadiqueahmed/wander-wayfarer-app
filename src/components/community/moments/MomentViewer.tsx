/**
 * The full-screen moment player (moved out of StoriesRing so any ringed face
 * can open it). Tap left/right to step, 5 s per moment, paused while the
 * Report / Block menu is open.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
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

export default MomentViewer;
