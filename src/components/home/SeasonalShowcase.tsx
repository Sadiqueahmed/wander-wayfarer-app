import { motion } from "framer-motion";
import { Calendar, MapPin, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

/* ─── Animation ─── */
const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];
const container = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } };
const card = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/* ─── Authentic 8-State Data ─── */
interface StateWonder {
  state: string;
  tagline: string;
  highlight: string;
  bestMonths: string;
  image: string;
  gradient: string;
  badge: string;
  nativeScript: string;
  scriptPronunciation: string;
}

const STATES: StateWonder[] = [
  {
    state: "Nagaland",
    tagline: "Land of Festivals",
    highlight: "Giant blue & purple Hydrangea trails of Pfütsero & Khonoma, Dzükou Valley endemic lilies, and Hornbill festival morungs.",
    bestMonths: "Oct – Apr",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&q=80&w=600",
    gradient: "from-river/20 to-river/20",
    badge: "ILP Required",
    nativeScript: "Kene ase",
    scriptPronunciation: "How are you",
  },
  {
    state: "Arunachal Pradesh",
    tagline: "Land of the Dawn-Lit Mountains",
    highlight: "Wild pink & magenta Cosmos flower carpets fringing Ziro's Apatani paddies in autumn, Sela Pass snows, and Sangti apple orchards.",
    bestMonths: "Oct – Apr",
    image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&q=80&w=600",
    gradient: "from-clay/20 to-clay/20",
    badge: "ILP Required",
    nativeScript: "བཀྲ་ཤིས་བདེ་ལེགས",
    scriptPronunciation: "Tashi Delek",
  },
  {
    state: "Manipur",
    tagline: "Jewel of India",
    highlight: "The ancient floating circular Phumdis of Loktak Lake — world's only floating national park — and rare Shirui Lilies of Ukhrul.",
    bestMonths: "Oct – Mar",
    image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&q=80&w=600",
    gradient: "from-safe/20 to-river/20",
    badge: "ILP Required",
    nativeScript: "ꯈꯨꯔꯨꯃꯖꯔꯤ",
    scriptPronunciation: "Khurumjari",
  },
  {
    state: "Meghalaya",
    tagline: "Abode of Clouds",
    highlight: "Autumn Himalayan Cherry Blossoms in Shillong, the transparent glass-water of Dawki, and double-decker living root bridges.",
    bestMonths: "Oct – May",
    image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&q=80&w=600",
    gradient: "from-river/20 to-river/20",
    badge: "Free Entry",
    nativeScript: "Khublei",
    scriptPronunciation: "Blessings",
  },
  {
    state: "Sikkim",
    tagline: "Hidden Kingdom",
    highlight: "Yumthang Rhododendron Valley of Flowers and Gurudongmar glacial lake at 17,800 ft amidst prayer flags.",
    bestMonths: "Mar – Jun, Oct – Dec",
    image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=600",
    gradient: "from-brand/20 to-brand/20",
    badge: "PAP Required",
    nativeScript: "བཀྲ་ཤིས་བདེ་ལེགས",
    scriptPronunciation: "Tashi Delek",
  },
  {
    state: "Assam",
    tagline: "Gateway to the Northeast",
    highlight: "Golden sunset sandbars of Majuli Island — world's largest river island — and the wild one-horned rhino marshes of Kaziranga.",
    bestMonths: "Nov – Apr",
    image: "https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?auto=format&fit=crop&q=80&w=600",
    gradient: "from-safe/20 to-safe/20",
    badge: "Free Entry",
    nativeScript: "নমস্কাৰ",
    scriptPronunciation: "Nomoskar",
  },
  {
    state: "Mizoram",
    tagline: "Land of the Blue Mountain",
    highlight: "The rolling misty ridges and orchid cliffs of Phawngpui (Blue Mountain) — Mizoram's highest peak at 2,157 m.",
    bestMonths: "Oct – Mar",
    image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&q=80&w=600",
    gradient: "from-river/20 to-espresso/20",
    badge: "ILP Required",
    nativeScript: "Chibai",
    scriptPronunciation: "Greetings",
  },
  {
    state: "Tripura",
    tagline: "Land of Fourteen Gods",
    highlight: "The floating water palace of Neermahal on Rudrasagar Lake — India's largest lake palace, lit golden at sunset.",
    bestMonths: "Sep – Mar",
    image: "https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&q=80&w=600",
    gradient: "from-river/20 to-river/20",
    badge: "Free Entry",
    nativeScript: "খুলুমখা",
    scriptPronunciation: "Khulumkha",
  },
];

