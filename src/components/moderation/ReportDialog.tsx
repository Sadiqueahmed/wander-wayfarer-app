/**
 * Report something (P6.5): pick a reason, add details if needed, and
 * optionally block the person too. Admins see it in /admin → Reports.
 */
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useBlockUser, useReport } from "@/hooks/useModeration";
import {
  DETAILS_MAX,
  REASON_LABELS,
  REPORT_REASONS,
  TARGET_LABELS,
  reportDraftError,
  reportErrorMessage,
  type ReportReason,
  type ReportTarget,
} from "@/lib/moderation";
import { cn } from "@/lib/utils";

export interface ReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReportTarget;
  targetId: string;
  /** The person behind it, to offer "Also block". Leave out when it's you or nobody. */
  ownerId?: string | null;
  ownerName?: string | null;
  /** Called after the report (and any block) went through. */
  onDone?: (result: { blocked: boolean }) => void;
}

const ReportDialog = ({ open, onOpenChange, targetType, targetId, ownerId, ownerName, onDone }: ReportDialogProps) => {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const report = useReport();
  const block = useBlockUser();
  const busy = report.isPending || block.isPending;
  const what = TARGET_LABELS[targetType];
  const name = ownerName?.trim() || "them";

  useEffect(() => {
    if (open) {
      setReason(null);
      setDetails("");
      setAlsoBlock(false);
      setError(null);
    }
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = reportDraftError({ reason, details });
    setError(problem);
    if (problem || !reason) return;
    try {
      await report.mutateAsync({ targetType, targetId, reason, details });
    } catch (err) {
      setError(reportErrorMessage(err));
      return;
    }
    let blocked = false;
    if (alsoBlock && ownerId) {
      try {
        await block.mutateAsync({ userId: ownerId, block: true });
        blocked = true;
      } catch {
        toast.error(`Report sent, but blocking ${name} didn't work. Try again from their profile.`);
      }
    }
    toast.success(blocked ? `Thanks. Report sent and ${name} is blocked.` : "Thanks. Report sent, we'll take a look.");
    onOpenChange(false);
    onDone?.({ blocked });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Report this {what}</DialogTitle>
          <DialogDescription>
            Only our team sees reports. {targetType === "user" ? "They" : "The person who posted it"} won't know it was you.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">What's wrong?</legend>
            <div role="radiogroup" className="grid gap-1.5">
              {REPORT_REASONS.map((r) => {
                const on = reason === r;
                return (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setReason(r);
                      setError(null);
                    }}
                    className={cn(
                      "flex w-full flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                      on ? "border-secondary bg-secondary/10" : "border-border bg-card hover:border-foreground/30",
                    )}
                  >
                    <span className="text-sm font-medium">{REASON_LABELS[r].label}</span>
                    <span className="text-xs text-muted-foreground">{REASON_LABELS[r].hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="report-details">{reason === "other" ? "Tell us what's wrong" : "Anything else? (optional)"}</Label>
            <Textarea
              id="report-details"
              rows={3}
              value={details}
              maxLength={DETAILS_MAX}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="What happened, and where"
            />
          </div>

          {ownerId && (
            <label className="flex items-start gap-2.5 text-sm">
              <Checkbox checked={alsoBlock} onCheckedChange={(v) => setAlsoBlock(v === true)} className="mt-0.5" />
              <span>
                Also block {name}
                <span className="block text-xs text-muted-foreground">
                  You won't see each other's posts, comments or stories, and they can't message or follow you.
                </span>
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Send report
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReportDialog;
