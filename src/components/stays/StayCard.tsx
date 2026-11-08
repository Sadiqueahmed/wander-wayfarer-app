/**
 * StayCard (P5.2): one stay in the /stays list, on the design-system
 * ListingCard. The card opens the listing page; Call and WhatsApp go straight
 * to the host, and only once the listing is verified.
 */
import { MessageCircle, Phone } from "lucide-react";
import { ListingCard } from "@/components/design";
import { stayLabel, type Stay } from "@/types/stay";
import { contactClass, stayFeatures, stayIcon } from "./stayDisplay";
import { canContact, dialDigits, listingPath, placeLine, trustOf } from "@/lib/listings/stays";

const StayCard = ({ stay }: { stay: Stay }) => {
  const contact = canContact(stay);
  const phone = contact ? dialDigits(stay.host_phone) : null;
  const whatsapp = contact ? dialDigits(stay.host_whatsapp) : null;
  return (
    <ListingCard
      className="w-full"
      title={stay.name}
      typeLabel={stayLabel(stay)}
      typeIcon={stayIcon(stay)}
      location={placeLine(stay)}
      image={stay.image_url ? { src: stay.image_url, alt: stay.name } : null}
      trust={trustOf(stay)}
      price={stay.price_min != null || stay.price_max != null ? { min: stay.price_min, max: stay.price_max, unit: "night" } : undefined}
      features={stayFeatures(stay)}
      host={stay.host_name ? { name: stay.host_community ? `${stay.host_name} · ${stay.host_community}` : stay.host_name } : undefined}
      description={stay.description ?? undefined}
      to={listingPath(stay)}
      actions={
        phone || whatsapp ? (
          <>
            {phone && (
              <a href={`tel:+${phone}`} className={`${contactClass} bg-secondary text-secondary-foreground`}>
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Call
              </a>
            )}
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${contactClass} bg-forest text-forest-foreground`}
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                WhatsApp
              </a>
            )}
          </>
        ) : undefined
      }
    />
  );
};

export default StayCard;
