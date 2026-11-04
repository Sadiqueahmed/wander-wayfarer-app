/**
 * HearthExplorerMatch — Pillar 3: Explorer Match & Clubs
 * Rider buddy matching by vehicle type (RE Himalayan, KTM Adv, 4x4, Solo Backpacker)
 * and regional Northeast riding clubs. Warm paper canvas design.
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Bike,
  Users,
  MapPin,
  Sparkles,
  UserPlus,
  CheckCircle2,
  Compass,
  Mountain,
  Tent,
  Car,
  ChevronRight,
  Globe,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ─── Vehicle categories for matching ─── */
interface VehicleCategory {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
}

const VEHICLE_CATEGORIES: VehicleCategory[] = [
  { id: "re-himalayan", label: "RE Himalayan", icon: Bike, color: "#D97706" },
  { id: "ktm-adv", label: "KTM Adventure", icon: Bike, color: "#EA580C" },
  { id: "4x4-suv", label: "4x4 / SUV", icon: Car, color: "#059669" },
  { id: "solo-backpacker", label: "Solo Backpacker", icon: Tent, color: "#7C3AED" },
];

/* ─── Pre-seeded explorer profiles ─── */
interface SeededExplorer {
  id: string;
  name: string;
  location: string;
  vehicle: string;
  vehicleId: string;
  routes: string[];
  matchScore: number;
  bio: string;
  isVerified: boolean;
  tripsCompleted: number;
}

const SEEDED_EXPLORERS: SeededExplorer[] = [
  {
    id: "exp-1",
    name: "Ranjan Baruah",
    location: "Guwahati, Assam",
    vehicle: "RE Himalayan 450",
    vehicleId: "re-himalayan",
    routes: ["Guwahati → Tawang", "Kaziranga Loop"],
    matchScore: 92,
    bio: "Weekend warrior who lives for Sela Pass sunrises. 3 Tawang runs and counting.",
    isVerified: true,
    tripsCompleted: 14,
  },
  {
    id: "exp-2",
    name: "Meghna Dhar",
    location: "Shillong, Meghalaya",
    vehicle: "KTM 390 Adventure",
    vehicleId: "ktm-adv",
    routes: ["Shillong → Dawki", "Living Root Bridges Loop"],
    matchScore: 87,
    bio: "Chasing waterfalls and transparent rivers. Always down for a Shnongpdeng weekend.",
    isVerified: true,
    tripsCompleted: 9,
  },
  {
    id: "exp-3",
    name: "Aman Thapar",
    location: "Delhi",
    vehicle: "Mahindra Thar 4x4",
    vehicleId: "4x4-suv",
    routes: ["Delhi → Mechuka", "Ziro Valley Circuit"],
    matchScore: 78,
    bio: "Overlander. 40,000 km across Northeast in 2 seasons. Carry recovery gear for everyone.",
    isVerified: false,
    tripsCompleted: 6,
  },
  {
    id: "exp-4",
    name: "Priyanka Solanki",
    location: "Mumbai",
    vehicle: "Solo Backpacker",
    vehicleId: "solo-backpacker",
    routes: ["Majuli Island", "Dzükou Valley Trek"],
    matchScore: 85,
    bio: "Slow traveler. Local bus + shared Sumo rider. Speaks conversational Nagamese.",
    isVerified: true,
    tripsCompleted: 11,
  },
  {
    id: "exp-5",
    name: "Bikram Lepcha",
    location: "Gangtok, Sikkim",
    vehicle: "RE Himalayan 411",
    vehicleId: "re-himalayan",
    routes: ["Gangtok → Gurudongmar", "Zuluk Silk Route"],
    matchScore: 95,
    bio: "Born in the mountains. Know every chai stop between Gangtok and Nathula. PAP holder.",
    isVerified: true,
    tripsCompleted: 23,
  },
  {
    id: "exp-6",
    name: "Thangjam Thoibi",
    location: "Imphal, Manipur",
    vehicle: "Solo Backpacker",
    vehicleId: "solo-backpacker",
    routes: ["Loktak Lake Circuit", "Ukhrul Shirui Lily Trek"],
    matchScore: 80,
    bio: "Heritage researcher & Loktak conservation volunteer. Can arrange Phumdi homestays.",
    isVerified: true,
    tripsCompleted: 8,
  },
];

