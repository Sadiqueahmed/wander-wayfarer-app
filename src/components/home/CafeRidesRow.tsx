/**
 * "Cafe rides" on Home (R1.45c, redesigned R1.45h): one featured cafe beside a
 * short list of "ride tickets", each drawing the ride as a line. Deliberately
 * unlike the For you carousel above it. Noticed, not loud: no ratings, prices
 * or banners. Hidden until there are MIN_HOME_CAFES real cafes to show.
 */
import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, Clock } from "lucide-react";
import { Section } from "@/components/design";
import SaveButton from "@/components/design/SaveButton";
import PhotoCredit from "@/components/PhotoCredit";
import AreaPhotoChip from "@/components/cafes/AreaPhotoChip";
import RideLine from "@/components/home/RideLine";
import { isAreaPhoto, placeImage } from "@/data/placePhotos";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { useHomeCafes } from "@/hooks/useHomeCafes";
import { useFeature } from "@/hooks/useAppConfig";
import {
  cafeCardLine,
  cafePickLabel,
  cafeRowTitle,
  confirmedLine,
  confirmedShort,
  isTeamChecked,
  formatCafeTime,
  rideTimeLabel,
  rideTimeShort,
  type HomeCafe,
} from "@/lib/cafes";
import { placePath } from "@/lib/places";
import { cn } from "@/lib/utils";

type Cafe = HomeCafe<ExplorePlace>;

const glassBtn =
  "h-11 w-11 desk:h-8 desk:w-8 bg-espresso/45 text-white shadow-none backdrop-blur-sm hover:bg-espresso/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80";

/** Tickets beside the pick: 4 on wide screens, 3 elsewhere (the 4th hides below lg). */
const TICKETS = 4;

const CafeRidesRow = ({ tone }: { tone?: "default" | "muted" }) => {
  const { cafes } = useHomeCafes();
  const on = useFeature("cafes");
  // No skeleton: until there are enough cafes the section simply isn't there.
  if (!on || cafes.length === 0) return null;
  const [pick, ...rest] = cafes;
  const tickets = rest.slice(0, TICKETS);
  const seeAll = `See all ${cafes.length} cafes`;

  return (
    <Section
      id="cafe-rides"
      tone={tone}
      eyebrow="Cafe stops"
      title={cafeRowTitle()}
      action={
        <Link
          to="/cafes"
          className="hidden items-center gap-1 text-sm font-medium text-primary hover:underline sm:inline-flex"
        >
          {seeAll} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      }
      compactHeader
    >
      <div className="grid gap-4 md:grid-cols-[1.1fr_1fr] md:gap-5">
        <CafePick cafe={pick} />
        <ol
          aria-label="More cafes worth the ride"
          className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
        >
          {tickets.map((c, i) => (
            <li key={c.place.id} className={cn(i === TICKETS - 1 && "hidden lg:block")}>
              <CafeTicket cafe={c} />
            </li>
          ))}
        </ol>
      </div>
      <Link
        to="/cafes"
        className="mt-3 flex min-h-11 items-center justify-center gap-1 text-sm font-medium text-primary hover:underline sm:hidden"
      >
        {seeAll} <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Section>
  );
};

const CafePick = ({ cafe }: { cafe: Cafe }) => {
  const { place: p, details, ride } = cafe;
  const image = placeImage(p);
  const to = placePath(p);
  const facts = [rideTimeLabel(ride.minutes).replace(/^~/, ""), cafeCardLine(details)].filter(Boolean).join(" · ");

  return (
    <article
      data-testid="cafe-pick"
      className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-espresso shadow-sm transition-shadow duration-150 focus-within:ring-2 focus-within:ring-ring hover:shadow-[var(--shadow-md)] md:aspect-auto md:min-h-[22rem]"
    >
      {image && (
        <img
          src={image.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/35 to-espresso/10" aria-hidden="true" />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-espresso/55 to-transparent" aria-hidden="true" />
      <Link to={to} className="absolute inset-0 z-[1]" aria-hidden="true" tabIndex={-1} />

      <div className="absolute inset-x-0 top-0 z-[2] flex items-start justify-between gap-2 p-3">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <span className="rounded-full bg-amber-300 px-2.5 py-1 text-xs font-semibold text-espresso">{cafePickLabel()}</span>
          {isAreaPhoto(image?.credit) && <AreaPhotoChip />}
          {image?.credit && <PhotoCredit photo={image.credit} light card className="max-w-[10rem] drop-shadow" />}
        </div>
        <SaveButton kind="place" id={p.id} name={p.name} className={glassBtn} />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] space-y-2 p-4 text-white sm:p-5">
        <h3 className="font-display text-2xl leading-tight sm:text-3xl">
          <Link to={to} className="pointer-events-auto focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        <RideLine fromName={ride.fromName} km={ride.km} tone="light" className="max-w-sm" />
        <p className="flex items-center gap-1.5 text-sm text-white/85">
          <Clock className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span className="truncate">{facts.charAt(0).toUpperCase() + facts.slice(1)}</span>
        </p>
        <p className="flex items-center gap-1.5 text-xs text-white/70">
          <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {confirmedLine(details.last_confirmed_at, undefined, details.confirmed_by)}
        </p>
      </div>
    </article>
  );
};

const CafeTicket = ({ cafe }: { cafe: Cafe }) => {
  const { place: p, details, ride } = cafe;
  const image = placeImage(p);
  const opens = formatCafeTime(details.opens_at);
  const confirmed = confirmedShort(details.last_confirmed_at, undefined, details.confirmed_by);

  return (
    <Link
      to={placePath(p)}
      data-testid="cafe-ticket"
      className="flex min-h-11 items-center gap-3 p-3 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
    >
      <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
        {image && <img src={image.src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block truncate text-sm font-semibold text-foreground">{p.name}</span>
        <RideLine fromName={ride.fromName} km={ride.km} />
        <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          {confirmed && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />}
          <span className="min-w-0 truncate">
            {confirmed && !isTeamChecked(details.confirmed_by) && <span className="sr-only">Rider confirmed </span>}
            {[confirmed, opens && `opens ${opens}`].filter(Boolean).join(" · ")}
          </span>
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">{rideTimeShort(ride.minutes)}</span>
        <span className="block text-[0.75rem] text-muted-foreground">ride</span>
      </span>
    </Link>
  );
};

export default CafeRidesRow;
