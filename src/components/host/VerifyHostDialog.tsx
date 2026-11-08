/**
 * VerifyHostDialog (P5.5): a host asks for the Verified host badge. We set up
 * a short video call on the listing's number and look at a photo ID (and a
 * registration, if they have one). We note what we checked; we never keep a
 * copy of the documents.
 */
import { useId, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRequestVerification } from "@/hooks/useHost";

interface Props {
  listing: { id: string; name: string } | null;
  onOpenChange: (open: boolean) => void;
}

const STEPS = [
  "We WhatsApp the number on your listing to set up a short video call.",
  "On the call, show a government photo ID (Aadhaar, voter ID, driving licence or passport). If your place is registered with the state, show that too.",
  "We note what we checked. We don't take photos or keep copies of your documents.",
];

const VerifyHostDialog = ({ listing, onOpenChange }: Props) => {
  const id = useId();
  const ask = useRequestVerification();
  const [note, setNote] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    ask.mutate(
      { listingId: listing.id, note },
      {
        onSuccess: () => {
          toast.success("Request sent", { description: "We'll message you to set up the call, usually within a few days." });
          setNote("");
          onOpenChange(false);
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <Dialog open={!!listing} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Get the Verified host badge</DialogTitle>
          <DialogDescription>
            Travellers see it on {listing?.name ?? "your listing"}: it tells them the TripWeave team has checked who they'll be staying with.
            Free, like everything for hosts.
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-2 text-sm text-foreground">
          {STEPS.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary"
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <form id={`${id}-form`} onSubmit={submit} className="space-y-1.5">
          <Label htmlFor={`${id}-note`}>Best time to reach you (optional)</Label>
          <Textarea
            id={`${id}-note`}
            rows={2}
            maxLength={300}
            placeholder="e.g. Weekdays after 6 pm. Network is better in the morning."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </form>
        <DialogFooter>
          <Button type="submit" form={`${id}-form`} disabled={ask.isPending} className="w-full">
            {ask.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            Ask for the badge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default VerifyHostDialog;
