import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Route, MapPin, Calendar, ArrowRight, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

interface Trip {
  id: string;
  title: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string | null;
  created_at: string;
}

interface Props {
  userId: string;
}

const SavedExpeditions = ({ userId }: Props) => {
  const navigate = useNavigate();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("trips")
        .select("id, title, destination:end_location, start_date, end_date, status, created_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(6);

      if (data) setTrips(data as Trip[]);
      setLoading(false);
    };
    load();
  }, [userId]);

  const STATUS_DOT: Record<string, string> = {
    active: "bg-safe",
    planning: "bg-brand",
    completed: "bg-secondary/30",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.25, ease: EASE }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3
          className="text-xs font-semibold tracking-[0.12em] uppercase"
          style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}
        >
          Recent trips
        </h3>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1"
          style={{ color: "hsl(var(--brand))" }}
          onClick={() => navigate("/me?tab=trips")}
        >
          View All
          <ArrowRight className="h-3 w-3" />
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl animate-pulse"
              style={{ background: "#14120F08" }}
            />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div
          className="rounded-xl border-2 border-dashed border-foreground/[0.07] p-8 text-center cursor-pointer hover:border-brand/30 transition-colors"
          onClick={() => navigate("/plan")}
        >
          <Plus className="h-6 w-6 mx-auto mb-2" style={{ color: "hsl(var(--brand))", opacity: 0.5 }} />
          <p className="text-sm font-medium" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
            No expeditions yet. Start planning your first route.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {trips.map((trip) => (
            <motion.div
              key={trip.id}
              whileHover={{ y: -2 }}
              className="rounded-xl border border-foreground/[0.06] p-4 cursor-pointer hover:border-foreground/[0.12] transition-colors group"
              style={{ background: "hsl(var(--card))" }}
              onClick={() => navigate("/plan")}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <h4 className="text-sm font-semibold truncate flex-1" style={{ color: "hsl(var(--foreground))" }}>
                  {trip.title || "Untitled Route"}
                </h4>
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${STATUS_DOT[trip.status || "planning"] || "bg-secondary/20"}`}
                />
              </div>

              {trip.destination && (
                <div className="flex items-center gap-1 mb-1.5">
                  <MapPin className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--brand))" }} />
                  <span className="text-xs truncate" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
                    {trip.destination}
                  </span>
                </div>
              )}

              {trip.start_date && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--foreground))", opacity: 0.3 }} />
                  <span
                    className="text-[11px] font-mono tabular-nums"
                    style={{ color: "hsl(var(--foreground))", opacity: 0.35 }}
                  >
                    {new Date(trip.start_date).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
              )}

              {/* Resume arrow */}
              <div className="flex justify-end mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <ArrowRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--brand))" }} />
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default SavedExpeditions;
