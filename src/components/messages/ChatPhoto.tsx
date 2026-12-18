import { useState } from "react";
import { ImageOff } from "lucide-react";
import ImageLightbox from "@/components/ui/image-lightbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useChatPhotoUrl } from "@/hooks/useChatPhotos";

interface Props {
  /** The stored photo (private bucket); a signed link is fetched for it. */
  path?: string | null;
  /** While sending: the photo from the phone. */
  localUrl?: string;
  /** Who sent it, for the alt text. */
  from: string;
  /** The photo has drawn (the chat uses it to stay at the latest message). */
  onLoad?: () => void;
}

/** A photo in a chat bubble; tap it to open it full screen (pinch to zoom). */
const ChatPhoto = ({ path, localUrl, from, onLoad }: Props) => {
  const link = useChatPhotoUrl(localUrl ? null : path);
  const src = localUrl ?? link.data ?? null;
  const [open, setOpen] = useState(false);
  const alt = `Photo from ${from}`;

  if (!src) {
    return link.isError ? (
      <div className="flex h-40 w-56 max-w-full flex-col items-center justify-center gap-1 rounded-xl bg-muted text-xs text-muted-foreground">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
        Photo unavailable
      </div>
    ) : (
      <Skeleton className="h-40 w-56 max-w-full rounded-xl" aria-label="Loading photo" />
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Open ${alt.toLowerCase()}`}
      >
        <img src={src} alt={alt} loading="lazy" onLoad={onLoad} className="max-h-72 w-auto max-w-full object-cover sm:max-h-80" />
      </button>
      <ImageLightbox images={[{ src, alt }]} open={open} onOpenChange={setOpen} />
    </>
  );
};

export default ChatPhoto;
