/**
 * The NERM page: /festivals/<slug> for a riders' meet (kind "riders_meet"),
 * reached from /nerm. A dark photo-or-contour hero with the countdown, the
 * facts, convoys riding there, what to sort out before the ride, 16 years of
 * NERM, riders' stories and the organisers' links. Ridgeloom isn't the
 * organiser, and says so.
 */
import { useState } from "react";
import { publicOrigin } from "@/lib/native/platform";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bike,
  CalendarDays,
  CalendarPlus,
  Camera,
  CloudRain,
  ExternalLink,
  FileText,
  Fuel,
  Map as MapIcon,
  Route,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";
import SEO from "@/components/SEO";
import PhotoCredit from "@/components/PhotoCredit";
import ImageLightbox from "@/components/ui/image-lightbox";
import { StatPill } from "@/components/design";
import FestivalConvoys from "@/components/community/FestivalConvoys";
import FestivalRideStories from "@/components/community/FestivalRideStories";
import { useFestivalConvoyCount } from "@/hooks/useConvoys";
import { useMinuteClock } from "@/hooks/useNermSeason";
import { eventLifecycle, formatEventDates } from "@/lib/events/lifecycle";
import { festivalGallery, festivalIcs, festivalPath, planAroundHref, toLightbox, type FestivalImage } from "@/lib/events/calendar";
import { isIllustration } from "@/data/placePhotos";
import { convoyCountLabel } from "@/lib/community/convoys";
import { NERM_CHECKLIST, NERM_EDITIONS, NERM_LINKS, NERM_PEAK, nermEdition, ordinal } from "@/data/nerm";
import { AiChip, NermBackdrop, NermCountdown } from "./NermArt";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";

const CHECK_ICONS = [FileText, CloudRain, ShieldCheck, Fuel];

const pillLink =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200";

