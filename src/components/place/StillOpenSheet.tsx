/**
 * "Still open?" (R1.45, mockup screen 7): a rider who was just there says
 * whether the cafe is open, with optional notes on what changed. The rider's
 * name is never shown on the cafe; only admins can read answers.
 */
import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "@/components/design";
import { chipClass } from "@/components/stays/stayDisplay";
import { Button } from "@/components/ui/button";
import { useReportCafe } from "@/hooks/useCafe";
import { CAFE_ANSWERS, CAFE_CHANGES, type CafeAnswer, type CafeChange } from "@/lib/cafes";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  destinationId: string;
  cafeName: string;
}

const THANKS: Record<CafeAnswer, string> = {
  open: "Thanks! Riders will see it was confirmed today.",
  closed_for_now: "Thanks. It's off Home until someone confirms it again.",
  closed_for_good: "Thanks. We'll check it and take it off.",
};

const StillOpenSheet = ({ open, onOpenChange, destinationId, cafeName }: Props) => {
  const [answer, setAnswer] = useState<CafeAnswer | null>(null);
  const [changes, setChanges] = useState<CafeChange[]>([]);
  const report = useReportCafe();

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setAnswer(null);
      setChanges([]);
    }
  };

  const toggleChange = (c: CafeChange) =>
    setChanges((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const send = () => {
    if (!answer) return;
    report.mutate(
      { destinationId, answer, changes: answer === "closed_for_good" ? [] : changes },
      {
        onSuccess: ({ queued }) => {
          toast.success(queued ? "Saved. It'll send when you're back online." : THANKS[answer]);
          close(false);
        },
        onError: (err) => toast.error((err as { message?: string }).message ?? "Couldn't send that. Please try again."),
      },
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title="Still open?"
      description={`Were you at ${cafeName} recently?`}
      footer={
        <Button className="h-11 w-full" onClick={send} disabled={!answer || report.isPending}>
          {report.isPending ? "Sending…" : "Send"}
        </Button>
      }
    >
      <div role="radiogroup" aria-label="Is it open?" className="space-y-2">
        {CAFE_ANSWERS.map((a) => {
          const picked = answer === a.value;
          return (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setAnswer(a.value)}
              className={cn(
                "flex min-h-14 w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                picked ? "border-secondary bg-secondary/10" : "border-border bg-card hover:border-foreground/30",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                  picked ? "border-secondary bg-secondary text-secondary-foreground" : "border-border",
                )}
                aria-hidden="true"
              >
                {picked && <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">{a.label}</span>
                <span className="block text-xs text-muted-foreground">{a.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {answer && answer !== "closed_for_good" && (
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-medium text-foreground">
            Anything changed? <span className="font-normal text-muted-foreground">(optional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {CAFE_CHANGES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={changes.includes(c.value)}
                onClick={() => toggleChange(c.value)}
                className={chipClass(changes.includes(c.value))}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <p className="mt-5 text-xs text-muted-foreground">Your name isn't shown on the cafe.</p>
    </Sheet>
  );
};

export default StillOpenSheet;
