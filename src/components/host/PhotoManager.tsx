/**
 * PhotoManager (P5.4): up to 8 photos per listing. The first is the cover.
 * Photos are resized in the browser and saved as soon as they're added.
 */
import { useRef } from "react";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAddPhotos, useSetPhotos } from "@/hooks/useHost";
import { MAX_PHOTOS, movePhoto, photoUrl } from "@/lib/listings/host";
import type { Stay } from "@/types/stay";

const PhotoManager = ({ listing }: { listing: Pick<Stay, "id" | "name" | "photos" | "image_url"> }) => {
  const input = useRef<HTMLInputElement>(null);
  const add = useAddPhotos(listing);
  const set = useSetPhotos(listing);
  const busy = add.isPending || set.isPending;
  const room = MAX_PHOTOS - listing.photos.length;

  const onFiles = (files: FileList | null) => {
    if (!files?.length) return;
    add.mutate([...files], {
      onSuccess: ({ added, skipped }) =>
        toast.success(`${added} photo${added === 1 ? "" : "s"} added`, {
          description: skipped ? `${skipped} left out: a listing can have ${MAX_PHOTOS} photos.` : undefined,
        }),
      onError: (err) => toast.error(err.message),
    });
    if (input.current) input.current.value = "";
  };

  const update = (next: string[], msg: string) =>
    set.mutate(next, { onSuccess: () => toast.success(msg), onError: (e) => toast.error(e.message) });

  return (
    <div className="space-y-3">
      {listing.photos.length === 0 && listing.image_url && (
        <p className="text-sm text-muted-foreground">
          This listing has an older photo that you can't edit here. Add your own and they'll replace it.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {listing.photos.map((p, i) => (
          <li key={p} className="group relative overflow-hidden rounded-xl border border-border bg-muted">
            <img
              src={photoUrl(p)}
              alt={`${listing.name}, photo ${i + 1}`}
              className="aspect-[4/3] w-full object-cover"
              loading="lazy"
              decoding="async"
            />
            {i === 0 && (
              <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                Cover
              </span>
            )}
            <div className="flex justify-between gap-1 bg-card p-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-xs"
                disabled={busy || i === 0}
                onClick={() => update(movePhoto(listing.photos, i, 0), "Cover photo changed")}
                aria-label={`Make photo ${i + 1} the cover`}
              >
                <Star className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                Cover
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-xs text-destructive hover:text-destructive"
                disabled={busy}
                onClick={() =>
                  update(
                    listing.photos.filter((x) => x !== p),
                    "Photo removed",
                  )
                }
                aria-label={`Remove photo ${i + 1}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </li>
        ))}
        {room > 0 && (
          <li>
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={busy}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
            >
              {add.isPending ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-6 w-6" aria-hidden="true" />
              )}
              {add.isPending ? "Uploading…" : "Add photos"}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => onFiles(e.target.files)}
      />
      <p className="text-xs text-muted-foreground">
        {listing.photos.length}/{MAX_PHOTOS} photos. Use your own photos: rooms, the view, the food, where bikes park. We shrink them for
        slow networks.
      </p>
    </div>
  );
};

export default PhotoManager;
