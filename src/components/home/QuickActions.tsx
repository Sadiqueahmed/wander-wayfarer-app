import { motion } from "framer-motion";
import { EARTH } from "@/lib/palette";
import { Sparkles, Compass, Tent, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const ACTIONS = [
  {
    icon: Sparkles,
    label: "AI Itinerary Generator",
    description: "Get a smart day-by-day route in seconds",
    href: "/plan",
    accent: EARTH.amber,
  },
  {
    icon: Compass,
    label: "Northeast 8-State Explorer",
    description: "Cultural maps, pit stops & hidden gems",
    href: "/northeast",
    accent: EARTH.forest,
  },
  {
    icon: Tent,
    label: "Stays & Camps",
    description: "Homestays, camps & guesthouses",
    href: "/stays",
    accent: EARTH.river,
  },
  {
    icon: Users,
    label: "Verified Local Guides",
    description: "0% commission direct connect",
    href: "/guides",
    accent: EARTH.clay,
  },
];

const QuickActions = () => {
  const navigate = useNavigate();

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2, ease: EASE }}
    >
      <h3
        className="text-xs font-semibold tracking-[0.12em] uppercase mb-3"
        style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}
      >
        Quick Actions
      </h3>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {ACTIONS.map((a) => (
          <motion.button
            key={a.label}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate(a.href)}
            className="group rounded-xl border border-foreground/[0.06] p-4 text-left hover:border-foreground/[0.12] transition-colors"
            style={{ background: "hsl(var(--card))" }}
          >
            <div
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg mb-3 transition-transform group-hover:scale-105"
              style={{ background: `${a.accent}12` }}
            >
              <a.icon className="h-4 w-4" style={{ color: a.accent }} />
            </div>
            <p className="text-sm font-semibold mb-0.5" style={{ color: "hsl(var(--foreground))" }}>
              {a.label}
            </p>
            <p className="text-[11px] leading-snug" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
              {a.description}
            </p>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
};

export default QuickActions;
