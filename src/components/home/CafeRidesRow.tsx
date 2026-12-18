/**
 * "Cafe rides" on Home (R1.45c, mockup screens 1 and 6): a sideways row of
 * tall photo cards for cafes worth a ride. Noticed, not loud: no ratings,
 * prices or banners. Each card says roughly how long the ride is, when it
 * opens, and when a rider last confirmed it's open. Hidden until there are
 * MIN_HOME_CAFES real cafes to show.
 */
import { useRef } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { ScrollRow, Section } from "@/components/design";
import SaveButton from "@/components/design/SaveButton";
import PhotoCredit from "@/components/PhotoCredit";
import { placeImage } from "@/data/placePhotos";
import type { ExplorePlace } from "@/hooks/useExplorePlaces";
import { useHomeCafes } from "@/hooks/useHomeCafes";
import { cafeCardLine, cafeRowTitle, confirmedLine, distanceLine, rideTimeLabel, type HomeCafe } from "@/lib/cafes";
import { placePath } from "@/lib/places";

const arrow =
  "hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted sm:inline-flex";
const glassBtn =
  "h-11 w-11 desk:h-8 desk:w-8 bg-espresso/45 text-white shadow-none backdrop-blur-sm hover:bg-espresso/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80";

const CafeRidesRow = ({ tone }: { tone?: "default" | "muted" }) => {
  const { cafes } = useHomeCafes();
  const rowRef = useRef<HTMLUListElement>(null);
  // No skeleton: until there are enough cafes the row simply isn't there.
  if (cafes.length === 0) return null;

  const scrollBy = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 240), behavior: "smooth" });
  };

  return (
    <Section
      id="cafe-rides"
      tone={tone}
      eyebrow="Cafe stops"
      title={cafeRowTitle()}
      link={{ to: "/explore?type=cafe", label: "See all cafes" }}
      action={
        <div className="hidden items-center gap-2 sm:flex">
          <button type="button" className={arrow} onClick={() => scrollBy(-1)} aria-label="Previous cafes">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={arrow} onClick={() => scrollBy(1)} aria-label="More cafes">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      }
      compactHeader
    >
      <ScrollRow ref={rowRef} scroll="always" label="Cafes worth the ride">
        {cafes.map((c) => (
          <li key={c.place.id} className="w-[min(15rem,70vw)] shrink-0 snap-start sm:w-64">
            <CafeCard cafe={c} />
          </li>
        ))}
      </ScrollRow>
    </Section>
  );
};

const CafeCard = ({ cafe }: { cafe: HomeCafe<ExplorePlace> }) => {
  const { place: p, details, ride } = cafe;
  const image = placeImage(p);
  const to = placePath(p);
  const hours = cafeCardLine(details);

  return (
    <article
      data-testid="cafe-card"
      className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-espresso shadow-sm transition-shadow duration-150 focus-within:ring-2 focus-within:ring-ring hover:shadow-[var(--shadow-md)]"
    >
      {image && (
        <img
          src={image.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-espresso/95 via-espresso/30 to-espresso/10" aria-hidden="true" />
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-espresso/55 to-transparent" aria-hidden="true" />
      {/* The whole card opens the cafe; the name below is the accessible link. */}
      <Link to={to} className="absolute inset-0 z-[1]" aria-hidden="true" tabIndex={-1} />

      <div className="absolute inset-x-0 top-0 z-[2] flex items-start justify-between gap-2 p-2.5">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <span
            data-testid="ride-time"
            className="inline-flex items-center gap-1 rounded-full bg-espresso/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm"
          >
            <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            {rideTimeLabel(ride.minutes)}
          </span>
          {image?.credit && <PhotoCredit photo={image.credit} light className="max-w-[9rem] drop-shadow" />}
        </div>
        <SaveButton kind="place" id={p.id} name={p.name} className={glassBtn} />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] p-4 text-white">
        <h3 className="line-clamp-2 font-display text-xl leading-tight">
          <Link to={to} className="pointer-events-auto focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 truncate text-xs text-white/80">{distanceLine(ride)}</p>
        {hours && <p className="truncate text-xs text-white/80">{hours.charAt(0).toUpperCase() + hours.slice(1)}</p>}
        <p className="mt-1.5 flex items-center gap-1 text-xs text-white/65">
          <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{confirmedLine(details.last_confirmed_at)}</span>
        </p>
      </div>
    </article>
  );
};

export default CafeRidesRow;
