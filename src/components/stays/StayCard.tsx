/**
 * StayCard (P5.2): one stay in the /stays list, on the design-system
 * ListingCard. The card opens the listing page; Call and WhatsApp go straight
 * to the host, and only once the listing is verified. Both are logged as
 * enquiries for signed-in travellers (P5.3).
 */
import { MessageCircle, Phone } from "lucide-react";
import { ListingCard, SaveButton } from "@/components/design";
import { stayLabel, type Stay } from "@/types/stay";
import { contactClass, stayFeatures, stayIcon } from "./stayDisplay";
import { listingPath, placeLine, trustOf } from "@/lib/listings/stays";
import { cardDescription } from "@/lib/listings/stayRows";
import { useContactHost } from "@/hooks/useEnquiries";
import { isNative } from "@/lib/native/platform";
import AppStayCard from "@/components/app/AppStayCard";

/** In the app, the 07-stays card (P11.8 B4b); the website keeps the ListingCard below. */
const StayCard = ({ stay }: { stay: Stay }) => (isNative() ? <AppStayCard stay={stay} /> : <WebStayCard stay={stay} />);

const WebStayCard = ({ stay }: { stay: Stay }) => {
  const { phone, whatsapp, openWhatsApp, onCall } = useContactHost(stay);
  return (
    <ListingCard
      className="w-full"
      title={stay.name}
      typeLabel={stayLabel(stay)}
      typeIcon={stayIcon(stay)}
      location={placeLine(stay)}
      image={stay.image_url ? { src: stay.image_url, alt: stay.name } : null}
      trust={trustOf(stay)}
      rating={stay.rating != null ? { value: Number(stay.rating), count: stay.review_count } : null}
      price={stay.price_min != null || stay.price_max != null ? { min: stay.price_min, max: stay.price_max, unit: "night" } : undefined}
      features={stayFeatures(stay)}
      host={
        stay.host_name
          ? { name: stay.host_community ? `${stay.host_name} · ${stay.host_community}` : stay.host_name, verified: !!stay.host_verified_at }
          : stay.host_verified_at
            ? { name: "ID checked", verified: true }
            : undefined
      }
      description={cardDescription(stay.description)}
      to={listingPath(stay)}
      save={<SaveButton kind="stay" id={stay.id} name={stay.name} />}
      actions={
        phone || whatsapp ? (
          <>
            {phone && (
              <a href={`tel:+${phone}`} onClick={onCall} className={`${contactClass} bg-secondary text-secondary-foreground`}>
                <Phone className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Call</span>
              </a>
            )}
            {whatsapp && (
              <button type="button" onClick={() => openWhatsApp()} className={`${contactClass} bg-forest text-forest-foreground`}>
                <MessageCircle className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">WhatsApp</span>
              </button>
            )}
          </>
        ) : undefined
      }
    />
  );
};

export default StayCard;
