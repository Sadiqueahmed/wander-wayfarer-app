/**
 * A stay in the app's lists (P11.8 B4b, the 07-stays mockup): a big photo with
 * the v2.1 trust tag ("Verified host", "Checked by Ridgeloom" or "Listed by
 * host") and Save, then the name, price on the right, "Kind · village" and the
 * amenities the listing really has, in green. Call and WhatsApp are on the
 * stay's own screen. Used through `StayCard` in the app only.
 * R1.61c: the trust tag is small (a check + "Checked" / "Verified host"), and a
 * stay with no photo is a compact text card, not an empty photo box.
 */
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import SaveButton from "@/components/design/SaveButton";
import { formatPriceRange } from "@/lib/format";
import { listingPath, stayTrustLine, trustOf } from "@/lib/listings/stays";
import { stayLabel, type Stay } from "@/types/stay";
import { stayFeatures } from "@/components/stays/stayDisplay";

const AppStayCard = ({ stay }: { stay: Stay }) => {
  const trust = trustOf(stay);
  // Short words: "Checked by Ridgeloom" was a big pill on every card.
  const tag =
    trust === "pending"
      ? { label: "Awaiting review", check: false }
      : stay.host_verified_at
        ? { label: "Verified host", check: true }
        : stayTrustLine(stay) === "Checked by Ridgeloom"
          ? { label: "Checked", check: true }
          : { label: "Listed by host", check: false };
  const price = formatPriceRange(stay.price_min, stay.price_max);
  const has = stayFeatures(stay)
    .filter((f) => f.available !== false)
    .map((f) => f.label);
  const rated = stay.rating != null && stay.review_count > 0;

  const tagEl = (onPhoto: boolean) => (
    <span
      className={
        onPhoto
          ? "absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-sm"
          : "inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
      }
    >
      {tag.check && <Check className={onPhoto ? "h-3.5 w-3.5" : "h-3.5 w-3.5 text-safe"} strokeWidth={2.6} aria-hidden="true" />}
      {tag.label}
    </span>
  );

  const facts = (
    <div className="flex items-start gap-3">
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
  );

  // The whole card opens the stay; Save sits above the link.
  const link = <Link to={listingPath(stay)} className="absolute inset-0 z-[1] rounded-3xl" aria-label={stay.name} />;

  if (!stay.image_url) {
    return (
      <article className="relative w-full self-start rounded-3xl border border-border bg-card p-4 pr-3" data-testid="app-stay-card">
        {link}
        <div className="mb-1.5 flex min-h-11 items-center justify-between gap-2">
          {tagEl(false)}
          <SaveButton kind="stay" id={stay.id} name={stay.name} tone="card" className="relative z-[2] -my-1 h-11 w-11 shadow-none" />
        </div>
        {facts}
      </article>
    );
  }

  return (
    <article className="relative w-full" data-testid="app-stay-card">
      <div className="relative h-[230px] overflow-hidden rounded-3xl bg-card">
        <img src={stay.image_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        {tagEl(true)}
      </div>
      {link}
      <SaveButton
        kind="stay"
        id={stay.id}
        name={stay.name}
        className="absolute right-2.5 top-2.5 z-[2] h-11 w-11 bg-black/40 text-white shadow-none backdrop-blur-md hover:bg-black/55"
      />
      <div className="mt-2.5">{facts}</div>
    </article>
  );
};

export default AppStayCard;
