/**
 * EnquiryDialog (P5.3): dates, guests and a note before WhatsApp opens, so
 * the host gets a message they can answer in one go. Every field is optional.
 */
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { datesError, nightsBetween, type EnquiryDetails, type EnquiryDriveMode } from "@/lib/listings/enquiry";
import type { Stay } from "@/types/stay";
import { cn } from "@/lib/utils";

interface Props {
  listing: Pick<Stay, "name" | "listing_type" | "drive_mode">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  signedIn: boolean;
  /** Opens WhatsApp; returns the logged reference, or null for guests. */
  onSend: (details: EnquiryDetails) => string | null;
}

const today = () => new Date().toISOString().slice(0, 10);

const EnquiryDialog = ({ listing, open, onOpenChange, signedIn, onSend }: Props) => {
  const id = useId();
  const rental = listing.listing_type === "vehicle_rental";
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [guests, setGuests] = useState("");
  const [destination, setDestination] = useState("");
  const [driveMode, setDriveMode] = useState<EnquiryDriveMode | "">(
    listing.drive_mode === "with_driver" ? "with-driver" : listing.drive_mode === "self_drive" ? "self-drive" : "",
  );
  const [note, setNote] = useState("");

  const error = datesError(start, end);
  const nights = rental ? null : nightsBetween(start, end);

  const send = () => {
    if (error) return;
    const n = Number.parseInt(guests, 10);
    const reference = onSend({
      start: start || undefined,
      end: end || undefined,
      guests: Number.isFinite(n) && n > 0 ? Math.min(n, 50) : undefined,
      destination: rental ? destination : undefined,
      driveMode: rental && driveMode ? driveMode : undefined,
      note,
    });
    onOpenChange(false);
    toast.success(reference ? `Enquiry ${reference} saved` : "WhatsApp is open", {
      description: `Tap send in WhatsApp to reach ${listing.name}.${reference ? " The reference stays on this page." : ""}`,
    });
  };

  const f = (name: string) => `${id}-${name}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Message {listing.name}</DialogTitle>
          <DialogDescription>
            We'll write the WhatsApp message for you. Everything here is optional, and you chat with the {rental ? "agency" : "host"}{" "}
            directly.
          </DialogDescription>
        </DialogHeader>

        <form
          id={f("form")}
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={f("start")}>{rental ? "Pickup" : "Check-in"}</Label>
              <Input id={f("start")} type="date" min={today()} value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={f("end")}>{rental ? "Return" : "Check-out"}</Label>
              <Input id={f("end")} type="date" min={start || today()} value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          {(error || nights) && (
            <p className={cn("-mt-2 text-xs", error ? "text-destructive" : "text-muted-foreground")} role={error ? "alert" : undefined}>
              {error ?? `${nights} night${nights === 1 ? "" : "s"}`}
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor={f("guests")}>{rental ? "How many people" : "Guests"}</Label>
            <Input
              id={f("guests")}
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              placeholder="e.g. 2"
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              className="w-28"
            />
          </div>

          {rental && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={f("dest")}>Where you're going</Label>
                <Input
                  id={f("dest")}
                  maxLength={120}
                  placeholder="e.g. Tawang via Dirang"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </div>
              {listing.drive_mode === "both" && (
                <fieldset className="space-y-1.5">
                  <legend className="text-sm font-medium">Driving</legend>
                  <div className="flex gap-2">
                    {(["self-drive", "with-driver"] as const).map((m) => (
                      <Button
                        key={m}
                        type="button"
                        size="sm"
                        variant={driveMode === m ? "default" : "outline"}
                        aria-pressed={driveMode === m}
                        onClick={() => setDriveMode(driveMode === m ? "" : m)}
                      >
                        {m === "self-drive" ? "Self-drive" : "With driver"}
                      </Button>
                    ))}
                  </div>
                </fieldset>
              )}
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor={f("note")}>Anything else</Label>
            <Textarea
              id={f("note")}
              rows={3}
              maxLength={1000}
              placeholder={rental ? "e.g. We need a Royal Enfield and two helmets." : "e.g. We're two riders arriving by bike around 6 pm."}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </form>

        <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
          <Button type="submit" form={f("form")} disabled={!!error} className="w-full bg-forest text-forest-foreground hover:bg-forest/90">
            <MessageCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            Open WhatsApp
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            {signedIn ? (
              "We keep a copy so you can find it again. Ridgeloom takes no commission."
            ) : (
              <>
                <Link to="/auth" className="font-medium text-primary underline-offset-4 hover:underline">
                  Sign in
                </Link>{" "}
                to keep a record of your enquiries. Ridgeloom takes no commission.
              </>
            )}
          </p>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EnquiryDialog;
