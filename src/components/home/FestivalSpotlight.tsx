import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Ticket, Compass, Calendar, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
const LS_KEY = "tw_festival_dismissed";

/* ─── Festival Data ─── */
interface Festival {
  name: string;
  location: string;
  state: string;
  dateLabel: string;
  startDate: string; // ISO
  bookingUrl: string;
  bookingLabel: string;
  planDestination: string;
  image: string;
  tagline: string;
}

const FESTIVALS: Festival[] = [
  {
    name: "Hornbill Festival",
    location: "Kisama Heritage Village, Kohima",
    state: "Nagaland",
    dateLabel: "Dec 1 – 10",
    startDate: "2026-12-01",
    bookingUrl: "https://in.bookmyshow.com/",
    bookingLabel: "Book Passes on BookMyShow",
    planDestination: "Kohima, Nagaland",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&q=80&w=800",
    tagline: "The Festival of Festivals — 16 Naga tribes, warrior dances, and morungs under the Japfu range.",
  },
  {
    name: "Ziro Festival of Music",
    location: "Ziro Valley, Lower Subansiri",
    state: "Arunachal Pradesh",
    dateLabel: "Sep 25 – 28",
    startDate: "2027-09-25",
    bookingUrl: "https://www.skillboxes.com/",
    bookingLabel: "Book Passes on SkillBoxes",
    planDestination: "Ziro Valley, Arunachal Pradesh",
    image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=800",
    tagline: "India's most loved outdoor music festival in the Apatani Valley — BYOT camping under the stars.",
  },
  {
    name: "Cherry Blossom Festival",
    location: "Shillong, East Khasi Hills",
    state: "Meghalaya",
    dateLabel: "Nov 14 – 17",
    startDate: "2026-11-14",
    bookingUrl: "https://in.bookmyshow.com/",
    bookingLabel: "Book Passes on BookMyShow",
    planDestination: "Shillong, Meghalaya",
    image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&q=80&w=800",
    tagline: "Himalayan cherry blossoms paint Shillong pink — live music, local cuisine, and Ward's Lake in full bloom.",
  },
];

function getNextFestival(): Festival {
  const now = new Date();
  const upcoming = FESTIVALS
    .filter((f) => new Date(f.startDate) > now)
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  return upcoming[0] || FESTIVALS[0];
}

function useDaysUntil(isoDate: string) {
  const [days, setDays] = useState(() => {
    const diff = new Date(isoDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / 86400000));
  });

  useEffect(() => {
    const id = setInterval(() => {
      const diff = new Date(isoDate).getTime() - Date.now();
      setDays(Math.max(0, Math.ceil(diff / 86400000)));
    }, 60000);
    return () => clearInterval(id);
  }, [isoDate]);

  return days;
}

const FestivalSpotlight = () => {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(LS_KEY) === "1"; } catch { return false; }
  });

  const festival = useMemo(getNextFestival, []);
  const daysLeft = useDaysUntil(festival.startDate);

  const dismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(LS_KEY, "1"); } catch { /* noop */ }
  };

  const weaveRoute = () => {
    navigate(`/plan?to=${encodeURIComponent(festival.planDestination)}`);
  };

  if (dismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.97 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="relative rounded-2xl overflow-hidden border border-[#14120F]/[0.06]"
        style={{ background: "#fff" }}
      >
        {/* Dismiss button */}
        <button
          onClick={dismiss}
          className="absolute top-3 right-3 z-20 p-1.5 rounded-full bg-[#14120F]/5 hover:bg-[#14120F]/10 transition-colors"
          aria-label="Dismiss festival spotlight"
        >
          <X className="h-3.5 w-3.5" style={{ color: "#14120F", opacity: 0.4 }} />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr]">
          {/* Image */}
          <div className="relative h-48 md:h-auto overflow-hidden">
            <img
              src={festival.image}
              alt={festival.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14120F]/60 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-white/10" />

            {/* Live countdown */}
            <div className="absolute bottom-3 left-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#14120F]/70 backdrop-blur-sm">
              <Clock className="h-3 w-3 text-[#F59E0B]" />
              <span className="text-xs font-mono tabular-nums font-semibold text-white">
                {daysLeft > 0 ? `Starts in ${daysLeft} days` : "Happening now"}
              </span>
            </div>
          </div>

          {/* Content */}
          <div className="p-5 sm:p-6 flex flex-col justify-center">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 rounded-full bg-[#D97706]/10 text-[10px] font-semibold tracking-wide text-[#D97706]">
                Editorial Spotlight
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[#14120F]/35">
                {festival.state}
              </span>
            </div>

            <h3 className="font-display text-xl sm:text-2xl font-semibold mb-1.5" style={{ color: "#14120F" }}>
              {festival.name}
            </h3>

            <div className="flex items-center gap-3 mb-3 text-xs" style={{ color: "#14120F", opacity: 0.5 }}>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {festival.location}
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Calendar className="h-3 w-3" />
                {festival.dateLabel}
              </span>
            </div>

            <p className="text-[13px] leading-relaxed mb-5" style={{ color: "#14120F", opacity: 0.55 }}>
              {festival.tagline}
            </p>

            {/* Dual actions */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={festival.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg text-xs font-semibold border border-[#14120F]/10 hover:border-[#14120F]/20 transition-colors"
                style={{ color: "#14120F" }}
              >
                <Ticket className="h-3.5 w-3.5 text-[#D97706]" />
                {festival.bookingLabel} ↗
              </a>
              <Button
                onClick={weaveRoute}
                className="h-9 px-4 rounded-lg text-xs font-semibold gap-2"
                style={{ background: "#14120F", color: "#FAF7F2" }}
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