/* ─── Regional riding clubs ─── */
interface RidingClub {
  id: string;
  name: string;
  region: string;
  members: number;
  specialty: string;
  nextRide: string;
}

const RIDING_CLUBS: RidingClub[] = [
  {
    id: "club-1",
    name: "Brahmaputra Bulls MC",
    region: "Assam",
    members: 340,
    specialty: "Long-distance touring, Kaziranga & Majuli runs",
    nextRide: "Guwahati → Majuli, Nov 8",
  },
  {
    id: "club-2",
    name: "Meghalaya Moto Collective",
    region: "Meghalaya",
    members: 185,
    specialty: "Canyon roads, Dawki weekends, Root Bridge rides",
    nextRide: "Shillong → Mawsynram, Nov 15",
  },
  {
    id: "club-3",
    name: "Sela Pass Riders",
    region: "Arunachal Pradesh",
    members: 420,
    specialty: "High-altitude passes, Tawang & Bum La expeditions",
    nextRide: "Bomdila → Tawang, Nov 22",
  },
  {
    id: "club-4",
    name: "Naga Riders Union",
    region: "Nagaland",
    members: 210,
    specialty: "Hornbill Festival convoys, Dzükou treks",
    nextRide: "Dimapur → Kohima, Dec 1 (Hornbill)",
  },
];

type SubView = "explorers" | "clubs";

