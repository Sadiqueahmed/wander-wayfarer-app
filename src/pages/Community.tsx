/**
 * Community.tsx — The Community Hearth (/community)
 * HearthGreeting, the Feed / Rides tab switcher, and the Northeast Scout crowdsource modal.
 *
 * Design: Warm paper canvas (#FAF7F2), deep espresso (#14120F),
 * amber-gold accents (#D97706 / #F59E0B), 100% Lucide vector icons.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Compass, Bike, Plus } from "lucide-react";

/* ─── Hearth Pillars ─── */
import HearthGreeting from "@/components/hearth/HearthGreeting";
import HearthExpeditionFeed from "@/components/hearth/HearthExpeditionFeed";
import HearthRidesHub from "@/components/hearth/HearthRidesHub";
import HearthScoutModal from "@/components/hearth/HearthScoutModal";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ─── Pillar definitions ─── */
type Pillar = "feed" | "rides";

interface PillarDef {
  key: Pillar;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
}

const PILLARS: PillarDef[] = [
  { key: "feed", label: "Feed", shortLabel: "Feed", icon: Compass },
  { key: "rides", label: "Rides & Groups", shortLabel: "Rides", icon: Bike },
];

const Community = () => {
  const [activePillar, setActivePillar] = useState<Pillar>("feed");
  const [scoutOpen, setScoutOpen] = useState(false);

  const renderPillar = () => {
    switch (activePillar) {
      case "feed":
        return <HearthExpeditionFeed />;
      case "rides":
        return <HearthRidesHub />;
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <SEO
        title="Community — TripWeave"
        description="Pull up a stool by the fire. Share road stories and join group rides across all 8 Northeast states."
      />
      <Header />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 lg:pt-28 pb-12 sm:pb-16 max-w-5xl space-y-6">
        {/* 1. Cultural Greeting Banner */}
        <HearthGreeting />

        {/* 2. Pillar Tab Switcher */}
        <motion.div
          className="relative"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5, ease: EASE }}
        >
          <div
            className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto scrollbar-hide"
            style={{ background: "hsl(var(--foreground) / 0.04)" }}
          >
            {PILLARS.map(({ key, label, shortLabel, icon: Icon }) => {
              const isActive = activePillar === key;
              return (
                <button
                  key={key}
                  onClick={() => setActivePillar(key)}
                  className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap"
                  style={{
                    background: isActive ? "hsl(var(--card))" : "transparent",
                    color: isActive ? "hsl(var(--foreground))" : "hsl(var(--foreground) / 0.45)",
                    boxShadow: isActive ? "0 1px 3px hsl(var(--espresso) / 0.08)" : "none",
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* 3. Active Pillar Content */}
        <motion.div
          key={activePillar}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          {renderPillar()}
        </motion.div>
      </div>

      {/* Northeast Scout FAB */}
      <motion.button
        onClick={() => setScoutOpen(true)}
        aria-label="Share a tip"
        className="fixed fab-offset-2 right-4 md:right-6 z-40 flex items-center gap-2 h-12 px-4 sm:px-5 rounded-full shadow-lg transition-all hover:shadow-xl"
        style={{
          background: "linear-gradient(135deg, hsl(var(--brand)) 0%, hsl(var(--brand)) 100%)",
          color: "#FFFFFF",
        }}
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.5, ease: EASE }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
      >
        <Plus className="h-4 w-4" />
        <span className="text-sm font-medium hidden sm:inline">Share a tip</span>
      </motion.button>

      {/* Scout Modal */}
      <HearthScoutModal isOpen={scoutOpen} onClose={() => setScoutOpen(false)} />

      <Footer />
    </div>
  );
};

export default Community;