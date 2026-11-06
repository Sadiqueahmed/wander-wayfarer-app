/**
 * HearthRidesHub — Pillar 2: Rides & Group Trips
 * Unified pack-riding hub merging Bikerhood + Group Trips.
 * Convoy codes, weekend group rides, and "Clone Route to Planner" CTA.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bike,
  Calendar,
  MapPin,
  Users,
  Route,
  Plus,
  Clock,
  Mountain,
  CloudRain,
  Star,
  Hash,
} from "lucide-react";
import { useRidePlans } from "@/hooks/useRidePlans";
import { useGroupTrips } from "@/hooks/useCommunityPosts";
import RideCard from "@/components/community/bikerhood/RideCard";
import CreateRideForm from "@/components/community/bikerhood/CreateRideForm";
import { Skeleton } from "@/components/ui/skeleton";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

type SubTab = "rides" | "group-trips";

/* ─── Pre-seeded group rides shown when DB is empty ─── */
interface SeededRide {
  id: string;
  title: string;
  route: string;
  date: string;
  difficulty: string;
  riders: number;
  maxRiders: number;
  convoyCode: string;
  highlight: string;
}

const SEEDED_RIDES: SeededRide[] = [
  {
    id: "sr-1",
    title: "Guwahati → Tawang via Bhalukpong",
    route: "NH-13 → Bomdila → Sela Pass → Tawang",
    date: "Nov 15–20, 2026",
    difficulty: "Challenging",
    riders: 6,
    maxRiders: 12,
    convoyCode: "#SELA26",
    highlight: "Sela Pass at dawn, Tawang Monastery, Bum La day-trip",
  },
  {
    id: "sr-2",
    title: "Shillong → Dawki → Shnongpdeng Weekend",
    route: "East Khasi Hills → India–Bangladesh Border → Dawki River",
    date: "Nov 22–24, 2026",
    difficulty: "Easy",
    riders: 9,
    maxRiders: 15,
    convoyCode: "#DAWKI26",
    highlight: "Glass-clear Umngot River, riverside bamboo huts, cliff jumping",
  },
  {
    id: "sr-3",
    title: "Imphal → Moreh Border Run",
    route: "NH-39 → Churachandpur → Moreh (Myanmar Border)",
    date: "Dec 5–8, 2026",
    difficulty: "Moderate",
    riders: 4,
    maxRiders: 8,
    convoyCode: "#MOREH26",
    highlight: "Loktak Lake detour, Moreh border market, Shirui Peak sunrise",
  },
];

const DIFFICULTY_STYLES: Record<string, { bg: string; text: string }> = {
  Easy: { bg: "rgba(16, 185, 129, 0.1)", text: "#10B981" },
  Moderate: { bg: "rgba(245, 158, 11, 0.1)", text: "#F59E0B" },
  Challenging: { bg: "rgba(239, 68, 68, 0.1)", text: "#EF4444" },
};

