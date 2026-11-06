/**
 * HearthMilestones — Pillar 4: Milestones & Leaderboard
 * Northeast explorer stamps, community badges, verified route contributions,
 * and an editorial leaderboard with native script cultural seals.
 * Warm paper canvas (#FAF7F2), espresso (#14120F), amber-gold accents.
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Award,
  Trophy,
  Mountain,
  MapPin,
  Star,
  Route,
  Shield,
  Compass,
  Flame,
  Crown,
  ChevronRight,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ─── Northeast Explorer Stamps ─── */
interface ExplorerStamp {
  id: string;
  state: string;
  nativeScript: string;
  checkpoint: string;
  icon: React.ElementType;
  color: string;
  isEarned: boolean;
}

const EXPLORER_STAMPS: ExplorerStamp[] = [
  { id: "stamp-ar", state: "Arunachal Pradesh", nativeScript: "བཀྲ་ཤིས་བདེ་ལེགས", checkpoint: "Sela Pass Climber", icon: Mountain, color: "#1D4ED8", isEarned: true },
  { id: "stamp-na", state: "Nagaland", nativeScript: "Hornbill", checkpoint: "Hornbill Pilgrim", icon: Award, color: "#DC2626", isEarned: true },
  { id: "stamp-mn", state: "Manipur", nativeScript: "ꯂꯣꯛꯇꯥꯛ", checkpoint: "Loktak Explorer", icon: Compass, color: "#7C3AED", isEarned: false },
  { id: "stamp-ml", state: "Meghalaya", nativeScript: "Khublei", checkpoint: "Root Bridge Walker", icon: Route, color: "#059669", isEarned: true },
  { id: "stamp-sk", state: "Sikkim", nativeScript: "བཀྲ་ཤིས", checkpoint: "Gurudongmar Witness", icon: Star, color: "#0891B2", isEarned: false },
  { id: "stamp-as", state: "Assam", nativeScript: "মাজুলী", checkpoint: "Majuli Explorer", icon: MapPin, color: "#EA580C", isEarned: true },
  { id: "stamp-mz", state: "Mizoram", nativeScript: "Chibai", checkpoint: "Blue Mountain Rider", icon: Mountain, color: "#2563EB", isEarned: false },
  { id: "stamp-tr", state: "Tripura", nativeScript: "নীরমহল", checkpoint: "Neermahal Voyager", icon: Shield, color: "#9333EA", isEarned: false },
];

/* ─── Community Badges ─── */
interface CommunityBadge {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  color: string;
  requirement: string;
  isEarned: boolean;
  progress: number; // 0-100
}

const COMMUNITY_BADGES: CommunityBadge[] = [
  { id: "badge-1", name: "Road Intel Scout", description: "Shared 10+ verified road condition reports", icon: Shield, color: "#D97706", requirement: "10 road reports", isEarned: true, progress: 100 },
  { id: "badge-2", name: "Convoy Leader", description: "Led 3+ group rides with convoy codes", icon: Crown, color: "#EA580C", requirement: "3 group rides led", isEarned: false, progress: 67 },
  { id: "badge-3", name: "Homestay Pioneer", description: "Listed 5+ verified remote homestays", icon: Flame, color: "#059669", requirement: "5 homestays listed", isEarned: false, progress: 40 },
  { id: "badge-4", name: "Pass Collector", description: "Crossed 5+ mountain passes above 10,000 ft", icon: Mountain, color: "#1D4ED8", requirement: "5 high passes", isEarned: true, progress: 100 },
  { id: "badge-5", name: "Community Hearth Keeper", description: "100+ helpful reactions on expedition logs", icon: Star, color: "#7C3AED", requirement: "100 helpful reactions", isEarned: false, progress: 58 },
];

/* ─── Pre-seeded leaderboard ─── */
interface LeaderEntry {
  rank: number;
  name: string;
  location: string;
  points: number;
  stamps: number;
  badges: number;
  routesShared: number;
}

const LEADERBOARD: LeaderEntry[] = [
  { rank: 1, name: "Bikram Lepcha", location: "Gangtok, Sikkim", points: 4850, stamps: 6, badges: 8, routesShared: 23 },
  { rank: 2, name: "Ranjan Baruah", location: "Guwahati, Assam", points: 4120, stamps: 5, badges: 7, routesShared: 19 },
  { rank: 3, name: "Meghna Dhar", location: "Shillong, Meghalaya", points: 3680, stamps: 5, badges: 6, routesShared: 15 },
  { rank: 4, name: "Thangjam Thoibi", location: "Imphal, Manipur", points: 2940, stamps: 4, badges: 5, routesShared: 11 },
  { rank: 5, name: "Aman Thapar", location: "Delhi", points: 2510, stamps: 3, badges: 4, routesShared: 8 },
];

