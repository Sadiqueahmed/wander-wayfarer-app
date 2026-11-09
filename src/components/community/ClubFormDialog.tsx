/**
 * Start a club, or edit one (club admins). P6.2.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CLUB_KINDS, EMPTY_CLUB, LIMITS, clubDraftError, type ClubDraft, type ClubKind } from "@/lib/community/clubs";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when editing. */
  initial?: Partial<ClubDraft>;
  saving: boolean;
  onSubmit: (draft: ClubDraft) => void;
}

const ClubFormDialog = ({ open, onOpenChange, initial, saving, onSubmit }: Props) => {
  const editing = !!initial;
  const [draft, setDraft] = useState<ClubDraft>(EMPTY_CLUB);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft({ ...EMPTY_CLUB, ...initial });
      setError(null);
    }
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = <K extends keyof ClubDraft>(key: K, value: ClubDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = clubDraftError(draft);
    setError(problem);
    if (!problem) onSubmit(draft);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{editing ? "Edit club" : "Start a club"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Changes show on the club page straight away."
              : "A home for your riding crew, trekking group or travel circle. You'll be its admin."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="club-name">Name</Label>
            <Input
              id="club-name"
              value={draft.name}
              maxLength={LIMITS.clubName[1]}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Brahmaputra Riders"
              required
            />
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Kind</legend>
            <div className="flex flex-wrap gap-2">
              {CLUB_KINDS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  aria-pressed={draft.community_type === k.value}
                  onClick={() => set("community_type", k.value as ClubKind)}
                  className={cn(
                    "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
                    draft.community_type === k.value
                      ? "border-secondary bg-secondary text-secondary-foreground"
                      : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="club-city">Based in</Label>
            <Input
              id="club-city"
              value={draft.city}
              maxLength={LIMITS.city}
              onChange={(e) => set("city", e.target.value)}
              placeholder="e.g. Guwahati"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="club-summary">One-line summary</Label>
            <Input
              id="club-summary"
              value={draft.description}
              maxLength={LIMITS.clubDescription}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Weekend rides around Assam and Meghalaya"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="club-about">About</Label>
            <Textarea
              id="club-about"
              rows={4}
              value={draft.about}
              maxLength={LIMITS.clubAbout}
              onChange={(e) => set("about", e.target.value)}
              placeholder="Who you are, how often you meet, who should join."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="club-rules">Club rules (optional)</Label>
            <Textarea
              id="club-rules"
              rows={3}
              value={draft.rules}
              maxLength={LIMITS.clubRules}
              onChange={(e) => set("rules", e.target.value)}
              placeholder="Helmets always. No littering. Respect village rules."
            />
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-muted/40 p-3">
            <div>
              <Label htmlFor="club-private" className="text-sm font-medium">Private club</Label>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                People ask to join and an admin approves them. Posts, events and members are seen only by members.
              </p>
            </div>
            <Switch id="club-private" checked={draft.is_private} onCheckedChange={(v) => set("is_private", v)} />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Start the club"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ClubFormDialog;