const HearthRidesHub = () => {
  const navigate = useNavigate();
  const [subTab, setSubTab] = useState<SubTab>("rides");
  const { ridesQuery, joinRide, leaveRide } = useRidePlans();
  const { tripsQuery, joinTrip } = useGroupTrips();

  const rides = ridesQuery.data || [];
  const trips = tripsQuery.data || [];

  const handleCloneRoute = (destination: string) => {
    navigate(`/plan?destination=${encodeURIComponent(destination)}`);
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher: Rides | Group Trips */}
      <div
        className="inline-flex items-center rounded-xl p-1 gap-1"
        style={{ background: "rgba(20, 18, 15, 0.06)" }}
      >
        {([
          { key: "rides" as SubTab, icon: Bike, label: "Pack Rides" },
          { key: "group-trips" as SubTab, icon: Users, label: "Group Trips" },
        ]).map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setSubTab(key)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
            style={{
              background: subTab === key ? "#FFFFFF" : "transparent",
              color: subTab === key ? "#14120F" : "rgba(20, 18, 15, 0.5)",
              boxShadow:
                subTab === key
                  ? "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)"
                  : "none",
            }}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {subTab === "rides" && (
        <div className="space-y-4">
          {/* Create Ride */}
          <div
            className="rounded-xl p-4"
            style={{
              background: "#FFFFFF",
              border: "1px solid rgba(20, 18, 15, 0.06)",
            }}
          >
            <CreateRideForm />
          </div>

          {/* Rides List */}
          {ridesQuery.isLoading ? (
            <div className="grid md:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="space-y-3 p-5 rounded-xl"
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(20, 18, 15, 0.06)",
                  }}
                >
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-64" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ))}
            </div>
          ) : rides.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-4">
              {rides.map((ride: any) => (
                <RideCard
                  key={ride.id}
                  ride={ride}
                  onJoin={(id) => joinRide.mutate(id)}
                  onLeave={(id) => leaveRide.mutate(id)}
                  isJoining={joinRide.isPending || leaveRide.isPending}
                />
              ))}
            </div>
          ) : (
            /* Pre-seeded rides when DB is empty */
            <div className="grid md:grid-cols-2 gap-4">
              {SEEDED_RIDES.map((ride, idx) => {
                const diff = DIFFICULTY_STYLES[ride.difficulty] || DIFFICULTY_STYLES["Moderate"];
                return (
                  <motion.div
                    key={ride.id}
                    className="rounded-xl overflow-hidden"
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid rgba(20, 18, 15, 0.06)",
                    }}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.08, duration: 0.4, ease: EASE }}
                  >
                    <div className="p-5">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <h3
                          className="text-sm font-semibold leading-snug flex-1"
                          style={{ color: "#14120F" }}
                        >
                          {ride.title}
                        </h3>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                          style={{ background: diff.bg, color: diff.text }}
                        >
                          {ride.difficulty}
                        </span>
                      </div>

                      {/* Route */}
                      <div className="flex items-center gap-1.5 text-xs mb-2" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <Route className="h-3 w-3 shrink-0" />
                        <span className="truncate">{ride.route}</span>
                      </div>

                      {/* Details */}
                      <div className="flex items-center gap-3 text-xs mb-3" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {ride.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          <span className="font-mono tabular-nums">{ride.riders}/{ride.maxRiders}</span> riders
                        </span>
                      </div>

                      {/* Convoy Code */}
                      <div
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono mb-3"
                        style={{
                          background: "rgba(217, 119, 6, 0.08)",
                          color: "#D97706",
                          border: "1px solid rgba(217, 119, 6, 0.12)",
                        }}
                      >
                        <Hash className="h-3 w-3" />
                        Convoy {ride.convoyCode}
                      </div>

                      {/* Highlight */}
                      <p
                        className="text-xs leading-relaxed mb-4"
                        style={{ color: "rgba(20, 18, 15, 0.55)" }}
                      >
                        {ride.highlight}
                      </p>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          className="flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200"
                          style={{
                            background: "#14120F",
                            color: "#FAF7F2",
                          }}
                        >
                          Request to Join
                        </button>
                        <button
                          onClick={() => handleCloneRoute(ride.title.split("→").pop()?.trim() || "")}
                          className="px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200"
                          style={{
                            background: "rgba(217, 119, 6, 0.1)",
                            color: "#D97706",
                            border: "1px solid rgba(217, 119, 6, 0.15)",
                          }}
                        >
                          <Route className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === "group-trips" && (
        <div className="space-y-4">
          {tripsQuery.isLoading ? (
            <div className="grid md:grid-cols-2 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-xl overflow-hidden"
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(20, 18, 15, 0.06)",
                  }}
                >
                  <Skeleton className="h-40 w-full" />
                  <div className="p-4 space-y-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : trips.length === 0 ? (
            <div
              className="text-center py-16 rounded-xl"
              style={{
                background: "#FFFFFF",
                border: "1px solid rgba(20, 18, 15, 0.06)",
              }}
            >
              <Mountain
                className="h-10 w-10 mx-auto mb-3"
                style={{ color: "rgba(20, 18, 15, 0.15)" }}
              />
              <p className="text-sm font-medium mb-1" style={{ color: "#14120F" }}>
                No group trips yet
              </p>
              <p className="text-xs" style={{ color: "rgba(20, 18, 15, 0.45)" }}>
                Create the first group expedition for the community.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {trips.map((trip: any) => {
                const diff = DIFFICULTY_STYLES[trip.difficulty] || DIFFICULTY_STYLES["Moderate"];
                return (
                  <motion.div
                    key={trip.id}
                    className="rounded-xl overflow-hidden hover:shadow-md transition-shadow duration-300"
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid rgba(20, 18, 15, 0.06)",
                    }}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                  >
                    {trip.image_url && (
                      <img
                        src={trip.image_url}
                        alt={trip.title}
                        className="w-full h-36 object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3
                          className="text-sm font-semibold leading-snug flex-1"
                          style={{ color: "#14120F" }}
                        >
                          {trip.title}
                        </h3>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                          style={{ background: diff.bg, color: diff.text }}
                        >
                          {trip.difficulty}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs mb-3" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {trip.start_date
                            ? new Date(trip.start_date).toLocaleDateString("en-IN", {
                                month: "short",
                                day: "numeric",
                              })
                            : "TBD"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          <span className="font-mono tabular-nums">{trip.participants_count}/{trip.max_participants}</span>
                        </span>
                      </div>
                      <button
                        onClick={() => joinTrip.mutate(trip.id)}
                        className="w-full px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200"
                        style={{
                          background: "#14120F",
                          color: "#FAF7F2",
                        }}
                      >
                        Join Expedition
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HearthRidesHub;
