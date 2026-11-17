/**
 * HearthRidesHub — Pillar 2: Rides & Group Trips
 * Unified pack-riding hub merging Bikerhood + Group Trips.
 * Real ride plans and group trips from Supabase; honest empty states when there are none.
 * Festival convoys (Ride to the festival) come first: rides to a festival, open or run by a club.
 */
import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Bike, Calendar, Users, Mountain, Flag } from "lucide-react";
import { useRidePlans } from "@/hooks/useRidePlans";
import { useGroupTrips } from "@/hooks/useCommunityPosts";
import RideCard from "@/components/community/bikerhood/RideCard";
import CreateRideForm from "@/components/community/bikerhood/CreateRideForm";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/design";
import ConvoyList from "@/components/community/ConvoyList";
import { useUpcomingConvoys } from "@/hooks/useConvoys";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

type SubTab = "convoys" | "rides" | "group-trips";

const DIFFICULTY_STYLES: Record<string, { bg: string; text: string }> = {
  Easy: { bg: "hsl(var(--safe) / 0.1)", text: "hsl(var(--safe))" },
  Moderate: { bg: "hsl(var(--primary) / 0.1)", text: "hsl(var(--primary))" },
  Challenging: { bg: "hsl(var(--danger) / 0.1)", text: "hsl(var(--danger))" },
};

const HearthRidesHub = () => {
  const [subTab, setSubTab] = useState<SubTab>("convoys");
  const convoysQuery = useUpcomingConvoys();
  const { ridesQuery, joinRide, leaveRide } = useRidePlans();
  const { tripsQuery, joinTrip } = useGroupTrips();

  const rides = ridesQuery.data || [];
  const trips = tripsQuery.data || [];

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher: Rides | Group Trips */}
      <div
        className="inline-flex max-w-full items-center rounded-xl p-1 gap-1 overflow-x-auto"
        style={{ background: "hsl(var(--foreground) / 0.06)" }}
      >
        {([
          { key: "convoys" as SubTab, icon: Flag, label: "Convoys" },
          { key: "rides" as SubTab, icon: Bike, label: "Pack Rides" },
          { key: "group-trips" as SubTab, icon: Users, label: "Group Trips" },
        ]).map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setSubTab(key)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
            style={{
              background: subTab === key ? "hsl(var(--card))" : "transparent",
              color: subTab === key ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
              boxShadow:
                subTab === key
                  ? "var(--shadow-sm)"
                  : "none",
            }}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {subTab === "convoys" && (
        <div className="space-y-4">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Riders from different states meeting up and riding in to a festival together. Start one from a{" "}
            <Link to="/festivals" className="font-medium text-primary hover:underline">
              festival's page
            </Link>
            .
          </p>
          {convoysQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Loading convoys">
              <Skeleton className="h-44 w-full rounded-2xl" />
              <Skeleton className="h-44 w-full rounded-2xl" />
            </div>
          ) : (convoysQuery.data ?? []).length > 0 ? (
            <ConvoyList convoys={convoysQuery.data ?? []} showFestival />
          ) : (
            <EmptyState
              icon={Flag}
              title="No convoys yet"
              description="Heading to Hornbill or another festival? Start a convoy from its page and riders on your way can join."
              action={{ label: "Festival calendar", to: "/festivals" }}
            />
          )}
        </div>
      )}

      {subTab === "rides" && (
        <div className="space-y-4">
          {/* Create Ride */}
          <div
            className="rounded-xl p-4"
            style={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--foreground) / 0.06)",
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
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--foreground) / 0.06)",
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
            <EmptyState
              icon={Bike}
              title="No group rides planned yet"
              description="Planning a ride? Post it above so other riders can join you."
            />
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
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--foreground) / 0.06)",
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
            <EmptyState
              icon={Mountain}
              title="No group trips yet"
              description="Group trips that travellers create will show up here."
            />
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {trips.map((trip: any) => {
                const diff = DIFFICULTY_STYLES[trip.difficulty] || DIFFICULTY_STYLES["Moderate"];
                return (
                  <motion.div
                    key={trip.id}
                    className="rounded-xl overflow-hidden hover:shadow-md transition-shadow duration-300"
                    style={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--foreground) / 0.06)",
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
                          style={{ color: "hsl(var(--foreground))" }}
                        >
                          {trip.title}
                        </h3>
                        <span
                          className="px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                          style={{ background: diff.bg, color: diff.text }}
                        >
                          {trip.difficulty}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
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
                          background: "hsl(var(--secondary))",
                          color: "hsl(var(--paper))",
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
