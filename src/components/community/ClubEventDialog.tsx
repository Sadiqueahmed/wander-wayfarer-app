/**
 * Create or edit a club event: a ride, meetup, trek or clean-up. P6.2.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EMPTY_EVENT, EVENT_TYPES, LIMITS, eventDraftError, toLocalInput, type EventDraft, type EventType } from "@/lib/community/clubs";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Partial<EventDraft>;
  saving: boolean;
  onSubmit: (draft: EventDraft) => void;
}

const ClubEventDialog = ({ open, onOpenChange, initial, saving, onSubmit }: Props) => {
  const editing = !!initial;
  const [draft, setDraft] = useState<EventDraft>(EMPTY_EVENT);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft({ ...EMPTY_EVENT, ...initial });
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const minStart = toLocalInput(new Date(Date.now() + 5 * 60_000).toISOString());

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = eventDraftError(draft);
    setError(problem);
    if (!problem) onSubmit(draft);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{editing ? "Edit event" : "New club event"}</DialogTitle>
          <DialogDescription>Members can say they're going or interested. You're marked as going.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              value={draft.title}
              maxLength={LIMITS.eventTitle[1]}
              onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. Sunday ride to Umiam Lake"
              required
            />
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Kind</legend>
            <div className="flex flex-wrap gap-2">
              {EVENT_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={draft.event_type === t.value}
                  onClick={() => set("event_type", t.value as EventType)}
                  className={cn(
                    "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
                    draft.event_type === t.value
                      ? "border-secondary bg-secondary text-secondary-foreground"
                      : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="event-starts">Starts</Label>
              <Input
                id="event-starts"
                type="datetime-local"
                min={minStart}
                value={draft.starts}
                onChange={(e) => set("starts", e.target.value)}
                required
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="event-ends">Ends (optional)</Label>
              <Input
                id="event-ends"
                type="datetime-local"
                min={draft.starts || minStart}
                value={draft.ends}
                onChange={(e) => set("ends", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-location">Meeting point</Label>
            <Input
              id="event-location"
              value={draft.location}
              maxLength={LIMITS.location}
              onChange={(e) => set("location", e.target.value)}
              placeholder="e.g. Police Bazar, Shillong"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-details">Details</Label>
            <Textarea
              id="event-details"
              rows={4}
              value={draft.description}
              maxLength={LIMITS.eventDescription}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Route, pace, what to bring, fuel stops."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-spots">Spots (optional)</Label>
            <Input
              id="event-spots"
              type="number"
              inputMode="numeric"
              min={1}
              max={LIMITS.maxAttendees}
              value={draft.max_attendees}
              onChange={(e) => set("max_attendees", e.target.value)}
              placeholder="No limit"
              className="sm:w-40"
            />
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
              {saving ? "Saving…" : editing ? "Save event" : "Create event"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ClubEventDialog;
