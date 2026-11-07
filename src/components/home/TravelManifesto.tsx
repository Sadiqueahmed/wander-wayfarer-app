import { motion } from "framer-motion";
import { Compass, Wifi, WifiOff, Mountain, Users } from "lucide-react";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const PILLARS = [
  {
    icon: WifiOff,
    title: "Offline Survival Mode",
    description:
      "Downloadable turn-by-turn notes, emergency contacts, and gate timings cached in IndexedDB — because signal dies 30 km before the pass.",
  },
  {
    icon: Mountain,
    title: "Slow-Mountain Terrain Routing",
    description:
      "Routes that respect 15 km/h switchbacks, BRO road closures, and the 4:30 PM sunset rule. Not the fastest route — the safest one.",
  },
  {
    icon: Users,
    title: "Local Guide Empowerment",
    description:
      "0% commission direct connect to verified village hosts, tribal guides, and roadside mechanics. Tourism income stays in the hills.",
  },
];

const TravelManifesto = () => {
  return (
    <section className="relative py-20 sm:py-28 overflow-hidden">
      {/* Background — Meghalaya canyon photography */}
      <div className="absolute inset-0">
        <img
          src="/images/biker_meghalaya.jpg"
          alt="Adventure biker riding through the canyon roads of Meghalaya, Northeast India"
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-espresso/92 via-espresso/80 to-espresso/65" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/40 to-transparent" />
      </div>

      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl">
          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, ease: EASE }}
            className="mb-6"
          >
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] backdrop-blur-sm border border-white/[0.08] text-[10px] font-semibold tracking-[0.14em] uppercase text-white/60">
              <Compass className="h-3 w-3 text-primary" />
              The Overland Philosophy
            </span>
          </motion.div>

          {/* Headline */}
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className="font-display text-3xl sm:text-4xl lg:text-5xl leading-tight text-white mb-5"
          >
            Built for riders who{" "}
            <em
              className="not-italic"
              style={{
                background: "linear-gradient(135deg, hsl(var(--brand)), hsl(var(--brand)))",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              earn
            </em>{" "}
            their views.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
            className="text-base sm:text-lg text-white/45 max-w-xl leading-relaxed mb-14"
          >
            TripWeave isn't a booking engine. It's a terrain intelligence companion
            for the kind of journeys that don't show up on package tours.
          </motion.p>

          {/* 3 Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PILLARS.map((p, i) => (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: 0.15 + i * 0.1, ease: EASE }}
                className="rounded-2xl p-6 border border-white/[0.07]"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  backdropFilter: "blur(16px)",
                }}
              >
                <div
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl mb-4"
                  style={{ background: "hsl(var(--brand) / 0.12)" }}
                >
                  <p.icon className="h-5 w-5 text-primary" />
                </div>

                <h3 className="font-display text-base font-semibold text-white mb-2">
                  {p.title}
                </h3>
                <p className="text-[13px] leading-relaxed text-white/45">
                  {p.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default TravelManifesto;
