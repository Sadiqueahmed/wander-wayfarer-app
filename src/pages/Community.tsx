/**
 * Community.tsx — The Community Hearth (/community)
 * Re-architected page with HearthGreeting, 4-pillar segmented tab switcher,
 * header stats, and the Northeast Scout crowdsource modal.
 *
 * Design: Warm paper canvas (#FAF7F2), deep espresso (#14120F),
 * amber-gold accents (#D97706 / #F59E0B), 100% Lucide vector icons.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import {
  Compass,
  Bike,
  Users,
  Trophy,
  Plus,
  Flame,
  Route,
  MessageCircle,
} from "lucide-react";

/* ─── Hearth Pillars ─── */
import HearthGreeting from "@/components/hearth/HearthGreeting";
import HearthExpeditionFeed from "@/components/hearth/HearthExpeditionFeed";
import HearthRidesHub from "@/components/hearth/HearthRidesHub";
import HearthExplorerMatch from "@/components/hearth/HearthExplorerMatch";
import HearthMilestones from "@/components/hearth/HearthMilestones";
import HearthScoutModal from "@/components/hearth/HearthScoutModal";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ─── Pillar definitions ─── */
type Pillar = "feed" | "rides" | "match" | "milestones";

interface PillarDef {
  key: Pillar;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
}

const PILLARS: PillarDef[] = [
  { key: "feed", label: "Expedition Feed", shortLabel: "Feed", icon: Compass },
  { key: "rides", label: "Rides & Groups", shortLabel: "Rides", icon: Bike },
  { key: "match", label: "Explorer Match", shortLabel: "Match", icon: Users },
  { key: "milestones", label: "Milestones", shortLabel: "Milestones", icon: Trophy },
];

/* ─── Header stat counters (pre-seeded) ─── */
const STATS = [
  { label: "Explorers", value: "2,340", icon: Users },
  { label: "Routes Shared", value: "847", icon: Route },
  { label: "Road Reports", value: "1,205", icon: MessageCircle },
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
      case "match":
        return <HearthExplorerMatch />;
      case "milestones":
        return <HearthMilestones />;
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#FAF7F2" }}>
      <SEO
        title="The Community Hearth — TripWeave"
        description="Pull up a stool by the fire. Share expedition stories, join group rides, find riding buddies, and earn explorer stamps across all 8 Northeast states."
      />
      <Header />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 lg:pt-28 pb-12 sm:pb-16 max-w-5xl space-y-6">
        {/* 1. Cultural Greeting Banner */}
        <HearthGreeting />

        {/* 2. Community Stats Bar */}
        <motion.div
          className="flex items-center justify-center gap-6 sm:gap-10 py-3"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5, ease: EASE }}
        >
          {STATS.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-2">
              <Icon className="h-4 w-4" style={{ color: "rgba(20, 18, 15, 0.25)" }} />
              <div className="text-center">
                <p
                  className="text-sm sm:text-base font-bold font-mono tabular-nums"
                  style={{ color: "#14120F" }}
                >
                  {value}
                </p>
                <p className="text-[10px] sm:text-xs" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
                  {label}
                </p>
              </div>
            </div>
          ))}
        </motion.div>

        {/* 3. Segmented 4-Pillar Tab Switcher */}
        <motion.div
          className="relative"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5, ease: EASE }}
        >
          <div
            className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto scrollbar-hide"
            style={{ background: "rgba(20, 18, 15, 0.04)" }}
          >
            {PILLARS.map(({ key, label, shortLabel, icon: Icon }) => {
              const isActive = activePillar === key;
              return (
                <button
                  key={key}
                  onClick={() => setActivePillar(key)}
                  className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap"
                  style={{
                    background: isActive ? "#FFFFFF" : "transparent",
                    color: isActive ? "#14120F" : "rgba(20, 18, 15, 0.45)",
                    boxShadow: isActive ? "0 1px 3px rgba(20, 18, 15, 0.08)" : "none",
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

        {/* 4. Active Pillar Content */}
        <motion.div
          key={activePillar}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          {renderPillar()}
        </motion.div>
      </main>

      {/* Northeast Scout FAB */}
      <motion.button
        onClick={() => setScoutOpen(true)}
        aria-label="Scout Report"
        className="fixed fab-offset-2 right-4 md:right-6 z-40 flex items-center gap-2 h-12 px-4 sm:px-5 rounded-full shadow-lg transition-all hover:shadow-xl"
        style={{
          background: "linear-gradient(135deg, #D97706 0%, #F59E0B 100%)",
          color: "#FFFFFF",
        }}
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.5, ease: EASE }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
      >
        <Plus className="h-4 w-4" />
        <span className="text-sm font-medium hidden sm:inline">Scout Report</span>
      </motion.button>

      {/* Scout Modal */}
      <HearthScoutModal isOpen={scoutOpen} onClose={() => setScoutOpen(false)} />

      <Footer />
    </div>
  );
};

export default Community;