export default function NermPage({ festival: e }: { festival: NortheastEvent }) {
  const now = useMinuteClock();
  const [params, setParams] = useSearchParams();
  const convoys = useFestivalConvoyCount(e.id);
  const stage = eventLifecycle(e, now);
  const ended = stage === "concluded";
  const edition = nermEdition(e.edition_year);
  const [lead, ...moments] = festivalGallery(e);
  const photo = lead?.src;
  const leadIsIllustration = isIllustration(lead?.credit);
  const canonical = `${publicOrigin()}${festivalPath(e)}`;
  const day = Math.floor((now.getTime() - Date.parse(`${e.start_date}T00:00:00+05:30`)) / 86_400_000) + 1;
  const totalDays = Math.round((Date.parse(e.end_date) - Date.parse(e.start_date)) / 86_400_000) + 1;
  const officialSite = e.ticket_url ?? NERM_LINKS.site;

  const rideTogether = () => {
    const next = new URLSearchParams(params);
    next.set("convoy", "start");
    setParams(next, { replace: true });
    document.getElementById("convoys")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const downloadIcs = () => {
    const blob = new Blob([festivalIcs(e, canonical)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${e.slug}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const edLabel = edition ? `${ordinal(edition.edition)} North East Riders Meet` : "North East Riders Meet";

  return (
    // NERM's own voice: tight sans-serif section headings (the rest of the site keeps the serif).
    <div className="[&_h2]:font-sans [&_h2]:font-extrabold [&_h2]:tracking-tight">
      <SEO
        title={`NERM ${e.edition_year}: ${edLabel}, ${e.venue}`}
        description={`${e.summary} ${formatEventDates(e)}. Convoys, the route and what to sort out before you ride.`}
        canonical={canonical}
        // Share cards show no label, so an AI illustration never becomes the share image.
        image={photo && !leadIsIllustration ? `${publicOrigin()}${photo}` : undefined}
        type="article"
      />

      <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 sm:pt-8">
        <section
          aria-labelledby="nerm-title"
          className="relative isolate flex min-h-[30rem] items-end overflow-hidden rounded-3xl bg-espresso text-paper ring-1 ring-white/10 sm:min-h-[28rem]"
        >
          <NermBackdrop photo={photo} side="left" />
          <div className="grid max-w-2xl gap-2 p-6 sm:p-8">
            {leadIsIllustration && <AiChip corner />}
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">{edLabel} · since 2009</p>
            <h1 id="nerm-title" className="font-display text-6xl leading-[0.9] sm:text-8xl">
              NERM <span className="text-amber-400">{e.edition_year}</span>
            </h1>
            <p className="text-paper/80">
              {e.venue}, {e.state} · {formatEventDates(e)}
              {edition ? ` · hosted by ${edition.host}` : ""}
            </p>

            {stage === "upcoming" && <NermCountdown startDate={e.start_date} now={now} className="mt-3" />}
            {stage === "live_now" && (
              <p className="mt-3 inline-flex items-center gap-2 text-2xl font-semibold">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_0_5px_rgba(229,72,77,.25)] motion-safe:animate-pulse" />
                Live now{totalDays > 1 ? ` · Day ${Math.min(Math.max(day, 1), totalDays)} of ${totalDays}` : ""}
              </p>
            )}
            {ended && <p className="mt-3 text-xl font-semibold">NERM {e.edition_year} is done. Rode it? Share your ride.</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {ended ? (
                <Link to="/stories/write" className={cn(pillLink, "bg-amber-400 text-espresso hover:bg-amber-300")}>
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Write your NERM story
                </Link>
              ) : (
                <button type="button" onClick={rideTogether} className={cn(pillLink, "bg-amber-400 text-espresso hover:bg-amber-300")}>
                  <Bike className="h-4 w-4" aria-hidden="true" />
                  Ride there together
                </button>
              )}
              {!ended && (
                <Link to={planAroundHref(e)} className={cn(pillLink, "border border-paper/35 bg-espresso/30 text-paper backdrop-blur hover:border-paper/60")}>
                  <Route className="h-4 w-4" aria-hidden="true" />
                  Plan the route
                </Link>
              )}
              {convoys > 0 && (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Bike className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  {ended ? `${convoys} ${convoys === 1 ? "convoy" : "convoys"} rode in` : convoyCountLabel(convoys, "riding")}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {!ended && (
                <button type="button" onClick={downloadIcs} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-paper/70 hover:text-paper">
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Add to calendar
                </button>
              )}
              <a href={officialSite} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-paper/70 hover:text-paper">
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Official site<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap gap-2">
          <StatPill icon={CalendarDays} tone="amber" value={formatEventDates(e)} label={e.date_status === "confirmed" ? "Dates confirmed" : "Usual dates"} />
          <StatPill icon={Ticket} tone="amber" value="Registration" label="Through the organisers" />
          <StatPill icon={Bike} tone="amber" value={`${NERM_PEAK.toLocaleString("en-IN")}+ riders`} label="At recent meets" />
          <StatPill icon={MapIcon} tone="amber" value="All 8 states" label="Clubs riding in" />
        </div>
      </div>

      {/* Desktop: convoys and "Before you ride" side by side, as in the approved preview. Alone, either takes the full width. */}
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-2 lg:gap-8 lg:[&>*:only-child]:col-span-2">
        <FestivalConvoys festival={e} ended={ended} column />

        <section aria-labelledby="nerm-prep" className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Plan your ride</p>
          <h2 id="nerm-prep" className="mt-1 text-3xl text-foreground">
            Before you ride
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">The organisers' rules, plus what the hills need. Check nerm.online for this year's details.</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {NERM_CHECKLIST.map((c, i) => {
              const Icon = CHECK_ICONS[i % CHECK_ICONS.length];
              return (
                <li key={c.title} className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-espresso text-paper ring-1 ring-white/10">
                  <div className="relative aspect-[16/9] bg-black/30">
                    <div className="absolute inset-0 overflow-hidden">
                      <img src={c.image} alt={c.alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    </div>
                    <AiChip className="absolute right-2 top-2" />
                    <span className="absolute -bottom-4 left-4 grid h-9 w-9 place-items-center rounded-xl bg-amber-400 text-espresso shadow-md">
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="min-w-0 p-4 pt-6">
                    <h3 className="font-bold">{c.title}</h3>
                    <p className="mt-0.5 text-sm text-paper/70">{c.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={planAroundHref(e)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:border-foreground/30">
              <Route className="h-4 w-4 text-primary" aria-hidden="true" />
              Route to {e.plan_destination.split(",")[0]}
            </Link>
            <Link to="/stays" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:border-foreground/30">
              Find a stay nearby
            </Link>
          </div>
        </section>
      </div>

      <NermYears current={e.edition_year} />

      <section aria-labelledby="nerm-moments" className="mx-auto w-full max-w-6xl px-4 pb-4 sm:px-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">From the ride</p>
        <h2 id="nerm-moments" className="mt-1 text-3xl text-foreground">
          NERM moments
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Riding to NERM or there already? Share the road, the people and the fire. Your story shows here, credited to you.
        </p>
        <NermMoments images={moments} />
        <Link to="/stories/write" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90">
          <Camera className="h-4 w-4" aria-hidden="true" />
          Share your NERM
        </Link>
      </section>
      <FestivalRideStories festivalName={e.name} />

      <section aria-labelledby="nerm-org" className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <p id="nerm-org" className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
          From the organisers
        </p>
        <ul className="mt-2 grid gap-1 text-sm text-foreground">
          <li>
            Site:{" "}
            <a href={officialSite} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
              nerm.online
            </a>
          </li>
          <li>
            Instagram:{" "}
            <a href={NERM_LINKS.instagram.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
              {NERM_LINKS.instagram.label}
            </a>{" "}
            · YouTube:{" "}
            <a href={NERM_LINKS.youtube.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
              {NERM_LINKS.youtube.label}
            </a>
          </li>
          <li>
            Email: <span className="select-all font-medium text-primary">{NERM_LINKS.email}</span>
          </li>
        </ul>
        <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground">
          Ridgeloom isn't the organiser of NERM. Dates, entry and rules come from the organisers at nerm.online.
        </p>
      </section>
    </div>
  );
}

/**
 * "NERM moments": the rest of the meet's gallery as tiles that open the
 * full-screen viewer. AI illustrations carry the chip and say so in the
 * caption; real photos replace them as they arrive.
 */
function NermMoments({ images }: { images: FestivalImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (images.length === 0) return null;
  return (
    <>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="NERM moments">
        {images.map((image, i) => (
          <li key={image.src} className={cn("min-w-0", i === 0 && images.length % 2 === 1 && "col-span-2 sm:col-span-1")}>
            <figure className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setOpen(i)}
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`View: ${image.alt}`}
              >
                <img
                  src={image.src}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
                {isIllustration(image.credit) && <AiChip className="absolute left-2 top-2" />}
              </button>
              <figcaption className="min-w-0">
                {image.caption && <p className="text-sm font-medium leading-snug text-foreground">{image.caption}</p>}
                <PhotoCredit photo={image.credit} />
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <ImageLightbox images={toLightbox(images)} initialIndex={open ?? 0} open={open !== null} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  );
}

/** "16 editions of NERM": a bar per edition, sized to its riders where the organisers give a number. */
function NermYears({ current }: { current: number }) {
  const known = NERM_EDITIONS.filter((x) => x.riders !== null || x.year === current);
  return (
    <section aria-labelledby="nerm-years" className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Since 2009</p>
      <h2 id="nerm-years" className="mt-1 text-3xl text-foreground">
        {NERM_EDITIONS.length} editions of NERM
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        From {NERM_EDITIONS[0].riders} bikers at {NERM_EDITIONS[0].venue.split(",")[0]} to {NERM_PEAK.toLocaleString("en-IN")}+ riders. Bars are riders, where the organisers give a number.
      </p>
      <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <ol className="flex h-64 min-w-[36rem] items-end gap-1.5 border-b border-border" aria-label="Riders at each NERM">
          {known.map((x) => {
            const now = x.year === current;
            const pct = x.riders ? Math.max(4, Math.round((x.riders / NERM_PEAK) * 100)) : 100;
            return (
              <li key={x.year} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className={cn("text-[11px] font-bold tabular-nums", now ? "text-primary" : "text-foreground")}>
                  {now ? "You?" : `${x.riders!.toLocaleString("en-IN")}${x.plus ? "+" : ""}`}
                </span>
                <span
                  aria-hidden="true"
                  style={{ height: `${pct}%` }}
                  className={cn(
                    "w-full max-w-10 rounded-t-lg rounded-b-sm",
                    now
                      ? "border-[1.5px] border-dashed border-brand bg-[repeating-linear-gradient(180deg,transparent_0_6px,hsl(var(--brand)/.3)_6px_8px)]"
                      : "bg-gradient-to-b from-amber-400 to-brand",
                  )}
                />
                <span className="text-[11px] tabular-nums text-muted-foreground">{x.year}</span>
                <span className="w-full truncate text-center text-[10px] text-muted-foreground" title={x.venue}>
                  {x.venue.split(",")[0]}
                </span>
                <span className="sr-only">
                  {x.year}, {x.venue}, hosted by {x.host}
                  {x.riders ? `: ${x.riders}${x.plus ? " or more" : ""} riders` : ""}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
