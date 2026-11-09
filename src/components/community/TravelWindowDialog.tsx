/** Add or edit a travel window for Explorer Match (P6.4). */
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NE_STATES } from "@/lib/places";
import {
  EMPTY_WINDOW,
  MAX_WINDOW_STATES,
  NOTE_MAX,
  TRAVEL_MODES,
  formatRange,
  isoDay,
  windowDraftError,
  type NeState,
  type WindowDraft,
} from "@/lib/community/match";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: WindowDraft;
  /** My own upcoming dated trips, to copy dates from. */
  trips?: Array<{ id: string; title: string; start_date: string; end_date: string }>;
  saving: boolean;
  serverError?: string | null;
  onSubmit: (draft: WindowDraft) => void;
}

const chip = (on: boolean) =>
  cn(
    "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:opacity-40",
    on ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-card hover:border-foreground/30",
  );

const TravelWindowDialog = ({ open, onOpenChange, initial, trips = [], saving, serverError, onSubmit }: Props) => {
  const editing = !!initial;
  const [draft, setDraft] = useState<WindowDraft>(EMPTY_WINDOW);
  const [error, setError] = useState<string | null>(null);
  const today = isoDay(new Date());

  useEffect(() => {
    if (open) {
      setDraft(initial ?? EMPTY_WINDOW);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (serverError) setError(serverError);
  }, [serverError]);

  // Any edit clears the last error; the next submit checks again.
  const update = (fn: (d: WindowDraft) => WindowDraft) => {
    setDraft(fn);
    setError(null);
  };
  const set = <K extends keyof WindowDraft>(key: K, value: WindowDraft[K]) => update((d) => ({ ...d, [key]: value }));
  const toggleState = (s: NeState) =>
    set("states", draft.states.includes(s) ? draft.states.filter((x) => x !== s) : [...draft.states, s]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = windowDraftError(draft, today);
    setError(problem);
    if (!problem) onSubmit(draft);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{editing ? "Edit travel window" : "Where are you heading?"}</DialogTitle>
          <DialogDescription>
            Only people with a window that overlaps yours, in the same states, can see it. Remove it any time to stop
            being matched.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-5" noValidate>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              States <span className="font-normal text-muted-foreground">(up to {MAX_WINDOW_STATES})</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {NE_STATES.map((s) => {
                const on = draft.states.includes(s.value);
                return (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={on}
                    disabled={!on && draft.states.length >= MAX_WINDOW_STATES}
                    onClick={() => toggleState(s.value)}
                    className={chip(on)}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="window-start">From</Label>
                <Input
                  id="window-start"
                  type="date"
                  min={today}
                  value={draft.start}
                  onChange={(e) => update((d) => ({ ...d, start: e.target.value, end: d.end && d.end < e.target.value ? e.target.value : d.end }))}
                  required
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="window-end">To</Label>
                <Input
                  id="window-end"
                  type="date"
                  min={draft.start || today}
                  value={draft.end}
                  onChange={(e) => set("end", e.target.value)}
                  required
                />
              </div>
            </div>
            {trips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Use dates from a trip:</span>
                {trips.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => update((d) => ({ ...d, start: t.start_date < today ? today : t.start_date, end: t.end_date }))}
                    className="rounded-full border border-border px-2.5 py-1 text-foreground hover:border-foreground/30"
                  >
                    {t.title || "Trip"} · {formatRange(t.start_date, t.end_date)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">How you're travelling</legend>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_MODES.map((m) => (
                <button key={m.value} type="button" aria-pressed={draft.mode === m.value} onClick={() => set("mode", m.value)} className={chip(draft.mode === m.value)}>
                  {m.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="window-note">A line about the plan (optional)</Label>
            <Textarea
              id="window-note"
              rows={2}
              value={draft.note}
              maxLength={NOTE_MAX}
              onChange={(e) => set("note", e.target.value)}
              placeholder="e.g. Riding Shillong → Dawki → Cherrapunji, happy to split fuel"
            />
            <p className="text-xs text-muted-foreground">Don't add a phone number. People can send you a friend request.</p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {editing ? "Save" : "Find matches"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default TravelWindowDialog;
