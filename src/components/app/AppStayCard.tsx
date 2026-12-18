/**
 * A stay in the app's lists (P11.8 B4b, the 07-stays mockup): a big photo with
 * the v2.1 trust tag ("Verified host", "Checked by Ridgeloom" or "Listed by
 * host") and Save, then the name, price on the right, "Kind · village" and the
 * amenities the listing really has, in green. Call and WhatsApp are on the
 * stay's own screen. Used through `StayCard` in the app only.
 */
import { Link } from "react-router-dom";
import { Home } from "lucide-react";
import SaveButton from "@/components/design/SaveButton";
import { formatPriceRange } from "@/lib/format";
import { listingPath, stayTrustLine, trustOf } from "@/lib/listings/stays";
import { stayLabel, type Stay } from "@/types/stay";
import { stayFeatures } from "@/components/stays/stayDisplay";

const AppStayCard = ({ stay }: { stay: Stay }) => {
  const trust = trustOf(stay);
  const tag = trust === "pending" ? "Awaiting review" : stay.host_verified_at ? "Verified host" : stayTrustLine(stay);
  const price = formatPriceRange(stay.price_min, stay.price_max);
  const has = stayFeatures(stay)
    .filter((f) => f.available !== false)
    .map((f) => f.label);
  const rated = stay.rating != null && stay.review_count > 0;

  return (
    <article className="relative w-full" data-testid="app-stay-card">
      <div className="relative h-[230px] overflow-hidden rounded-3xl bg-card">
        {stay.image_url ? (
          <img src={stay.image_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <Home className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 text-muted-foreground/40" aria-hidden="true" />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-[0.8125rem] font-semibold text-white backdrop-blur-sm">{tag}</span>
      </div>
      {/* The whole card opens the stay; Save sits above the link. */}
      <Link to={listingPath(stay)} className="absolute inset-0 z-[1] rounded-3xl" aria-label={stay.name} />
      <SaveButton
        kind="stay"
        id={stay.id}
        name={stay.name}
        className="absolute right-2.5 top-2.5 z-[2] h-11 w-11 bg-black/40 text-white shadow-none backdrop-blur-md hover:bg-black/55"
      />
      <div className="mt-2.5 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-foreground">{stay.name}</h3>
          <p className="mt-0.5 truncate text-[0.84rem] text-muted-foreground">
            {[stayLabel(stay), stay.village, rated ? `★ ${Number(stay.rating).toFixed(1)} (${stay.review_count})` : null].filter(Boolean).join(" · ")}
          </p>
          {has.length > 0 && <p className="mt-1 truncate text-[0.8125rem] text-safe">{has.join(" · ")}</p>}
        </div>
        <div className="shrink-0 text-right">
          {price ? (
            <>
              <b className="block text-base tabular-nums text-foreground">{price}</b>
              <small className="text-[0.78rem] text-muted-foreground">a night</small>
            </>
          ) : (
            <small className="text-[0.78rem] text-muted-foreground">Ask for prices</small>
          )}
        </div>
      </div>
    </article>
  );
};

export default AppStayCard;