const HearthExplorerMatch = () => {
  const [activeView, setActiveView] = useState<SubView>("explorers");
  const [activeVehicle, setActiveVehicle] = useState<string | null>(null);

  const filteredExplorers = activeVehicle
    ? SEEDED_EXPLORERS.filter((e) => e.vehicleId === activeVehicle)
    : SEEDED_EXPLORERS;

  const scoreColor = (score: number) =>
    score >= 90
      ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
      : score >= 75
      ? "bg-amber-500/10 text-amber-700 border-amber-500/30"
      : "bg-stone-200/60 text-stone-600 border-stone-300/50";

  return (
    <div className="space-y-6">
      {/* Sub-view toggle */}
      <div className="flex gap-2">
        {(
          [
            { key: "explorers" as const, label: "Find Riders", icon: Sparkles },
            { key: "clubs" as const, label: "Riding Clubs", icon: Globe },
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
        {activeView === "explorers" ? (
          <motion.div
            key="explorers"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="space-y-5"
          >
            {/* Vehicle filter pills */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setActiveVehicle(null)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                style={{
                  background: activeVehicle === null ? "#D97706" : "transparent",
                  color: activeVehicle === null ? "#FAF7F2" : "#14120F",
                  border: activeVehicle === null ? "1px solid #D97706" : "1px solid rgba(20, 18, 15, 0.12)",
                }}
              >
                <Users className="h-3 w-3" />
                All
              </button>
              {VEHICLE_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isActive = activeVehicle === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveVehicle(isActive ? null : cat.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                    style={{
                      background: isActive ? cat.color : "transparent",
                      color: isActive ? "#FAF7F2" : "#14120F",
                      border: isActive ? `1px solid ${cat.color}` : "1px solid rgba(20, 18, 15, 0.12)",
                    }}
                  >
                    <Icon className="h-3 w-3" />
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Explorer cards */}
            <div className="grid sm:grid-cols-2 gap-4">
              {filteredExplorers.map((explorer, i) => (
                <motion.div
                  key={explorer.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06, duration: 0.4, ease: EASE }}
                  className="rounded-xl border p-5 space-y-3 transition-shadow hover:shadow-md"
                  style={{
                    background: "#FFFFFF",
                    borderColor: "rgba(20, 18, 15, 0.08)",
                  }}
                >
                  {/* Header */}
                  <div className="flex items-start gap-3">
                    <div
                      className="h-11 w-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                      style={{ background: "rgba(217, 119, 6, 0.1)", color: "#D97706" }}
                    >
                      {explorer.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm truncate" style={{ color: "#14120F" }}>
                          {explorer.name}
                        </span>
                        {explorer.isVerified && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: "#D97706" }} />
                        )}
                      </div>
                      <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <MapPin className="h-3 w-3" />
                        {explorer.location}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs gap-0.5 shrink-0 font-mono tabular-nums ${scoreColor(explorer.matchScore)}`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {explorer.matchScore}%
                    </Badge>
                  </div>

                  {/* Bio */}
                  <p className="text-xs leading-relaxed line-clamp-2" style={{ color: "rgba(20, 18, 15, 0.6)" }}>
                    {explorer.bio}
                  </p>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      variant="outline"
                      className="text-[10px] gap-1"
                      style={{ borderColor: "rgba(217, 119, 6, 0.3)", color: "#D97706" }}
                    >
                      <Bike className="h-2.5 w-2.5" />
                      {explorer.vehicle}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-[10px] gap-1"
                      style={{ borderColor: "rgba(20, 18, 15, 0.12)", color: "rgba(20, 18, 15, 0.5)" }}
                    >
                      <Compass className="h-2.5 w-2.5" />
                      {explorer.tripsCompleted} trips
                    </Badge>
                  </div>

                  {/* Routes */}
                  <div className="flex flex-wrap gap-1.5">
                    {explorer.routes.map((route) => (
                      <span
                        key={route}
                        className="text-[10px] px-2 py-0.5 rounded-full"
                        style={{ background: "rgba(20, 18, 15, 0.04)", color: "rgba(20, 18, 15, 0.55)" }}
                      >
                        {route}
                      </span>
                    ))}
                  </div>

                  {/* CTA */}
                  <button
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all hover:opacity-80"
                    style={{
                      background: "rgba(217, 119, 6, 0.08)",
                      color: "#D97706",
                      border: "1px solid rgba(217, 119, 6, 0.2)",
                    }}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Connect & Ride Together
                  </button>
                </motion.div>
              ))}
            </div>

            {filteredExplorers.length === 0 && (
              <div className="text-center py-12">
                <Bike className="h-10 w-10 mx-auto mb-3" style={{ color: "rgba(20, 18, 15, 0.2)" }} />
                <p className="text-sm" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
                  No riders found for this vehicle type yet. Check back soon.
                </p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="clubs"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="space-y-4"
          >
            {RIDING_CLUBS.map((club, i) => (
              <motion.div
                key={club.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.4, ease: EASE }}
                className="rounded-xl border p-5 space-y-3 transition-shadow hover:shadow-md"
                style={{ background: "#FFFFFF", borderColor: "rgba(20, 18, 15, 0.08)" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-sm" style={{ color: "#14120F" }}>
                      {club.name}
                    </h3>
                    <p className="text-xs flex items-center gap-1 mt-1" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                      <MapPin className="h-3 w-3" />
                      {club.region}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-xs gap-1 font-mono tabular-nums shrink-0"
                    style={{ borderColor: "rgba(20, 18, 15, 0.12)", color: "rgba(20, 18, 15, 0.5)" }}
                  >
                    <Users className="h-3 w-3" />
                    {club.members}
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: "rgba(20, 18, 15, 0.6)" }}>
                  {club.specialty}
                </p>

                <div
                  className="flex items-center justify-between px-3 py-2 rounded-lg text-xs"
                  style={{ background: "rgba(217, 119, 6, 0.05)" }}
                >
                  <span style={{ color: "rgba(20, 18, 15, 0.5)" }}>Next ride</span>
                  <span className="font-medium" style={{ color: "#D97706" }}>
                    {club.nextRide}
                  </span>
                </div>

                <button
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all hover:opacity-80"
                  style={{
                    background: "#14120F",
                    color: "#FAF7F2",
                  }}
                >
                  <Users className="h-3.5 w-3.5" />
                  Join Club
                  <ChevronRight className="h-3 w-3" />
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HearthExplorerMatch;
