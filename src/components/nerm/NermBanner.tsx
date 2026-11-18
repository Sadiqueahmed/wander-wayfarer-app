/**
 * The NERM band: the year's riders' meet, at the top of Home, Community, Ride
 * and the festival calendar while it's in season (src/lib/events/nerm.ts).
 * Before: a countdown and "Ride there together". During: live. After: share.
 */
import { Link } from "react-router-dom";
import { ArrowRight, Bike, Camera } from "lucide-react";
import { useFestivalConvoyCount } from "@/hooks/useConvoys";
import { useNermSeason } from "@/hooks/useNermSeason";
import { festivalGallery, festivalPath } from "@/lib/events/calendar";
import { convoyCountLabel } from "@/lib/community/convoys";
import { nermPhaseLine } from "@/lib/events/nerm";
import { nermEdition, ordinal } from "@/data/nerm";
import { isIllustration } from "@/data/placePhotos";
import { AiChip, NermBackdrop } from "./NermArt";
import { cn } from "@/lib/utils";

interface Props {
  /** Smaller, for Community, Ride and the calendar. */
  compact?: boolean;
  className?: string;
}

const NermBanner = ({ compact = false, className }: Props) => {
  const season = useNermSeason();
  const convoys = useFestivalConvoyCount(season?.event.id ?? "");
  if (!season) return null;

  const { event: e, phase } = season;
  const path = festivalPath(e);
  const edition = nermEdition(e.edition_year);
  const lead = festivalGallery(e)[0];
  const short = new Date(`${e.start_date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  const end = new Date(`${e.end_date}T00:00:00Z`).getUTCDate();

  const title =
    phase === "live" ? (
      <>
        NERM <em className="not-italic text-amber-400">is on</em>
      </>
    ) : phase === "recap" ? (
      <>Rode NERM?</>
    ) : (
      <>
        NERM <em className="not-italic text-amber-400">{e.edition_year}</em>
      </>
    );

  return (
    <section
      aria-label={`${e.name} ${e.edition_year}`}
      className={cn("relative isolate overflow-hidden rounded-2xl bg-espresso text-paper ring-1 ring-white/10", compact ? "p-4" : "p-5 sm:p-6", className)}
    >
      {/* A short, wide band: aim the crop at the riders, not the sky. */}
      <NermBackdrop photo={lead?.src} focus="object-[center_70%]" />
      <div className="grid max-w-2xl gap-1.5">
        {isIllustration(lead?.credit) && <AiChip corner={!compact} />}
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
          {edition ? `${ordinal(edition.edition)} ` : ""}North East Riders Meet
        </p>
        <h2 className={cn("font-display leading-tight", compact ? "text-2xl" : "text-3xl sm:text-4xl")}>
          {title}
          {compact && phase === "countdown" && <span className="text-paper/70"> · {short}–{end}</span>}
        </h2>
        {!compact && (
          <p className="text-sm text-paper/75">
            {phase === "recap" ? "Share your ride: photos, the road, the people." : `${e.venue}, ${e.state} · ${short}–${end}`}
          </p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
          {phase !== "recap" && (
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 rounded-full",
                  phase === "live" ? "bg-red-500 shadow-[0_0_0_4px_rgba(229,72,77,.25)] motion-safe:animate-pulse" : "bg-amber-400 shadow-[0_0_0_4px_rgba(245,158,11,.2)]",
                )}
              />
              {nermPhaseLine(season)}
            </span>
          )}
          {convoys > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Bike className="h-4 w-4 text-amber-400" aria-hidden="true" />
              {phase === "countdown" ? convoyCountLabel(convoys, "riding") : `${convoys} ${convoys === 1 ? "convoy" : "convoys"} rode in`}
            </span>
          )}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {phase === "countdown" ? (
            <Link
              to={`${path}?convoy=start#convoys`}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-amber-400 px-4 text-sm font-bold text-espresso hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              <Bike className="h-4 w-4" aria-hidden="true" />
              Ride there together
            </Link>
          ) : (
            <Link
              to="/stories/write"
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-amber-400 px-4 text-sm font-bold text-espresso hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {phase === "live" ? "Share your NERM" : "Write your NERM story"}
            </Link>
          )}
          <Link
            to="/nerm"
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-paper/35 bg-espresso/30 px-4 text-sm font-bold text-paper backdrop-blur hover:border-paper/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            See NERM
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default NermBanner;

/** The band in its own wrapper (for spacing), rendering nothing at all out of season. */
export const NermSlot = ({ className, compact }: { className?: string; compact?: boolean }) => {
  const season = useNermSeason();
  if (!season) return null;
  return (
    <div className={className}>
      <NermBanner compact={compact} />
    </div>
  );
};
