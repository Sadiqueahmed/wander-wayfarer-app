/**
 * Post a road update (Community redesign slice c): which road, is it open,
 * what's on it, a line for riders behind you, and an optional photo.
 */
import { useRef, useState } from "react";
import { Camera, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCommunityPosts } from "@/hooks/useCommunityPosts";
import {
  EMPTY_ROAD,
  ROAD_FLAGS,
  ROAD_LIMITS,
  ROAD_STATUSES,
  roadDraftError,
  type RoadDraft,
  type RoadFlag,
} from "@/lib/community/roadUpdates";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 4;

const RoadUpdateComposer = ({ onDone }: { onDone: () => void }) => {
  const [draft, setDraft] = useState<RoadDraft>(EMPTY_ROAD);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { createPost } = useCommunityPosts();
  const error = roadDraftError(draft);

  const set = <K extends keyof RoadDraft>(k: K, v: RoadDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const toggleFlag = (f: RoadFlag) =>
    set("flags", draft.flags.includes(f) ? draft.flags.filter((x) => x !== f) : [...draft.flags, f]);

  const addFiles = (list: FileList | null) => {
    const picked = Array.from(list ?? []).filter((f) => f.type.startsWith("image/")).slice(0, MAX_PHOTOS - files.length);
    setFiles((p) => [...p, ...picked]);
    setPreviews((p) => [...p, ...picked.map((f) => URL.createObjectURL(f))]);
  };
  const removeFile = (i: number) => {
    URL.revokeObjectURL(previews[i]);
    setFiles((p) => p.filter((_, j) => j !== i));
    setPreviews((p) => p.filter((_, j) => j !== i));
  };

  const submit = () => {
    setTried(true);
    if (error) return;
    createPost.mutate(
      {
        content: draft.note.trim(),
        imageFiles: files,
        road: { place: draft.place.trim(), status: draft.status, flags: draft.flags },
      },
      { onSuccess: onDone },
    );
  };

  const chip = (on: boolean) =>
    cn(
      "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors desk:min-h-9",
      on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-foreground hover:bg-muted",
    );

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="road-place">Which road or pass?</Label>
        <Input
          id="road-place"
          value={draft.place}
          maxLength={ROAD_LIMITS.placeMax}
          placeholder="Sela Pass, Dawki–Shillong road…"
          onChange={(e) => set("place", e.target.value)}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Is it open?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Is it open?">
          {ROAD_STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={draft.status === s.value}
              className={chip(draft.status === s.value)}
              onClick={() => set("status", s.value)}
            >
              {draft.status === s.value && <Check className="h-4 w-4" aria-hidden="true" />}
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          On the road <span className="font-normal text-muted-foreground">(optional, up to {ROAD_LIMITS.flagsMax})</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {ROAD_FLAGS.map((f) => {
            const on = draft.flags.includes(f.value);
            return (
              <button key={f.value} type="button" aria-pressed={on} className={chip(on)} onClick={() => toggleFlag(f.value)}>
                {f.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="road-note">What should riders behind you know?</Label>
        <Textarea
          id="road-note"
          rows={3}
          value={draft.note}
          maxLength={ROAD_LIMITS.noteMax}
          placeholder="Clear this morning till the lake. Ride slow on the shaded bends."
          onChange={(e) => set("note", e.target.value)}
        />
      </div>

      <div className="space-y-2">
        {previews.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {previews.map((src, i) => (
              <li key={src} className="relative">
                <img src={src} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  aria-label="Remove photo"
                  className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {files.length < MAX_PHOTOS && (
          <Button type="button" variant="outline" size="sm" className="min-h-10 gap-1.5 desk:min-h-9" onClick={() => fileRef.current?.click()}>
            <Camera className="h-4 w-4" aria-hidden="true" /> Add a photo
          </Button>
        )}
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>

      {tried && error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={createPost.isPending}>
          {createPost.isPending ? "Posting…" : "Post road update"}
        </Button>
      </div>
    </form>
  );
};

export default RoadUpdateComposer;