const PERMIT_COLORS: Record<string, string> = {
  "ILP Required": "bg-brand/15 text-primary border-brand/20",
  "PAP Required": "bg-river/15 text-river border-river/20",
  "Free Entry": "bg-safe/15 text-safe border-safe/20",
};

const SeasonalShowcase = () => {
  const navigate = useNavigate();

  return (
    <section className="py-20 sm:py-28 px-4" style={{ background: "hsl(var(--background))" }}>
      <div className="max-w-7xl mx-auto">
        {/* Section header */}
        <motion.div
          className="text-center mb-14"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary/5 text-[10px] font-semibold tracking-[0.16em] uppercase text-foreground/50 mb-4">
            <Compass className="h-3 w-3" />
            Eight States · Infinite Wonders
          </span>
          <h2
            className="font-display text-3xl sm:text-4xl lg:text-5xl leading-tight mb-4"
            style={{ color: "hsl(var(--foreground))" }}
          >
            Seasonal Wonders of the Northeast
          </h2>
          <p className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
            Each state holds a distinct landscape that blooms in its own season — timed right,
            every journey becomes a once-in-a-lifetime encounter.
          </p>
        </motion.div>

        {/* 8-State grid */}
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          variants={container}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
        >
          {STATES.map((s) => (
            <motion.div
              key={s.state}
              variants={card}
              className="group relative rounded-2xl overflow-hidden border border-foreground/[0.06] cursor-pointer"
              style={{ background: "hsl(var(--card))" }}
              onClick={() => navigate(`/northeast`)}
            >
              {/* Image */}
              <div className="relative h-44 overflow-hidden">
                <img
                  src={s.image}
                  alt={`${s.state} — ${s.tagline}`}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div className={`absolute inset-0 bg-gradient-to-t ${s.gradient}`} />

                {/* Permit badge */}
                <span
                  className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide border ${PERMIT_COLORS[s.badge]}`}
                >
                  {s.badge}
                </span>
              </div>

              {/* Content */}
              <div className="p-4 space-y-2.5">
                <div>
                  <h3 className="font-display text-lg font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {s.state}
                  </h3>
                  <p className="text-xs font-medium" style={{ color: "hsl(var(--brand))" }}>
                    {s.tagline}
                  </p>
                </div>

                <p className="text-[13px] leading-relaxed" style={{ color: "hsl(var(--foreground))", opacity: 0.55 }}>
                  {s.highlight}
                </p>

                {/* Best months */}
                <div className="flex items-center gap-1.5 pt-1">
                  <Calendar className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--brand))" }} />
                  <span
                    className="text-xs font-mono tabular-nums font-medium"
                    style={{ color: "hsl(var(--foreground))", opacity: 0.65 }}
                  >
                    {s.bestMonths}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Best Months Matrix Summary */}
        <motion.div
          className="mt-14 rounded-2xl border border-foreground/[0.06] overflow-hidden"
          style={{ background: "hsl(var(--card))" }}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
        >
          <div className="px-5 py-4 border-b border-foreground/[0.06]">
            <h3 className="font-display text-sm font-semibold tracking-wide" style={{ color: "hsl(var(--foreground))" }}>
              State Seasonality & Best Travel Windows
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-foreground/[0.05]" style={{ color: "hsl(var(--foreground))", opacity: 0.45 }}>
                  <th className="px-5 py-3 font-medium">State</th>
                  <th className="px-5 py-3 font-medium">Highlight</th>
                  <th className="px-5 py-3 font-medium whitespace-nowrap">Best Months</th>
                  <th className="px-5 py-3 font-medium">Permit</th>
                </tr>
              </thead>
              <tbody>
                {STATES.map((s) => (
                  <tr key={s.state} className="border-b border-foreground/[0.03] last:border-0 hover:bg-secondary/[0.015] transition-colors">
                    <td className="px-5 py-3 font-semibold whitespace-nowrap" style={{ color: "hsl(var(--foreground))" }}>
                      {s.state}
                    </td>
                    <td className="px-5 py-3 max-w-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.6 }}>
                      {s.tagline}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums whitespace-nowrap" style={{ color: "hsl(var(--brand))" }}>
                      {s.bestMonths}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${PERMIT_COLORS[s.badge]}`}>
                        {s.badge}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div
          className="text-center mt-10"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3, ease: EASE }}
        >
          <Button
            onClick={() => navigate("/northeast")}
            className="h-12 px-8 rounded-xl font-semibold gap-2 text-sm"
            style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
          >
            <MapPin className="h-4 w-4" />
            Explore All 8 States
          </Button>
        </motion.div>
      </div>
    </section>
  );
};

export default SeasonalShowcase;
