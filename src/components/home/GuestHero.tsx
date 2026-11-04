import { useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, MapPin, Calendar, Users, Compass, CloudRain, Sun, CloudSnow } from "lucide-react";
import { Button } from "@/components/ui/button";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";

/* ─── Animation presets ─── */
const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.65, delay, ease: EASE } },
});

/* ─── Seasonal feasibility logic ─── */
type SeasonLevel = "optimal" | "challenging" | "extreme";

function getSeasonLevel(month: number): { level: SeasonLevel; label: string; icon: typeof Sun } {
  // Jun–Sep: Extreme monsoon; Oct–Nov, Mar–May: Optimal; Dec–Feb: Snow challenges
  if (month >= 5 && month <= 8) return { level: "extreme", label: "Extreme Monsoon Washouts", icon: CloudRain };
  if (month >= 11 || month <= 1) return { level: "challenging", label: "Challenging Snow & Cold", icon: CloudSnow };
  return { level: "optimal", label: "Dry & Optimal Conditions", icon: Sun };
}

const SEASON_STYLES: Record<SeasonLevel, { bg: string; dot: string; text: string }> = {
  optimal: { bg: "bg-emerald-500/12", dot: "bg-emerald-500", text: "text-emerald-300" },
  challenging: { bg: "bg-amber-500/12", dot: "bg-amber-500", text: "text-amber-300" },
  extreme: { bg: "bg-red-500/12", dot: "bg-red-500", text: "text-red-300" },
};

const GuestHero = () => {
  const navigate = useNavigate();
  const [destination, setDestination] = useState("");

  const handleSearch = useCallback(() => {
    const params = new URLSearchParams();
    if (destination) params.set("to", destination);
    navigate(`/plan?${params.toString()}`);
  }, [destination, navigate]);

  const season = useMemo(() => {
    const m = new Date().getMonth();
    return getSeasonLevel(m);
  }, []);
  const sStyle = SEASON_STYLES[season.level];
  const SeasonIcon = season.icon;

  return (
    <section className="relative min-h-[100vh] flex items-end overflow-hidden">
      {/* ── Authentic Himalayan motorcycle photography ── */}
      <div className="absolute inset-0">
        <img
          src="/images/biker_himalayas.jpg"
          alt="Adventure motorcycle rider on a winding Himalayan mountain road in Northeast India"
          className="w-full h-full object-cover scale-[1.02]"
          loading="eager"
          fetchPriority="high"
        />
        {/* Multi-layer depth overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14120F]/95 via-[#14120F]/45 to-[#14120F]/8" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#14120F]/55 via-transparent to-transparent" />
        {/* Warm amber wash */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#D97706]/6 via-transparent to-[#F59E0B]/4 mix-blend-overlay" />
      </div>

      {/* ── Floating ambient particles ── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[18%] left-[12%] w-1.5 h-1.5 rounded-full bg-[#D97706]/25 animate-float" style={{ animationDelay: "0s" }} />
        <div className="absolute top-[28%] right-[18%] w-1 h-1 rounded-full bg-[#F59E0B]/20 animate-float" style={{ animationDelay: "2.5s" }} />
        <div className="absolute top-[14%] right-[40%] w-1 h-1 rounded-full bg-white/15 animate-float" style={{ animationDelay: "5s" }} />
        <div className="absolute bottom-[35%] left-[35%] w-2 h-2 rounded-full bg-[#D97706]/15 animate-float-slow" />
      </div>

      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 pb-14 lg:pb-20 pt-32 w-full">
        <div className="max-w-5xl">
          {/* Eyebrow */}
          <motion.div {...fadeUp(0.15)} className="flex items-center gap-3 mb-7">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] backdrop-blur-md border border-white/[0.08] text-[10px] font-semibold tracking-[0.14em] uppercase text-white/70">
              <Compass className="h-3.5 w-3.5 text-[#D97706]" />
              Northeast India · Eight States · Permits Handled
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            {...fadeUp(0.25)}
            className="font-display text-5xl sm:text-7xl lg:text-[6.5rem] leading-[0.92] text-white mb-6"
          >
            <span className="block">Plan roads most</span>
            <span className="block mt-2">
              people{" "}
              <em
                className="not-italic font-display"
                style={{
                  background: "linear-gradient(135deg, #D97706, #F59E0B)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                never
              </em>{" "}
              take.
            </span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            {...fadeUp(0.4)}
            className="text-lg sm:text-xl text-white/55 max-w-xl leading-relaxed font-light mb-12"
          >
            Terrain-aware routing, permit detection, and verified local guides
            for every mountain road in India's last frontier.
          </motion.p>

          {/* ── Floating search card ── */}
          <motion.div
            {...fadeUp(0.55)}
            className="relative max-w-2xl rounded-2xl border border-white/[0.08] p-5 sm:p-6"
            style={{
              background: "rgba(20, 18, 15, 0.65)",
              backdropFilter: "blur(24px) saturate(1.4)",
              WebkitBackdropFilter: "blur(24px) saturate(1.4)",
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-end">
              {/* Destination autocomplete */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-white/50 tracking-wide uppercase">
                  <MapPin className="h-3 w-3" />
                  Where to?
                </label>
                <PlacesAutocomplete
                  value={destination}
                  onChange={setDestination}
                  onPlaceSelect={(p) => setDestination(p.address || destination)}
                  placeholder="Tawang, Ziro Valley, Cherrapunji…"
                />
              </div>

              {/* CTA */}
              <Button
                onClick={handleSearch}
                className="h-11 px-6 rounded-xl font-semibold text-sm gap-2 whitespace-nowrap"
                style={{
                  background: "linear-gradient(135deg, #D97706, #B45309)",
                  color: "#fff",
                  border: "none",
                }}
              >
                Explore Route
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </motion.div>

          {/* ── Expedition Feasibility & Seasonal Advisory ── */}
          <motion.div {...fadeUp(0.7)} className="mt-6 max-w-2xl">
            <div
              className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full ${sStyle.bg} backdrop-blur-sm border border-white/[0.06]`}
            >
              <span className={`relative flex h-2 w-2`}>
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${sStyle.dot} opacity-60`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${sStyle.dot}`} />
              </span>
              <SeasonIcon className={`h-3.5 w-3.5 ${sStyle.text}`} />
              <span className={`text-xs font-medium ${sStyle.text} tracking-wide`}>
                {season.label}
              </span>
              <span className="text-[10px] text-white/35 ml-1">
                · {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default GuestHero;