type SubView = "passport" | "badges" | "leaderboard";

const HearthMilestones = () => {
  const [activeView, setActiveView] = useState<SubView>("passport");

  const earnedStamps = EXPLORER_STAMPS.filter((s) => s.isEarned).length;
  const totalStamps = EXPLORER_STAMPS.length;
  const earnedBadges = COMMUNITY_BADGES.filter((b) => b.isEarned).length;

  return (
    <div className="space-y-6">
      {/* Sub-view toggle */}
      <div className="flex gap-2">
        {(
          [
            { key: "passport" as const, label: "Explorer Passport", icon: Compass },
            { key: "badges" as const, label: "Badges", icon: Award },
            { key: "leaderboard" as const, label: "Leaderboard", icon: Trophy },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveView(key)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all"
            style={{
              background: activeView === key ? "#14120F" : "transparent",
              color: activeView === key ? "#FAF7F2" : "#14120F",
              border: activeView === key ? "1px solid #14120F" : "1px solid rgba(20, 18, 15, 0.12)",
            }}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ─── Explorer Passport ─── */}
        {activeView === "passport" && (
          <motion.div
            key="passport"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="space-y-5"
          >
            {/* Passport header */}
            <div
              className="rounded-xl p-5 text-center"
              style={{ background: "linear-gradient(135deg, #14120F 0%, #292524 100%)" }}
            >
              <div
                className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-3"
                style={{ background: "rgba(217, 119, 6, 0.15)" }}
              >
                <Compass className="h-6 w-6" style={{ color: "#F59E0B" }} />
              </div>
              <h3 className="text-lg font-semibold" style={{ color: "#FAF7F2" }}>
                Northeast Explorer Passport
              </h3>
              <p className="text-xs mt-1" style={{ color: "rgba(250, 247, 242, 0.5)" }}>
                Light up all 8 states to unlock the Northeast Pathfinder title
              </p>
              <div className="flex items-center justify-center gap-3 mt-4">
                <span
                  className="text-2xl font-bold font-mono tabular-nums"
                  style={{ color: "#F59E0B" }}
                >
                  {earnedStamps}
                </span>
                <span className="text-sm" style={{ color: "rgba(250, 247, 242, 0.4)" }}>
                  / {totalStamps} states explored
                </span>
              </div>
              {/* Progress bar */}
              <div className="mt-3 mx-auto max-w-xs">
                <div className="h-1.5 rounded-full" style={{ background: "rgba(250, 247, 242, 0.1)" }}>
                  <motion.div
                    className="h-1.5 rounded-full"
                    style={{ background: "linear-gradient(90deg, #D97706, #F59E0B)" }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(earnedStamps / totalStamps) * 100}%` }}
                    transition={{ delay: 0.3, duration: 0.8, ease: EASE }}
                  />
                </div>
              </div>
            </div>

            {/* Stamp grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {EXPLORER_STAMPS.map((stamp, i) => {
                const Icon = stamp.icon;
                return (
                  <motion.div
                    key={stamp.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 + i * 0.05, duration: 0.4, ease: EASE }}
                    className="rounded-xl border p-4 text-center transition-shadow"
                    style={{
                      background: stamp.isEarned ? "#FFFFFF" : "rgba(20, 18, 15, 0.02)",
                      borderColor: stamp.isEarned ? `${stamp.color}30` : "rgba(20, 18, 15, 0.06)",
                      opacity: stamp.isEarned ? 1 : 0.5,
                    }}
                  >
                    <div
                      className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center"
                      style={{
                        background: stamp.isEarned ? `${stamp.color}15` : "rgba(20, 18, 15, 0.04)",
                      }}
                    >
                      <Icon
                        className="h-5 w-5"
                        style={{ color: stamp.isEarned ? stamp.color : "rgba(20, 18, 15, 0.2)" }}
                      />
                    </div>
                    <p
                      className="text-lg font-medium leading-tight mb-1"
                      style={{ color: stamp.isEarned ? stamp.color : "rgba(20, 18, 15, 0.25)" }}
                    >
                      {stamp.nativeScript}
                    </p>
                    <p
                      className="text-[10px] font-medium"
                      style={{ color: stamp.isEarned ? "#14120F" : "rgba(20, 18, 15, 0.3)" }}
                    >
                      {stamp.state}
                    </p>
                    <p
                      className="text-[9px] mt-0.5"
                      style={{ color: stamp.isEarned ? "rgba(20, 18, 15, 0.5)" : "rgba(20, 18, 15, 0.2)" }}
                    >
                      {stamp.checkpoint}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* ─── Badges ─── */}
        {activeView === "badges" && (
          <motion.div
            key="badges"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="space-y-4"
          >
            {/* Summary */}
            <div
              className="rounded-xl px-5 py-4 flex items-center justify-between"
              style={{ background: "rgba(217, 119, 6, 0.06)", border: "1px solid rgba(217, 119, 6, 0.12)" }}
            >
              <div>
                <p className="text-sm font-medium" style={{ color: "#14120F" }}>
                  Badges Earned
                </p>
                <p className="text-xs" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                  Keep contributing to unlock more
                </p>
              </div>
              <span className="text-2xl font-bold font-mono tabular-nums" style={{ color: "#D97706" }}>
                {earnedBadges}/{COMMUNITY_BADGES.length}
              </span>
            </div>

            {/* Badge list */}
            {COMMUNITY_BADGES.map((badge, i) => {
              const Icon = badge.icon;
              return (
                <motion.div
                  key={badge.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06, duration: 0.4, ease: EASE }}
                  className="rounded-xl border p-5 transition-shadow hover:shadow-md"
                  style={{
                    background: "#FFFFFF",
                    borderColor: badge.isEarned ? `${badge.color}30` : "rgba(20, 18, 15, 0.08)",
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: `${badge.color}15` }}
                    >
                      <Icon className="h-5 w-5" style={{ color: badge.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm" style={{ color: "#14120F" }}>
                          {badge.name}
                        </h4>
                        {badge.isEarned && (
                          <Badge
                            className="text-[9px] px-1.5 py-0"
                            style={{ background: `${badge.color}15`, color: badge.color, border: "none" }}
                          >
                            Earned
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: "rgba(20, 18, 15, 0.55)" }}>
                        {badge.description}
                      </p>

                      {/* Progress bar */}
                      {!badge.isEarned && (
                        <div className="mt-2.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full" style={{ background: "rgba(20, 18, 15, 0.06)" }}>
                            <motion.div
                              className="h-1.5 rounded-full"
                              style={{ background: badge.color }}
                              initial={{ width: 0 }}
                              animate={{ width: `${badge.progress}%` }}
                              transition={{ delay: 0.3 + i * 0.05, duration: 0.6, ease: EASE }}
                            />
                          </div>
                          <span
                            className="text-[10px] font-mono tabular-nums shrink-0"
                            style={{ color: "rgba(20, 18, 15, 0.4)" }}
                          >
                            {badge.progress}%
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* ─── Leaderboard ─── */}
        {activeView === "leaderboard" && (
          <motion.div
            key="leaderboard"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="space-y-4"
          >
            {/* Podium */}
            <div
              className="rounded-xl p-5 text-center"
              style={{ background: "linear-gradient(135deg, #14120F 0%, #292524 100%)" }}
            >
              <Trophy className="h-8 w-8 mx-auto mb-2" style={{ color: "#F59E0B" }} />
              <h3 className="text-lg font-semibold" style={{ color: "#FAF7F2" }}>
                Top Northeast Contributors
              </h3>
              <p className="text-xs mt-1" style={{ color: "rgba(250, 247, 242, 0.5)" }}>
                Ranked by route shares, road intel, and explorer stamps
              </p>
            </div>

            {/* Entries */}
            {LEADERBOARD.map((entry, i) => {
              const isTop3 = entry.rank <= 3;
              const rankColors = ["#D97706", "#6B7280", "#B45309"];
              return (
                <motion.div
                  key={entry.rank}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08, duration: 0.4, ease: EASE }}
                  className="rounded-xl border p-4 flex items-center gap-4 transition-shadow hover:shadow-md"
                  style={{
                    background: "#FFFFFF",
                    borderColor: isTop3 ? `${rankColors[entry.rank - 1]}20` : "rgba(20, 18, 15, 0.08)",
                  }}
                >
                  {/* Rank */}
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold font-mono tabular-nums shrink-0"
                    style={{
                      background: isTop3 ? `${rankColors[entry.rank - 1]}12` : "rgba(20, 18, 15, 0.04)",
                      color: isTop3 ? rankColors[entry.rank - 1] : "rgba(20, 18, 15, 0.3)",
                    }}
                  >
                    #{entry.rank}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm" style={{ color: "#14120F" }}>
                      {entry.name}
                    </p>
                    <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: "rgba(20, 18, 15, 0.45)" }}>
                      <MapPin className="h-3 w-3" />
                      {entry.location}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-[10px]" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
                        {entry.stamps} stamps
                      </span>
                      <span className="text-[10px]" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
                        {entry.badges} badges
                      </span>
                      <span className="text-[10px]" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
                        {entry.routesShared} routes
                      </span>
                    </div>
                  </div>

                  {/* Points */}
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold font-mono tabular-nums" style={{ color: "#D97706" }}>
                      {entry.points.toLocaleString()}
                    </p>
                    <p className="text-[10px]" style={{ color: "rgba(20, 18, 15, 0.35)" }}>
                      points
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HearthMilestones;
