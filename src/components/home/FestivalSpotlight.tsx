import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Ticket, Compass, Calendar, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { activeEvents, daysBetween, eventLifecycle, formatEventDates, todayIST } from "@/lib/events/lifecycle";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
/** Dismissal is per festival edition, so dismissing one doesn't hide the next. */
const lsKey = (slug: string) => `tw_festival_dismissed:${slug}`;

const DATE_STATUS_NOTE: Record<string, string | null> = {
  confirmed: null,
  fixed_annual: "Held on these dates every year",
  expected: "Usual dates, not yet confirmed",
};

/** Re-evaluates once a minute so the countdown and lifecycle stay current. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const FestivalSpotlight = () => {
  const navigate = useNavigate();
  const events = useNortheastEvents();
  const now = useNow();
  const [dismissedSlugs, setDismissedSlugs] = useState<Set<string>>(() => new Set());

  // Single Spotlight Rule: one festival, live first, else the soonest upcoming.
  // Editions whose dates aren't confirmed are never spotlighted.
  const festival = useMemo(
    () =>
      activeEvents(events, now).find((e) => {
        if (e.date_status === "expected" || dismissedSlugs.has(e.slug)) return false;
        try {
          return localStorage.getItem(lsKey(e.slug)) !== "1";
        } catch {
          return true;
        }
      }) ?? null,
    [events, now, dismissedSlugs],
  );

  if (!festival) return null;

  const lifecycle = eventLifecycle(festival, now);
  const today = todayIST(now);
  const daysLeft = daysBetween(today, festival.start_date);
  const countdown =
    lifecycle === "live_now"
      ? `Happening now · until ${formatEventDates({ start_date: festival.end_date, end_date: festival.end_date }).replace(/, \d{4}$/, "")}`
      : daysLeft === 1
        ? "Starts tomorrow"
        : `Starts in ${daysLeft} days`;
  const statusNote = DATE_STATUS_NOTE[festival.date_status] ?? null;

  const dismiss = () => {
    setDismissedSlugs((prev) => new Set(prev).add(festival.slug));
    try { localStorage.setItem(lsKey(festival.slug), "1"); } catch { /* noop */ }
  };

  const weaveRoute = () => {
    navigate(`/plan?to=${encodeURIComponent(festival.plan_destination)}`);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.97 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="relative rounded-2xl overflow-hidden border border-foreground/[0.06]"
        style={{ background: "hsl(var(--card))" }}
      >
        {/* Dismiss button */}
        <button
          onClick={dismiss}
          className="absolute top-3 right-3 z-20 p-1.5 rounded-full bg-secondary/5 hover:bg-secondary/10 transition-colors"
          aria-label="Dismiss festival spotlight"
        >
          <X className="h-3.5 w-3.5" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }} />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr]">
          {/* Image (or a type-led tile when there's no authentic photo yet) */}
          <div className="relative h-48 md:h-auto overflow-hidden" style={{ background: "linear-gradient(150deg, hsl(var(--espresso)) 0%, hsl(var(--espresso)) 100%)" }}>
            {festival.image_url ? (
              <>
                <img src={festival.image_url} alt={festival.name} className="w-full h-full object-cover" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-espresso/60 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-white/10" />
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col justify-center px-6">
                <Calendar className="h-6 w-6 text-brand/80 mb-3" />
                <p className="font-display text-2xl leading-tight text-paper">{festival.name}</p>
                {festival.community && <p className="mt-1 text-xs text-paper/50">{festival.community}</p>}
              </div>
            )}

            {/* Live countdown */}
            <div className="absolute bottom-3 left-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/70 backdrop-blur-sm">
              <Clock className="h-3 w-3 text-brand" />
              <span className="text-xs font-mono tabular-nums font-semibold text-white">{countdown}</span>
            </div>
          </div>

          {/* Content */}
          <div className="p-5 sm:p-6 flex flex-col justify-center">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 rounded-full bg-brand/10 text-[10px] font-semibold tracking-wide text-brand">
                Editorial Spotlight
              </span>
              <span className="text-[10px] font-mono tabular-nums text-foreground/35">
                {festival.state}
              </span>
            </div>

            <h3 className="font-display text-xl sm:text-2xl font-semibold mb-1.5" style={{ color: "hsl(var(--foreground))" }}>
              {festival.name}
            </h3>

            <div className="flex items-center gap-3 mb-3 text-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {festival.venue}
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Calendar className="h-3 w-3" />
                {formatEventDates(festival)}
              </span>
            </div>
            {statusNote && (
              <p className="-mt-2 mb-3 text-[11px]" style={{ color: "hsl(var(--primary))" }}>{statusNote}</p>
            )}

            <p className="text-[13px] leading-relaxed mb-5" style={{ color: "hsl(var(--foreground))", opacity: 0.55 }}>
              {festival.summary}
            </p>

            {/* Dual actions */}
            <div className="flex flex-wrap items-center gap-3">
              {festival.ticket_url && (
                <a
                  href={festival.ticket_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-lg text-xs font-semibold border border-foreground/10 hover:border-foreground/20 transition-colors"
                  style={{ color: "hsl(var(--foreground))" }}
                >
                  <Ticket className="h-3.5 w-3.5 text-brand" />
                  Official tickets ↗
                </a>
              )}
              <Button
                onClick={weaveRoute}
                className="h-9 px-4 rounded-lg text-xs font-semibold gap-2"
                style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
              >
                <Compass className="h-3.5 w-3.5" />
                Weave Route in TripWeave
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default FestivalSpotlight;
