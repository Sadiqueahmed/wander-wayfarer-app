/**
 * HearthGreeting — Cultural greeting banner at the top of The Community Hearth.
 * Native script typographic ribbon celebrating all 8 Northeast states.
 * Warm paper canvas (#FAF7F2), deep espresso (#14120F), ambient ember glow.
 */
import { motion } from "framer-motion";
import { Flame, Heart } from "lucide-react";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const GREETINGS = [
  { script: "নমস্কাৰ", state: "Assam" },
  { script: "Khublei", state: "Meghalaya" },
  { script: "ꯈꯨꯔꯨꯃꯖꯔꯤ", state: "Manipur" },
  { script: "བཀྲ་ཤིས་བདེ་ལེགས", state: "Sikkim / Arunachal" },
  { script: "Kene ase", state: "Nagaland" },
  { script: "Chibai", state: "Mizoram" },
];

const HearthGreeting = () => (
  <motion.section
    className="relative overflow-hidden rounded-2xl"
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.6, ease: EASE }}
    style={{
      background: "linear-gradient(135deg, hsl(var(--espresso)) 0%, hsl(var(--secondary)) 40%, hsl(var(--secondary)) 100%)",
    }}
  >
    {/* Subtle ember glow */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        background: "radial-gradient(ellipse at 20% 80%, hsl(var(--brand) / 0.12) 0%, transparent 60%), " +
          "radial-gradient(ellipse at 80% 20%, hsl(var(--brand) / 0.08) 0%, transparent 50%)",
      }}
    />

    {/* Grain texture */}
    <div
      className="absolute inset-0 opacity-[0.03] pointer-events-none"
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
      }}
    />

    <div className="relative px-6 py-8 sm:px-10 sm:py-10 text-center">
      {/* Hearth icon */}
      <motion.div
        className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-5"
        style={{ background: "hsl(var(--brand) / 0.15)" }}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.5, ease: EASE }}
      >
        <Flame className="h-6 w-6" style={{ color: "hsl(var(--primary))" }} />
      </motion.div>

      {/* Welcome message */}
      <motion.h1
        className="text-xl sm:text-2xl font-semibold tracking-tight mb-3"
        style={{ color: "hsl(var(--paper))" }}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5, ease: EASE }}
      >
        The Community Hearth
      </motion.h1>

      <motion.p
        className="text-sm sm:text-base leading-relaxed max-w-xl mx-auto mb-6"
        style={{ color: "hsl(var(--paper) / 0.65)" }}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.5, ease: EASE }}
      >
        Pull up a stool by the fire. You're never a stranger in the Northeast.
      </motion.p>

      {/* Native script greeting ribbon */}
      <motion.div
        className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55, duration: 0.6, ease: EASE }}
      >
        {GREETINGS.map((g, i) => (
          <span key={g.state} className="inline-flex items-center gap-1.5">
            <span
              className="text-sm sm:text-base font-medium"
              style={{ color: "hsl(var(--primary))" }}
            >
              {g.script}
            </span>
            {i < GREETINGS.length - 1 && (
              <span style={{ color: "hsl(var(--paper) / 0.2)" }}>•</span>
            )}
          </span>
        ))}
      </motion.div>

      {/* Warm welcome home tag */}
      <motion.div
        className="mt-5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs"
        style={{
          background: "hsl(var(--brand) / 0.1)",
          color: "hsl(var(--paper) / 0.5)",
          border: "1px solid hsl(var(--brand) / 0.15)",
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.5, ease: EASE }}
      >
        <Heart className="h-3 w-3" style={{ color: "hsl(var(--primary))" }} />
        Welcome Home
      </motion.div>
    </div>
  </motion.section>
);

export default HearthGreeting;
