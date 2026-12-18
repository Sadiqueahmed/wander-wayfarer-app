/**
 * The app's Community pieces (P11.8 B6a, mockup 15-community):
 * - `AppRidingSoon`: small convoy cards in a sideways row (date chip, name,
 *   who's going). Shown only when a convoy is planned; no empty card.
 * - `AppPostButton`: the "+ Post" button, opening a sheet with every way to
 *   share (post, photo, road update, poll, trip invite, moment, a tip, a convoy).
 */
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Camera, Flag, Image as ImageIcon, Lightbulb, PenLine, Plus, Route, Signpost } from "lucide-react";
import { toast } from "sonner";
import Sheet from "@/components/design/Sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PostComposer, { type ComposerMode } from "@/components/community/PostComposer";
import RoadUpdateComposer from "@/components/community/RoadUpdateComposer";
import TripInviteComposer from "@/components/community/TripInviteComposer";
import HearthScoutModal from "@/components/hearth/HearthScoutModal";
import { GoingFaces } from "@/components/community/GoingFaces";
import { useAuth } from "@/hooks/useAuth";
import { useUpcomingConvoys } from "@/hooks/useConvoys";
import { useStories } from "@/hooks/useStories";
import { countRsvps } from "@/lib/community/clubs";
import { cn } from "@/lib/utils";

const SHORT_DAY = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** "Sat 20 Dec" from a convoy's date (a plain date or a timestamp). */
function convoyDay(value: string): string {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = plain ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3])) : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const parts = SHORT_DAY.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")}`;
}

export const AppRidingSoon = () => {
  const { user } = useAuth();
  const { data: convoys = [] } = useUpcomingConvoys();
  if (convoys.length === 0) return null;

  return (
    <section aria-labelledby="riding-soon" className="space-y-3" data-testid="app-riding-soon">
      <div className="flex items-baseline justify-between">
        <h2 id="riding-soon" className="font-display text-xl text-foreground">
          Riding soon
        </h2>
        <Link to="/community?tab=rides" className="text-sm font-semibold text-foreground">
          All rides
        </Link>
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {convoys.slice(0, 6).map((c, i) => (
          <li key={c.id} className="w-[72%] max-w-[17rem] shrink-0 snap-start">
            <Link to={`/convoys/${c.id}`} className="block h-full rounded-2xl border border-border bg-card p-4 active:bg-muted">
              <span
                className={cn(
                  "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  i === 0 ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                {convoyDay(c.event_date)}
              </span>
              <span className="mt-2 block truncate text-base font-semibold text-foreground">{c.title}</span>
              <GoingFaces rsvps={c.rsvps} userId={user?.id} going={countRsvps(c.rsvps ?? []).going} className="mt-2" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

type Open = null | "post" | "road" | "trip" | "tip";

export const AppPostButton = () => {
  const [sheet, setSheet] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [mode, setMode] = useState<ComposerMode | undefined>();
  const { createStory } = useStories();
  const momentFile = useRef<HTMLInputElement>(null);

  const pick = (next: Exclude<Open, null>, m?: ComposerMode) => {
    setSheet(false);
    setMode(m);
    setOpen(next);
  };

  const addMoment = async (file: File | undefined) => {
    if (!file) return;
    setSheet(false);
    try {
      await createStory.mutateAsync({ file });
      toast.success("Moment shared for 24 hours");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't share the moment");
    } finally {
      if (momentFile.current) momentFile.current.value = "";
    }
  };

  const row = "flex min-h-14 w-full items-center gap-4 rounded-xl px-3 text-left text-base text-foreground active:bg-muted";
  const icon = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted";

  return (
    <>
      <button
        type="button"
        onClick={() => setSheet(true)}
        className="fixed fab-offset-2 right-4 z-40 inline-flex h-14 items-center gap-2 rounded-2xl bg-primary px-5 text-base font-semibold text-primary-foreground shadow-lg active:scale-[0.97]"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        Post
      </button>

      <Sheet open={sheet} onOpenChange={setSheet} title="Share with riders" description="A post, a road update, a moment or a ride.">
        <ul className="space-y-1 pb-2">
          <li>
            <button type="button" className={row} onClick={() => pick("post")}>
              <span className={icon}><PenLine className="h-5 w-5" aria-hidden="true" /></span> Post
            </button>
          </li>
          <li>
            <button type="button" className={row} onClick={() => pick("post", "photo")}>
              <span className={icon}><ImageIcon className="h-5 w-5 text-safe" aria-hidden="true" /></span> Photo
            </button>
          </li>
          <li>
            <button type="button" className={row} onClick={() => pick("road")}>
              <span className={icon}><Signpost className="h-5 w-5 text-accent" aria-hidden="true" /></span> Road update
            </button>
          </li>
          <li>
            <button type="button" className={row} onClick={() => pick("post", "poll")}>
              <span className={icon}><BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" /></span> Poll
            </button>
          </li>
          <li>
            <button type="button" className={row} onClick={() => pick("trip")}>
              <span className={icon}><Route className="h-5 w-5 text-primary" aria-hidden="true" /></span> Trip invite
            </button>
          </li>
          <li>
            <button type="button" className={row} onClick={() => momentFile.current?.click()}>
              <span className={icon}><Camera className="h-5 w-5" aria-hidden="true" /></span> Moment <span className="text-sm text-muted-foreground">24 hours</span>
            </button>
            <input
              ref={momentFile}
              type="file"
              accept="image/*,video/*"
              className="sr-only"
              aria-label="Choose a photo for your moment"
              onChange={(e) => void addMoment(e.target.files?.[0])}
            />
          </li>
          <li>
            <button type="button" className={row} onClick={() => pick("tip")}>
              <span className={icon}><Lightbulb className="h-5 w-5" aria-hidden="true" /></span> Share a tip about a place
            </button>
          </li>
          <li>
            <Link to="/festivals" className={row} onClick={() => setSheet(false)}>
              <span className={icon}><Flag className="h-5 w-5 text-primary" aria-hidden="true" /></span> Start a convoy
            </Link>
          </li>
        </ul>
      </Sheet>

      <Dialog open={open === "post"} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create post</DialogTitle>
          </DialogHeader>
          {open === "post" && <PostComposer initialMode={mode} onClear={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={open === "road"} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Road update</DialogTitle>
          </DialogHeader>
          {open === "road" && <RoadUpdateComposer onDone={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={open === "trip"} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Trip invite</DialogTitle>
          </DialogHeader>
          {open === "trip" && <TripInviteComposer onClose={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>

      <HearthScoutModal isOpen={open === "tip"} onClose={() => setOpen(null)} />
    </>
  );
};
