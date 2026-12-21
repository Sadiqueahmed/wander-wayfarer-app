/**
 * Ask the host (Stays S3): a sheet with the WhatsApp message written from the
 * rider's trip (date, nights, people, bikes or car) and the three questions that
 * matter. The rider can change any field or the words. Once booked, the night
 * goes into the trip's days. Rentals keep EnquiryDialog (pickup, return, mode).
 */
import { useEffect, useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bike, Car, Check, MessageCircle, Minus, Phone, Plus } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useContactHost } from "@/hooks/useEnquiries";
import { useAskHost } from "@/hooks/useAskHost";
import { useOnline } from "@/hooks/useOnline";
import { addDays, askHostMessage, placeOf, withAskDefaults, withVehicle, type AskDetails, type Vehicle } from "@/lib/listings/askHost";
import { shortName, riderChecked } from "@/data/roads";
import type { Stay } from "@/types/stay";
import { cn } from "@/lib/utils";

interface Props {
  stay: Stay;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

/** What riders checked, for the line under the name. Bike parking only matters on bikes. */
function checkedLine(s: Stay, vehicle: Vehicle | undefined): string | null {
  if (!riderChecked(s)) return null;
  const facts = [vehicle !== "car" && s.has_bike_parking && "bike parking", s.has_hot_water && "hot water", s.network_reliability === "good" && "signal"].filter(Boolean);
  return facts.length ? `✓ rider-checked · ${facts.join(", ")}` : "✓ rider-checked";
}

function Stepper({ label, value, min, onChange }: { label: string; value?: number; min: number; onChange: (v: number | undefined) => void }) {
  const n = value ?? 0;
  return (
    <div className="rounded-xl border border-border bg-card px-2.5 pb-1.5 pt-2">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <div className="mt-0.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChange(n - 1 <= min ? (min === 0 ? undefined : min) : n - 1)}
          disabled={n <= min}
          aria-label={`Fewer ${label.toLowerCase()}`}
          className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted disabled:opacity-30"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <b className="text-base tabular-nums text-foreground" aria-live="polite">
          {value ?? "–"}
        </b>
        <button
          type="button"
          onClick={() => onChange(Math.min(n + 1, 30))}
          aria-label={`More ${label.toLowerCase()}`}
          className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const AskHostSheet = ({ stay, open, onOpenChange }: Props) => {
  const id = useId();
  const navigate = useNavigate();
  const online = useOnline();
  const { phone, whatsapp, openWhatsApp, onCall } = useContactHost(stay);
  const { trip, initial: fromTrip, daysFor, addNight } = useAskHost(stay);
  // No trip to start from: one night, one rider on one bike, the commonest ask; every field changes.
  const initial = useMemo(() => withAskDefaults(fromTrip), [fromTrip]);
  const [d, setD] = useState<AskDetails>(initial);
  // The rider's own words win; until they edit, the message follows the fields.
  const [edited, setEdited] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [adding, setAdding] = useState(false);

  // Each opening starts from the trip again.
  useEffect(() => {
    if (!open) return;
    setD(initial);
    setEdited(null);
    setSent(false);
  }, [open, initial]);

  const name = shortName(stay.name);
  const message = edited ?? askHostMessage(stay, d);
  const days = daysFor(d);
  const past = !!d.date && d.date < todayIso();

  const send = () => {
    const words = edited;
    openWhatsApp(
      { start: d.date, end: d.date && d.nights ? addDays(d.date, d.nights) : undefined, guests: d.riders },
      (ref) => (words ?? askHostMessage(stay, d, ref)),
    );
    setSent(true);
    if (!online) toast("WhatsApp is open", { description: "Your message sends when you're back online." });
  };

  const add = async () => {
    setAdding(true);
    try {
      const n = await addNight(d);
      toast.success(`Added to ${n.length === 1 ? `day ${n[0]}` : `days ${n.join(", ")}`} of your trip`, {
        description: trip?.title || undefined,
        action: trip ? { label: "Open trip", onClick: () => navigate(`/trips/${trip.id}`) } : undefined,
      });
      onOpenChange(false);
    } catch {
      toast.error("Couldn't add it to your trip", { description: online ? "Try again in a moment." : "You're offline. Try again with signal." });
    } finally {
      setAdding(false);
    }
  };

  const checked = checkedLine(stay, d.vehicle);
  const car = d.vehicle === "car";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        // No field takes focus on open: the phone's keyboard would cover the message.
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-background px-5 pb-[max(env(safe-area-inset-bottom,0px),1.25rem)] pt-3 backdrop-blur-none lg:mx-auto lg:max-w-xl"
        data-testid="ask-host"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
        <SheetTitle className="font-display text-[1.375rem] leading-tight">Ask {name}</SheetTitle>
        <SheetDescription className="mt-1 text-sm text-muted-foreground">
          {[placeOf(stay), checked].filter(Boolean).join(" · ")}
        </SheetDescription>

        {/* Cars too: not everyone rides. Switching rewrites the message and the steppers. */}
        <div role="radiogroup" aria-label="How you're travelling" className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(
            [
              ["bike", "On bikes", Bike],
              ["car", "By car", Car],
            ] as const
          ).map(([v, label, Icon]) => {
            const on = (d.vehicle ?? "bike") === v;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setD((p) => withVehicle(p, v))}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-lg text-[0.9rem] font-semibold transition-colors desk:h-10",
                  on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2">
          <label className="relative col-span-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2" htmlFor={`${id}-date`}>
            <span className="text-xs text-muted-foreground">Date</span>
            {/* The browser's empty date reads "dd/mm/yyyy"; say what to do instead. */}
            {!d.date && (
              <span aria-hidden="true" className="pointer-events-none absolute right-11 text-base font-semibold text-primary">
                Pick the night
              </span>
            )}
            <input
              id={`${id}-date`}
              type="date"
              min={todayIso()}
              value={d.date ?? ""}
              onChange={(e) => setD((p) => ({ ...p, date: e.target.value || undefined, nights: e.target.value ? (p.nights ?? 1) : p.nights }))}
              className={cn(
                "h-9 min-w-0 bg-transparent text-right text-base font-semibold text-foreground [color-scheme:light_dark]",
                !d.date && "text-transparent [&::-webkit-datetime-edit]:text-transparent",
              )}
            />
          </label>
          <Stepper label="Nights" value={d.nights} min={0} onChange={(v) => setD((p) => ({ ...p, nights: v }))} />
          <Stepper label={car ? "People" : "Riders"} value={d.riders} min={0} onChange={(v) => setD((p) => ({ ...p, riders: v }))} />
          <Stepper label={car ? "Cars" : "Bikes"} value={d.vehicles} min={0} onChange={(v) => setD((p) => ({ ...p, vehicles: v }))} />
        </div>
        {past && (
          <p className="mt-2 text-xs text-destructive" role="alert">
            That date has passed.
          </p>
        )}

        <label htmlFor={`${id}-msg`} className="sr-only">
          Message to the host
        </label>
        <textarea
          id={`${id}-msg`}
          value={message}
          onChange={(e) => setEdited(e.target.value)}
          rows={6}
          maxLength={1000}
          className="mt-3 w-full resize-none rounded-2xl border border-forest/30 bg-forest/10 p-3.5 text-[0.95rem] leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-forest/40"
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

        {days?.length ? (
          <p className="mt-3 text-center text-sm text-muted-foreground">
            {sent ? "Booked?" : "Already booked?"}{" "}
            <button type="button" onClick={add} disabled={adding} className="inline-flex h-11 items-center gap-1 font-bold text-primary disabled:opacity-60">
              {adding ? "Adding…" : "Add this night to my trip"}
            </button>
          </p>
        ) : sent ? (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
            <Check className="h-4 w-4 text-safe" aria-hidden="true" />
            Tap send in WhatsApp. You pay the host directly.
          </p>
        ) : null}
      </SheetContent>
    </Sheet>
  );
};

export default AskHostSheet;
