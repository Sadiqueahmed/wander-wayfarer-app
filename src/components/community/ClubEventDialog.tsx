/**
 * Create or edit a club event: a ride, meetup, trek, clean-up or a convoy to a
 * festival (P6.2; convoys from Ride to the festival, step 1). With
 * `fixedFestival` it starts or edits an open convoy to that festival: the kind
 * and festival are set and not shown. With `fixedCafe` it does the same for a
 * cafe ride (R1.45f).
 */
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { isRealFestivalId } from "@/hooks/useConvoys";
import { activeEvents, formatEventDates } from "@/lib/events/lifecycle";
import { EMPTY_EVENT, EVENT_TYPES, LIMITS, PACES, ROUTE_KEEP, eventDraftError, toLocalInput, type EventDraft, type EventType } from "@/lib/community/clubs";
import { cn } from "@/lib/utils";
import ConvoyPlanFields from "@/components/community/ConvoyPlanFields";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Partial<EventDraft>;
  saving: boolean;
  onSubmit: (draft: EventDraft) => void;
  /** Open convoy mode: the festival it rides to. */
  fixedFestival?: { id: string; name: string };
  /** Open convoy mode: the cafe a cafe ride goes to (R1.45f). */
  fixedCafe?: { id: string; name: string };
}

const isConvoy = (d: EventDraft) => d.event_type === "convoy";

const ClubEventDialog = ({ open, onOpenChange, initial, saving, onSubmit, fixedFestival, fixedCafe }: Props) => {
  const editing = !!initial;
  // Where an open convoy goes, when the page already decided it.
  const goal = fixedCafe ?? fixedFestival;
  const festivals = useNortheastEvents();
  // Convoys can only ride to festivals that are still on and come from the database.
  const festivalOptions = useMemo(() => activeEvents(festivals).filter((f) => isRealFestivalId(f.id)), [festivals]);
  const [draft, setDraft] = useState<EventDraft>(EMPTY_EVENT);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft({
        ...EMPTY_EVENT,
        ...initial,
        ...(fixedFestival ? { event_type: "convoy" as const, festival_id: fixedFestival.id } : {}),
        ...(fixedCafe ? { event_type: "convoy" as const, destination_id: fixedCafe.id, festival_id: "" } : {}),
      });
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
          <DialogTitle className="font-display text-2xl">
            {goal
              ? editing
                ? fixedCafe
                  ? "Edit cafe ride"
                  : "Edit convoy"
                : fixedCafe
                  ? `Start a cafe ride to ${fixedCafe.name}`
                  : `Start a convoy to ${goal.name}`
              : editing
                ? "Edit event"
                : "New club event"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Riders who are going are told when the time, meeting point, night stop, route or name changes."
              : goal
                ? "Any rider can see it and say they're going or interested. You're marked as going."
                : "Members can say they're going or interested. You're marked as going."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="event-title">Title</Label>
            <Input
              id="event-title"
              value={draft.title}
              maxLength={LIMITS.eventTitle[1]}
              onChange={(e) => set("title", e.target.value)}
              placeholder={
                fixedCafe
                  ? `e.g. Sunday breakfast ride to ${fixedCafe.name}`
                  : goal
                    ? `e.g. Guwahati to ${goal.name}`
                    : "e.g. Sunday ride to Umiam Lake"
              }
              required
            />
          </div>

          {!goal && (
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
          )}

          {!goal && draft.event_type === "convoy" && (
            <div className="space-y-1.5">
              <Label htmlFor="event-festival">Riding to</Label>
              {festivalOptions.length > 0 ? (
                <Select value={draft.festival_id} onValueChange={(v) => set("festival_id", v)}>
                  <SelectTrigger id="event-festival">
                    <SelectValue placeholder="Pick a festival" />
                  </SelectTrigger>
                  <SelectContent>
                    {festivalOptions.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name} · {formatEventDates(f)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">No festivals are coming up right now.</p>
              )}
              <p className="text-xs text-muted-foreground">It shows on the festival's page. If the club is private, only members see it.</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="event-starts">{isConvoy(draft) ? "Departure" : "Starts"}</Label>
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
              <Label htmlFor="event-ends">{isConvoy(draft) ? "Back by (optional)" : "Ends (optional)"}</Label>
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

          {isConvoy(draft) && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Pace (optional)</legend>
              <div className="flex flex-wrap gap-2">
                {PACES.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    aria-pressed={draft.pace === p.value}
                    title={p.hint}
                    onClick={() => set("pace", draft.pace === p.value ? "" : p.value)}
                    className={cn(
                      "h-11 rounded-full border px-3.5 text-sm font-medium transition-colors sm:h-9",
                      draft.pace === p.value
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : "border-border bg-card hover:border-foreground/30",
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {PACES.find((p) => p.value === draft.pace)?.hint ?? "So riders know what kind of ride it is."}
              </p>
            </fieldset>
          )}

          {isConvoy(draft) && (
            <ConvoyPlanFields draft={draft} set={set} hasRoute={initial?.route_trip === ROUTE_KEEP} />
          )}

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
              {saving ? "Saving…" : editing ? (goal ? (fixedCafe ? "Save ride" : "Save convoy") : "Save event") : fixedCafe ? "Start ride" : goal ? "Start convoy" : "Create event"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ClubEventDialog;
