import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, MapPin, Calendar, Users, Sparkles } from "lucide-react";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";
import { motion } from "framer-motion";

const HERO_IMAGE = "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&q=80&w=2000";

const Hero = () => {
  const [searchData, setSearchData] = useState({
    from: "",
    to: "",
    startDate: "",
    travelers: "2",
  });

  const handleInputChange = useCallback((field: string, value: string) => {
    setSearchData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const navigate = useNavigate();

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (searchData.from) params.set("from", searchData.from);
    if (searchData.to) params.set("to", searchData.to);
    if (searchData.startDate) params.set("date", searchData.startDate);
    if (searchData.travelers) params.set("travelers", searchData.travelers);
    navigate(`/plan?${params.toString()}`);
  };

  return (
    <section className="relative min-h-[100vh] flex items-end overflow-hidden">
      {/* Background image with parallax feel */}
      <div className="absolute inset-0">
        <img
          src={HERO_IMAGE}
          alt="Mountain peaks above clouds in Northeast India"
          className="w-full h-full object-cover scale-105"
          loading="eager"
        />
        {/* Multi-layer gradient overlays for depth */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/5" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent" />
        {/* Warm color wash for dopamine */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/5 mix-blend-overlay" />
      </div>

      {/* Floating decorative particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[20%] left-[15%] w-2 h-2 rounded-full bg-primary/30 animate-float" style={{ animationDelay: '0s' }} />
        <div className="absolute top-[30%] right-[20%] w-1.5 h-1.5 rounded-full bg-accent/30 animate-float" style={{ animationDelay: '2s' }} />
        <div className="absolute top-[15%] right-[35%] w-1 h-1 rounded-full bg-white/20 animate-float" style={{ animationDelay: '4s' }} />
        <div className="absolute bottom-[40%] left-[40%] w-2.5 h-2.5 rounded-full bg-primary/20 animate-float-slow" />
      </div>

      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20 pt-32 w-full">
        <div className="max-w-5xl">
          {/* Eyebrow badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex items-center gap-3 mb-8"
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-subtle text-xs font-semibold tracking-[0.12em] uppercase text-white/80">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Northeast India · Eight States · Permits Handled
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="font-display text-5xl sm:text-7xl lg:text-[6.5rem] leading-[0.92] text-white mb-7"
          >
            <span className="block">Plan roads most</span>
            <span className="block mt-2">
              people <em className="text-gradient-warm" style={{ WebkitTextFillColor: 'transparent' }}>never</em> take.
            </span>
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="text-lg sm:text-xl text-white/65 max-w-xl leading-relaxed font-light mb-14"
          >
            AI-powered trip intelligence for Northeast India — terrain-aware routing,
            permit detection, and verified local guides for every mountain road.
          </motion.p>

          {/* Search Card — Glass morphism */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.6 }}
            className="glass-card rounded-3xl p-6 sm:p-7 max-w-3xl bg-white/[0.92] backdrop-blur-xl"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearch();
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 text-primary" /> From
                  </label>
                  <PlacesAutocomplete
                    value={searchData.from}
                    onChange={(v) => handleInputChange("from", v)}
                    onPlaceSelect={(place) => handleInputChange("from", place.address)}
                    placeholder="Delhi, Kolkata..."
                    className="h-12 border-neutral-200/60 rounded-xl bg-neutral-50/50 focus:bg-white transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 text-primary" /> To
                  </label>
                  <PlacesAutocomplete
                    value={searchData.to}
                    onChange={(v) => handleInputChange("to", v)}
                    onPlaceSelect={(place) => handleInputChange("to", place.address)}
                    placeholder="Tawang, Ziro..."
                    className="h-12 border-neutral-200/60 rounded-xl bg-neutral-50/50 focus:bg-white transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Calendar className="h-3 w-3 text-primary" /> Departure
                  </label>
                  <Input
                    type="date"
                    value={searchData.startDate}
                    onChange={(e) => handleInputChange("startDate", e.target.value)}
                    className="h-12 border-neutral-200/60 rounded-xl bg-neutral-50/50 focus:bg-white transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Users className="h-3 w-3 text-primary" /> Travellers
                  </label>
                  <select
                    value={searchData.travelers}
                    onChange={(e) => handleInputChange("travelers", e.target.value)}
                    className="h-12 w-full rounded-xl border border-neutral-200/60 bg-neutral-50/50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:bg-white transition-all"
                  >
                    {["1", "2", "3", "4", "5+"].map((v) => (
                      <option key={v} value={v}>
                        {v} {v === "1" ? "Person" : "People"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-13 mt-5 text-sm font-semibold rounded-2xl bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground hover:shadow-glow-lg transition-all duration-400 btn-shimmer"
              >
                Plan your journey
                <ArrowRight className="h-4 w-4 ml-2 transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
            </form>
          </motion.div>

          {/* Stats row */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="flex items-center gap-8 sm:gap-14 mt-12"
          >
            {[
              { value: "8", label: "States covered" },
              { value: "50K+", label: "Travellers" },
              { value: "24/7", label: "AI assistance" },
            ].map((stat, index) => (
              <div key={stat.label} className="flex items-center gap-3">
                {index > 0 && <div className="w-px h-8 bg-white/15 mr-3" />}
                <div>
                  <span className="block text-3xl sm:text-4xl font-display text-white leading-none">{stat.value}</span>
                  <span className="block text-xs sm:text-sm font-medium text-white/50 mt-1">{stat.label}</span>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Bottom gradient fade into next section */}
      <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-background to-transparent z-20 pointer-events-none" />
    </section>
  );
};

export default Hero;
