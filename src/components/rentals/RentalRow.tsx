/**
 * One rental agency on two lines (Rent a bike, S4), like a host row on the
 * Stays road: the name (opens its page), then what it rents, who drives and
 * its hours; WhatsApp (when the number is a mobile) and Call on the right.
 * WhatsApp opens Ask the agency.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Phone } from "lucide-react";
import AskRentalSheet from "./AskRentalSheet";
import { useContactHost } from "@/hooks/useEnquiries";
import { useOnline } from "@/hooks/useOnline";
import { agencyListing } from "@/lib/listings/enquiry";
import { DRIVE_MODE_LABELS, vehiclesLabel, type RentalAgency } from "@/lib/listings/rentals";
import { listingPath } from "@/lib/listings/stays";
import { cn } from "@/lib/utils";

/** "Open 24 hours" → "24 hours"; long opening hours stay short on one line. */
const hoursShort = (h: string) => h.replace(/^open\s+/i, "").trim();

export default function RentalRow({ agency }: { agency: RentalAgency }) {
  const listing = useMemo(() => agencyListing(agency), [agency]);
  const { phone, whatsapp, onCall } = useContactHost(listing);
  const online = useOnline();
  const [asking, setAsking] = useState(false);
  const line = [vehiclesLabel(agency.vehicles), DRIVE_MODE_LABELS[agency.driveMode], agency.hours ? hoursShort(agency.hours) : null].filter(Boolean).join(" · ");

  return (
    <li className="flex min-h-[4.25rem] items-center gap-3 border-t border-border px-3.5 py-2.5 first:border-t-0" data-testid="rental-row">
      <Link to={listingPath({ id: agency.id, name: agency.name })} className="min-w-0 flex-1">
        <span className="block truncate text-[0.95rem] font-semibold text-foreground">{agency.name}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">{line}</span>
      </Link>
      <span className="flex shrink-0 gap-2">
        {whatsapp && (
          <button
            type="button"
            onClick={() => setAsking(true)}
            aria-label={online ? `WhatsApp ${agency.name}` : `WhatsApp ${agency.name} (sends when you're back online)`}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full hover:opacity-90 desk:h-10 desk:w-10",
              online ? "bg-forest text-forest-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            <MessageCircle className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
          </button>
        )}
        {phone && (
          <a
            href={`tel:+${phone}`}
            onClick={onCall}
            aria-label={`Call ${agency.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-secondary-foreground hover:opacity-90 desk:h-10 desk:w-10"
          >
            <Phone className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
          </a>
        )}
      </span>
      {asking && <AskRentalSheet agency={agency} open onOpenChange={setAsking} />}
    </li>
  );
}
