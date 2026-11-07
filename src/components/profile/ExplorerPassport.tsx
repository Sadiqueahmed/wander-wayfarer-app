/**
 * ExplorerPassport.tsx — Northeast 8-State Explorer Passport
 * Tactile stamp book lighting up the 8 Northeast states with authentic native script-inked
 * checkpoint stamps, elevation telemetry, and route lore.
 *
 * Design: Warm paper canvas (#FAF7F2), deep espresso (#14120F), amber-gold accents (#D97706),
 * tabular typography (font-mono tabular-nums), native typographic seals.
 */

import { useState } from "react";
import { EARTH } from "@/lib/palette";
import { motion, AnimatePresence } from "framer-motion";
import {
  Award,
  Mountain,
  Compass,
  MapPin,
  Star,
  Shield,
  Route,
  CheckCircle2,
  Lock,
  Calendar,
  ChevronRight,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

export interface PassportStamp {
  id: string;
  state: string;
  nativeScript: string;
  checkpoint: string;
  elevationFt: number;
  coordinates: string;
  icon: React.ElementType;
  color: string;
  description: string;
  lore: string;
}

export const PASSPORT_STAMPS: PassportStamp[] = [
  {
    id: "stamp-ar",
    state: "Arunachal Pradesh",
    nativeScript: "བཀྲ་ཤིས་བདེ་ལེགས",
    checkpoint: "Sela Pass Climber",
    elevationFt: 13700,
    coordinates: "27.5054° N, 92.1036° E",
    icon: Mountain,
    color: EARTH.river,
    description: "Crossed the high alpine pass of Sela Lake under sub-zero mist.",
    lore: "Guarded by twin high-altitude lakes sacred to Tibetan Buddhists, Sela marks the legendary threshold into the Tawang Monpa realm.",
  },
  {
    id: "stamp-na",
    state: "Nagaland",
    nativeScript: "Hornbill",
    checkpoint: "Hornbill Pilgrim",
    elevationFt: 4800,
    coordinates: "25.6022° N, 94.1167° E",
    icon: Award,
    color: "hsl(var(--danger))",
    description: "Attended the Festival of Festivals at Kisama Heritage Village.",
    lore: "Celebrates the 17 indigenous tribes of Nagaland with roaring log drums, morung campfires, and the warrior king's song.",
  },
  {
    id: "stamp-mn",
    state: "Manipur",
    nativeScript: "ꯂꯣꯛꯇꯥꯛ",
    checkpoint: "Loktak Explorer",
    elevationFt: 2520,
    coordinates: "24.5519° N, 93.8122° E",
    icon: Compass,
    color: EARTH.plum,
    description: "Cycled the perimeter of the world's only floating national park.",
    lore: "Home to ancient circular floating biomass islands (Phumdis) and the endangered dancing Sangai brow-antlered deer.",
  },
  {
    id: "stamp-ml",
    state: "Meghalaya",
    nativeScript: "Khublei",
    checkpoint: "Root Bridge Walker",
    elevationFt: 3100,
    coordinates: "25.2458° N, 91.6705° E",
    icon: Route,
    color: "hsl(var(--safe))",
    description: "Descended the 3,500 stone steps to Nongriat Double Decker bridge.",
    lore: "Engineered over centuries by Khasi village elders weaving living Ficus elastica aerial roots across roaring monsoon ravines.",
  },
  {
    id: "stamp-sk",
    state: "Sikkim",
    nativeScript: "བཀྲ་ཤིས",
    checkpoint: "Gurudongmar Witness",
    elevationFt: 17800,
    coordinates: "28.0258° N, 88.7097° E",
    icon: Star,
    color: EARTH.slate,
    description: "Reached the sacred glacial lake near the Tibetan Plateau.",
    lore: "Blessed by Guru Padmasambhava so that a portion of the water never freezes even in brutal sub-zero winter blizzards.",
  },
  {
    id: "stamp-as",
    state: "Assam",
    nativeScript: "মাজুলী",
    checkpoint: "Majuli Explorer",
    elevationFt: 280,
    coordinates: "26.9632° N, 94.2541° E",
    icon: MapPin,
    color: EARTH.clay,
    description: "Crossed the Brahmaputra ferry with bike to the world's river island.",
    lore: "The spiritual cradle of Neo-Vaishnavite culture, traditional mask-making, and pottery shaped by hand without potter wheels.",
  },
  {
    id: "stamp-mz",
    state: "Mizoram",
    nativeScript: "Chibai",
    checkpoint: "Blue Mountain Rider",
    elevationFt: 7100,
    coordinates: "22.6319° N, 93.0361° E",
    icon: Mountain,
    color: EARTH.river,
    description: "Traversed the misty mountain ridges toward Phawngpui peak.",
    lore: "Revered as the abode of the gods, draped with wild mountain rhododendrons and cliffs overlooking rolling Myanmar valleys.",
  },
  {
    id: "stamp-tr",
    state: "Tripura",
    nativeScript: "নীরমহল",
    checkpoint: "Neermahal Voyager",
    elevationFt: 85,
    coordinates: "23.4983° N, 91.3197° E",
    icon: Shield,
    color: EARTH.plum,
    description: "Sailed the Rudrasagar lake waters to the water fortress.",
    lore: "Built by Maharaja Bir Bikram Kishore Manikya as an aquatic palace blending Hindu and Islamic architectural mastery.",
  },
];

interface ExplorerPassportProps {
  onPlanRoute?: (checkpoint: string) => void;
  /** Stamp id → date earned. Empty until real stamps are wired up (P8.2). */
  earned?: Record<string, string>;
}

/** A stamp as shown: the static definition plus whether this user has earned it. */
type StampView = PassportStamp & { isEarned: boolean; earnedDate?: string };

export const ExplorerPassport = ({ onPlanRoute, earned = {} }: ExplorerPassportProps) => {
  const [selectedStamp, setSelectedStamp] = useState<StampView | null>(null);

  const stamps: StampView[] = PASSPORT_STAMPS.map((s) => ({
    ...s,
    isEarned: s.id in earned,
    earnedDate: earned[s.id],
  }));
  const earnedCount = stamps.filter((s) => s.isEarned).length;
  const progressPercent = Math.round((earnedCount / stamps.length) * 100);

  return (
    <div className="space-y-6">
      {/* ─── Passport Cover Header ─── */}
      <div
        className="rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl"
        style={{
          background: "linear-gradient(135deg, hsl(var(--secondary)) 0%, hsl(var(--espresso)) 50%, hsl(var(--secondary)) 100%)",
          border: "1px solid hsl(var(--brand) / 0.35)",
        }}
      >
        {/* Subtle Gold Foil Accent Ribbon */}
        <div
          className="absolute -right-16 -top-16 w-48 h-48 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ background: "hsl(var(--brand))" }}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono tracking-widest uppercase text-primary font-bold">
                Your 8-state passport
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand/10 text-primary font-mono border border-brand/20">
                8 STATES CIRCUIT
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight font-serif text-white">
              Northeast Explorer Passport
            </h3>
            <p className="text-xs text-muted-foreground max-w-xl">
              One stamp for each Northeast state. Stamps for completed trips are on the way; for now, tap a state to read about it and plan a route there.
            </p>
          </div>

          {/* Stamped Progress Pill */}
          <div className="p-3 sm:p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md shrink-0 flex items-center gap-4">
            <div>
              <p className="text-[10px] font-mono uppercase text-muted-foreground tracking-wider">Stamps earned</p>
              <p className="text-xl font-bold font-mono tabular-nums text-primary">
                {earnedCount} <span className="text-xs text-muted-foreground font-normal">/ {stamps.length} States</span>
              </p>
            </div>
            <div className="w-12 h-12 rounded-full border-2 border-brand/40 flex items-center justify-center font-mono font-bold text-xs text-white">
              {progressPercent}%
            </div>
          </div>
        </div>

        {/* State Circuit Progress Bar */}
        <div className="mt-6 pt-4 border-t border-white/10">
          <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: "linear-gradient(90deg, hsl(var(--brand)), hsl(var(--brand)))" }}
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.8, ease: EASE }}
            />
          </div>
        </div>
      </div>

      {/* ─── The 8-State Stamp Grid ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stamps.map((stamp) => {
          const Icon = stamp.icon;
          return (
            <motion.div
              key={stamp.id}
              onClick={() => setSelectedStamp(stamp)}
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className={`cursor-pointer rounded-2xl p-5 border relative transition-all duration-200 overflow-hidden ${
                stamp.isEarned
                  ? "bg-card border-border shadow-sm hover:border-brand/60 hover:shadow-md"
                  : "bg-muted/60 border-border/60 opacity-80 hover:opacity-100"
              }`}
            >
              {/* Checkpoint Status Indicator */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                  {stamp.state}
                </span>

                {stamp.isEarned ? (
                  <Badge
                    variant="outline"
                    className="text-[9px] px-2 py-0.5 rounded-full font-mono bg-safe/10 text-safe border-safe flex items-center gap-1"
                  >
                    <CheckCircle2 className="h-3 w-3" /> INKED
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-[9px] px-2 py-0.5 rounded-full font-mono bg-muted text-muted-foreground border-border flex items-center gap-1"
                  >
                    <Lock className="h-2.5 w-2.5" /> UNLOCKED
                  </Badge>
                )}
              </div>

              {/* Native Script Circular Rubber Stamp */}
              <div className="flex flex-col items-center justify-center py-3">
                <div
                  className={`w-20 h-20 rounded-full border-2 border-dashed flex flex-col items-center justify-center p-2 text-center transition-all ${
                    stamp.isEarned
                      ? "border-brand bg-brand/5 rotate-[-4deg]"
                      : "border-border bg-card"
                  }`}
                  style={{
                    color: stamp.isEarned ? stamp.color: "hsl(var(--muted-foreground))",
                  }}
                >
                  <span
                    className="font-serif font-bold text-xs tracking-wider"
                    style={{
                      fontFamily: "serif",
                    }}
                  >
                    {stamp.nativeScript}
                  </span>
                  <div className="h-0.5 w-6 bg-current my-1 opacity-40" />
                  <span className="text-[8px] font-mono tracking-tighter uppercase font-bold">
                    {stamp.isEarned ? "VERIFIED" : "SEAL"}
                  </span>
                </div>
              </div>

              {/* Title & Telemetry */}
              <div className="text-center mt-2">
                <h4 className="text-sm font-bold text-foreground line-clamp-1">{stamp.checkpoint}</h4>
                <p className="text-[11px] font-mono tabular-nums text-muted-foreground mt-0.5">
                  {stamp.elevationFt.toLocaleString()} ft • {stamp.coordinates}
                </p>
                {stamp.isEarned && stamp.earnedDate && (
                  <p className="text-[10px] font-mono text-primary font-medium mt-1">
                    Stamped: {stamp.earnedDate}
                  </p>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ─── Stamp Detail Inspection Dialog ─── */}
      <AnimatePresence>
        {selectedStamp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedStamp(null)}
            className="fixed inset-0 z-50 bg-espresso/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-card rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-primary font-bold">
                      {selectedStamp.state} Checkpoint
                    </span>
                    {selectedStamp.isEarned && (
                      <Badge className="bg-safe text-safe-foreground text-[10px] font-mono">
                        VERIFIED IN PASSPORT
                      </Badge>
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-foreground font-serif">
                    {selectedStamp.checkpoint}
                  </h3>
                </div>

                {/* Cultural Seal Badge */}
                <div className="px-3 py-1.5 rounded-xl bg-brand/10 border border-brand/30 text-primary font-serif font-bold text-sm">
                  {selectedStamp.nativeScript}
                </div>
              </div>

              {/* Telemetry Strip */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-card border border-border text-xs font-mono">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Elevation</p>
                  <p className="text-sm font-bold tabular-nums text-foreground">
                    {selectedStamp.elevationFt.toLocaleString()} ft
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Coordinates</p>
                  <p className="text-xs font-bold text-foreground tracking-tight">
                    {selectedStamp.coordinates}
                  </p>
                </div>
              </div>

              {/* Lore & Historical Context */}
              <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">{selectedStamp.description}</p>
                <div className="p-3.5 rounded-xl bg-primary/60 border border-primary/50 space-y-1">
                  <p className="text-[10px] uppercase font-mono font-bold text-primary flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Historical & Cultural Lore
                  </p>
                  <p className="text-muted-foreground">{selectedStamp.lore}</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setSelectedStamp(null)}
                  className="rounded-xl text-xs"
                >
                  Close Inspection
                </Button>

                {onPlanRoute && (
                  <Button
                    onClick={() => {
                      onPlanRoute(selectedStamp.checkpoint);
                      setSelectedStamp(null);
                    }}
                    className="rounded-xl text-xs bg-secondary text-white hover:bg-secondary gap-1.5"
                  >
                    <Route className="h-3.5 w-3.5" />
                    Weave Route to Checkpoint
                  </Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ExplorerPassport;
