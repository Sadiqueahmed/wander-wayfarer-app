/**
 * Ask the agency (Rent a bike, S4): pickup date, days, people, how many bikes
 * or cars and self-drive or a driver, then the WhatsApp message written from
 * them (askRentalMessage). Starts from the rider's next trip. The rider can
 * change any field or the words. Same look as AskHostSheet.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import Stepper from "@/components/stays/Stepper";
import { useAuth } from "@/hooks/useAuth";
import { useContactHost } from "@/hooks/useEnquiries";
import { useOnline } from "@/hooks/useOnline";
import { useTrips } from "@/hooks/useTrips";
import { addDays, nextTrip } from "@/lib/listings/askHost";
import { askRentalMessage, rentalStart, type RentalAsk } from "@/lib/listings/askRental";
import { agencyListing } from "@/lib/listings/enquiry";
import { DRIVE_MODE_LABELS, vehiclesLabel, type RentalAgency } from "@/lib/listings/rentals";
import { cn } from "@/lib/utils";

interface Props {
  agency: RentalAgency;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Two choices side by side, e.g. Bike | Car. */
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-border bg-card p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "h-10 flex-1 rounded-lg text-sm font-semibold transition-colors",
            value === v ? "bg-secondary text-secondary-foreground" : "text-muted-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const AskRentalSheet = ({ agency, open, onOpenChange }: Props) => {
  const id = useId();
  const online = useOnline();
  const { user } = useAuth();
  const { trips } = useTrips();
  const listing = useMemo(() => agencyListing(agency), [agency]);
  const { phone, whatsapp, openWhatsApp, onCall } = useContactHost(listing);
  const trip = useMemo(() => (user ? nextTrip(trips, todayIso()) : null), [user, trips]);
  const initial = useMemo(() => rentalStart(agency, trip), [agency, trip]);
  const [a, setA] = useState<RentalAsk>(initial);
  const [edited, setEdited] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setA(initial);
    setEdited(null);
    setSent(false);
  }, [open, initial]);

  const message = edited ?? askRentalMessage(a);
  const past = !!a.date && a.date < todayIso();
  const both = agency.vehicles.length > 1;
  const noun = a.vehicle === "bike" ? "Bikes" : "Cars";

  const send = () => {
    const words = edited;
    openWhatsApp(
      {
        start: a.date,
        end: a.date && a.days ? addDays(a.date, a.days - 1) : undefined,
        guests: a.people,
        driveMode: a.drive === "with_driver" ? "with-driver" : "self-drive",
      },
      (ref) => words ?? askRentalMessage(a, ref),
    );
    setSent(true);
    if (!online) toast("WhatsApp is open", { description: "Your message sends when you're back online." });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        // No field takes focus on open: the phone's keyboard would cover the message.
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-background px-5 pb-[max(env(safe-area-inset-bottom,0px),1.25rem)] pt-3 backdrop-blur-none lg:mx-auto lg:max-w-xl"
        data-testid="ask-rental"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
        <SheetTitle className="font-display text-[1.375rem] leading-tight">Ask {agency.name}</SheetTitle>
        <SheetDescription className="mt-1 text-sm text-muted-foreground">
          {[agency.town, vehiclesLabel(agency.vehicles), DRIVE_MODE_LABELS[agency.driveMode]].join(" · ")}
        </SheetDescription>

        <div className="mt-4 space-y-2">
          {(both || agency.driveMode === "both") && (
            <div className={cn("grid gap-2", both && agency.driveMode === "both" ? "grid-cols-2" : "grid-cols-1")}>
              {both && (
                <Choice
                  label="Vehicle"
                  value={a.vehicle}
                  options={[
                    ["bike", "Bike"],
                    ["car", "Car"],
                  ]}
                  onChange={(vehicle) => setA((p) => ({ ...p, vehicle, count: p.people ? (vehicle === "bike" ? p.people : 1) : p.count }))}
                />
              )}
              {agency.driveMode === "both" && (
                <Choice
                  label="Who drives"
                  value={a.drive}
                  options={[
                    ["self_drive", "Self-drive"],
                    ["with_driver", "Driver"],
                  ]}
                  onChange={(drive) => setA((p) => ({ ...p, drive }))}
                />
              )}
            </div>
          )}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2" htmlFor={`${id}-date`}>
            <span className="text-xs text-muted-foreground">Pickup</span>
            <input
              id={`${id}-date`}
              type="date"
              min={todayIso()}
              value={a.date ?? ""}
              onChange={(e) => setA((p) => ({ ...p, date: e.target.value || undefined }))}
              className="h-9 min-w-0 bg-transparent text-right text-base font-semibold text-foreground [color-scheme:light_dark]"
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <Stepper label="Days" value={a.days} min={0} onChange={(v) => setA((p) => ({ ...p, days: v }))} />
            <Stepper label="People" value={a.people} min={0} onChange={(v) => setA((p) => ({ ...p, people: v }))} />
            <Stepper label={noun} value={a.count} min={0} onChange={(v) => setA((p) => ({ ...p, count: v }))} />
          </div>
        </div>
        {past && (
          <p className="mt-2 text-xs text-destructive" role="alert">
            That date has passed.
          </p>
        )}

        <label htmlFor={`${id}-msg`} className="sr-only">
          Message to the agency
        </label>
        <textarea
          id={`${id}-msg`}
          value={message}
          onChange={(e) => setEdited(e.target.value)}
          rows={6}
          maxLength={1000}
          className="mt-3 max-h-[40dvh] min-h-32 w-full resize-none rounded-2xl [field-sizing:content] border border-forest/30 bg-forest/10 p-3.5 text-[0.95rem] leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-forest/40"
        />
        {edited != null && (
          <button type="button" onClick={() => setEdited(null)} className="-mt-1 inline-flex h-9 items-center text-xs font-semibold text-muted-foreground">
            Write it from the fields again
          </button>
        )}

        <div className={cn("mt-3 grid gap-2", phone && whatsapp ? "grid-cols-[1.5fr_1fr]" : "grid-cols-1")}>
          {whatsapp && (
            <button
              type="button"
              onClick={send}
              disabled={past}
              className={cn(
                "flex h-12 items-center justify-center gap-2 rounded-2xl text-base font-bold disabled:opacity-50",
                online ? "bg-forest text-forest-foreground" : "bg-muted text-foreground",
              )}
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              {online ? "Send on WhatsApp" : "Send when online"}
            </button>
          )}
          {phone && (
            <a
              href={`tel:+${phone}`}
              onClick={onCall}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-border text-base font-bold text-foreground active:bg-muted"
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
              Call
            </a>
          )}
        </div>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          {sent ? "Tap send in WhatsApp. You pay the agency directly." : "You deal with the agency directly. Ridgeloom takes no commission."}
        </p>
      </SheetContent>
    </Sheet>
  );
};

export default AskRentalSheet;
