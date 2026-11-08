/**
 * ClaimDialog (P5.4): "This is my place." The host leaves a number and how
 * they're connected; an admin calls the listing's number to confirm.
 */
import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useClaimListing } from "@/hooks/useHost";
import { CLAIM_RELATIONS, PHONE_RE, type ClaimRelation } from "@/lib/listings/host";

interface Props {
  listing: { id: string; name: string } | null;
  onOpenChange: (open: boolean) => void;
}

const ClaimDialog = ({ listing, onOpenChange }: Props) => {
  const id = useId();
  const claim = useClaimListing();
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState<ClaimRelation>("owner");
  const [note, setNote] = useState("");
  const phoneOk = PHONE_RE.test(phone.trim());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing || !phoneOk) return;
    claim.mutate(
      { listingId: listing.id, phone, relation, note },
      {
        onSuccess: () => {
          toast.success("Claim sent", { description: "We'll call to confirm, usually within two days." });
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
          <DialogTitle className="font-display text-2xl">Claim {listing?.name}</DialogTitle>
          <DialogDescription>
            We'll call the number already on this listing to confirm it's you, then you can add photos, prices and dates yourself. It's free
            and always will be.
          </DialogDescription>
        </DialogHeader>
        <form id={`${id}-form`} onSubmit={submit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">How are you connected to it?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(CLAIM_RELATIONS) as ClaimRelation[]).map((r) => (
                <Button
                  key={r}
                  type="button"
                  variant={relation === r ? "default" : "outline"}
                  size="sm"
                  aria-pressed={relation === r}
                  onClick={() => setRelation(r)}
                  className="justify-start"
                >
                  {CLAIM_RELATIONS[r]}
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-phone`}>Your phone number</Label>
            <Input
              id={`${id}-phone`}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g. 98620 12345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={phone.length > 0 && !phoneOk}
              required
            />
            {phone.length > 0 && !phoneOk && <p className="text-xs text-destructive">Digits, spaces and a leading + only.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-note`}>Anything that helps us confirm (optional)</Label>
            <Textarea
              id={`${id}-note`}
              rows={3}
              maxLength={500}
              placeholder="e.g. The number on the listing is my father's. Best time to call is after 5 pm."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </form>
        <DialogFooter>
          <Button type="submit" form={`${id}-form`} disabled={!phoneOk || claim.isPending} className="w-full">
            {claim.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            Send claim
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ClaimDialog;
