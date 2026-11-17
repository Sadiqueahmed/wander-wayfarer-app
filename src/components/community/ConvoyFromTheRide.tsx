/**
 * "From the ride" on a convoy page (Ride to the festival, step 4): photos and
 * words riders shared from the road, the stories written about it, and, for
 * the convoy's riders, "Share from the ride" and "Write the story". Ride
 * posts also show in the Community feed with a link back here.
 */
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Camera, ImagePlus, Loader2, PenLine, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import StoryCard from "@/components/stories/StoryCard";
import { useConvoyRidePosts, useShareFromRide, type ConvoyDetail } from "@/hooks/useConvoys";
import { useConvoyStories } from "@/hooks/useTravelStories";
import { canWriteRideStory, rideShareWindow } from "@/lib/community/convoys";

const MAX_PHOTOS = 6;
const MAX_TEXT = 1000;
const MAX_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SHOWN = 12;

interface Props {
  convoy: ConvoyDetail;
  userId: string | null;
  /** Manages the convoy or is going. */
  rider: boolean;
}

const ConvoyFromTheRide = ({ convoy: c, userId, rider }: Props) => {
  const { data, isLoading } = useConvoyRidePosts(c.id);
  const stories = useConvoyStories(c.id);
  const [sharing, setSharing] = useState(false);
  const shareWindow = rideShareWindow(c);
  const canShare = rider && !!userId && shareWindow === "open";
  const canWrite = rider && !!userId && canWriteRideStory(c);

  const photos = data?.photos ?? [];
  const words = (data?.posts ?? []).filter((p) => p.content.trim() && p.post_images.length === 0).slice(0, 3);
  const storyList = stories.data ?? [];
  const empty = !isLoading && photos.length === 0 && words.length === 0 && storyList.length === 0;

  // Nothing to show and nothing you can add: leave the page as it was.
  if (empty && !rider) return null;

  return (
    <section aria-labelledby="from-ride-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="from-ride-title" className="font-display text-2xl text-foreground">
            From the ride
          </h2>
          {photos.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {photos.length} {photos.length === 1 ? "photo" : "photos"} from riders
            </p>
          )}
        </div>
        {(canShare || canWrite) && (
          <div className="flex flex-wrap gap-2">
            {canShare && (
              <Button onClick={() => setSharing(true)} className="gap-1.5">
                <Camera className="h-4 w-4" aria-hidden="true" /> Share from the ride
              </Button>
            )}
            {canWrite && (
              <Button asChild variant="outline" className="gap-1.5">
                <Link to={`/stories/write?fromConvoy=${c.id}`}>
                  <PenLine className="h-4 w-4" aria-hidden="true" /> Write the story
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      {empty && (
        <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          {shareWindow === "early"
            ? "Once the ride starts, riders share their photos here, and you can write the story after."
            : shareWindow === "open"
              ? "Nothing yet. Share a photo from the road, or write the story of the ride."
              : "Nobody shared photos from this ride."}
        </p>
      )}

      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {photos.slice(0, SHOWN).map((p, i) => (
            <li key={`${p.postId}-${i}`} className="relative">
              <Link
                to={`/community/post/${p.postId}`}
                className="block aspect-square overflow-hidden rounded-lg bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src={p.url}
                  alt={p.authorName ? `Photo by ${p.authorName}` : "Photo from the ride"}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform hover:scale-[1.03]"
                />
              </Link>
              {i === SHOWN - 1 && photos.length > SHOWN && (
                <span className="pointer-events-none absolute inset-0 grid place-items-center rounded-lg bg-espresso/60 text-lg font-semibold text-paper">
                  +{photos.length - SHOWN}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {words.length > 0 && (
        <ul className="space-y-2">
          {words.map((p) => (
            <li key={p.id}>
              <Link
                to={`/community/post/${p.id}`}
                className="block rounded-xl border border-border bg-card p-3 text-sm hover:border-foreground/30"
              >
                <span className="line-clamp-3 whitespace-pre-line break-words text-foreground">{p.content}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{p.profile?.full_name ?? "A rider"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {storyList.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            <BookOpen className="h-4 w-4" aria-hidden="true" /> Stories from this ride
          </h3>
          <ul className="grid gap-4 sm:grid-cols-2">
            {storyList.map((s) => (
              <li key={s.id}>
                <StoryCard story={s} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {canShare && userId && (
        <ShareFromRideDialog open={sharing} onOpenChange={setSharing} convoyId={c.id} convoyTitle={c.title} userId={userId} />
      )}
    </section>
  );
};

function ShareFromRideDialog({
  open,
  onOpenChange,
  convoyId,
  convoyTitle,
  userId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  convoyId: string;
  convoyTitle: string;
  userId: string;
}) {
  const share = useShareFromRide();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    previews.forEach((u) => URL.revokeObjectURL(u));
    setText("");
    setFiles([]);
    setPreviews([]);
    setError(null);
  };

  const addFiles = (list: FileList | null) => {
    const all = Array.from(list ?? []);
    const ok = all.filter((f) => PHOTO_TYPES.includes(f.type) && f.size <= MAX_BYTES).slice(0, MAX_PHOTOS - files.length);
    setError(ok.length < all.length ? `Some photos were skipped: use JPG, PNG or WebP up to 8 MB, ${MAX_PHOTOS} at most.` : null);
    setFiles((p) => [...p, ...ok]);
    setPreviews((p) => [...p, ...ok.map((f) => URL.createObjectURL(f))]);
  };
  const removeFile = (i: number) => {
    URL.revokeObjectURL(previews[i]);
    setFiles((p) => p.filter((_, j) => j !== i));
    setPreviews((p) => p.filter((_, j) => j !== i));
  };

  const submit = () => {
    if (!text.trim() && files.length === 0) {
      setError("Add a photo or a few words.");
      return;
    }
    share.mutate(
      { convoyId, userId, content: text, files },
      {
        onSuccess: () => {
          toast.success("Shared. It's on the convoy page and in the Community feed.");
          reset();
          onOpenChange(false);
        },
        onError: (e: Error) => setError(e.message),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !share.isPending) reset();
        if (!share.isPending) onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Share from the ride</DialogTitle>
          <DialogDescription>
            Photos and a few words from {convoyTitle}. They show on the convoy page and in the Community feed.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="space-y-2">
            <p className="text-sm font-medium">Photos (up to {MAX_PHOTOS})</p>
            <ul className="grid grid-cols-3 gap-2">
              {previews.map((src, i) => (
                <li key={src} className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                  <img src={src} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-espresso/75 text-paper"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {files.length < MAX_PHOTOS && (
                <li>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-xs text-muted-foreground hover:border-foreground/30"
                  >
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    Add photos
                  </button>
                </li>
              )}
            </ul>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ride-share-text">A few words (optional)</Label>
            <Textarea
              id="ride-share-text"
              rows={3}
              maxLength={MAX_TEXT}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              placeholder="Crossed Dimapur by noon, chai at the check gate…"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={share.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={share.isPending} className="gap-1.5">
              {share.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Share
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default ConvoyFromTheRide;
