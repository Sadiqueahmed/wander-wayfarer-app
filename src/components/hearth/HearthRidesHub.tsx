/**
 * Community → Rides: festival convoys first (open or run by a club), then an
 * optional slot (Riders on your route on phones), then group trips when there
 * are any. Pack Rides (`ride_plans`) retired in the redesign's slice d: convoys
 * do that job now. The table and its rows stay; only the screens are gone.
 */
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Calendar, Users, Flag } from "lucide-react";
import { useGroupTrips } from "@/hooks/useCommunityPosts";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/design";
import ConvoyList from "@/components/community/ConvoyList";
import { useUpcomingConvoys } from "@/hooks/useConvoys";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const DIFFICULTY_STYLES: Record<string, { bg: string; text: string }> = {
  Easy: { bg: "hsl(var(--safe) / 0.1)", text: "hsl(var(--safe))" },
  Moderate: { bg: "hsl(var(--primary) / 0.1)", text: "hsl(var(--primary))" },
  Challenging: { bg: "hsl(var(--danger) / 0.1)", text: "hsl(var(--danger))" },
};

const HearthRidesHub = ({ afterConvoys }: { afterConvoys?: ReactNode }) => {
  const convoysQuery = useUpcomingConvoys();
  const { tripsQuery, joinTrip } = useGroupTrips();
  const trips = tripsQuery.data || [];

  return (
    <div className="space-y-10">
      <section aria-labelledby="rides-convoys" className="space-y-4">
        <div className="space-y-1">
          <h2 id="rides-convoys" className="font-display text-2xl text-foreground">Convoys</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Riders from different states meeting up and riding in to a festival together. Start one from a{" "}
            <Link to="/festivals" className="font-medium text-primary hover:underline">
              festival's page
            </Link>
            .
          </p>
        </div>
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
      </section>

      {afterConvoys}

      {/* Group trips have no create flow yet, so the section only shows when there are some. */}
      {trips.length > 0 && (
        <section aria-labelledby="rides-group-trips" className="space-y-4">
          <h2 id="rides-group-trips" className="font-display text-2xl text-foreground">Group trips</h2>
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
        </section>
      )}
    </div>
  );
};

export default HearthRidesHub;
