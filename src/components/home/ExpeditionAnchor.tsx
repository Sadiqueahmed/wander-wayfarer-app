import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Route, MapPin, Plus, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

interface Props {
  user: User;
}

interface Profile {
  full_name?: string;
  avatar_url?: string;
}

interface ActiveTrip {
  id: string;
  title: string;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string | null;
}

const ExpeditionAnchor = ({ user }: Props) => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeTrip, setActiveTrip] = useState<ActiveTrip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [profileRes, tripsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("trips")
          .select("id, title, destination:end_location, start_date, end_date, status")
          .eq("user_id", user.id)
          .in("status", ["planning", "active"])
          .order("updated_at", { ascending: false })
          .limit(1),
      ]);

      if (profileRes.data) setProfile(profileRes.data);
      if (tripsRes.data?.[0]) setActiveTrip(tripsRes.data[0] as ActiveTrip);
      setLoading(false);
    };
    load();
  }, [user.id]);

  const firstName = profile?.full_name?.split(" ")[0] || "Explorer";
  const avatarUrl = profile?.avatar_url;
  const initials = firstName.charAt(0).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="space-y-5"
    >
      {/* ── Welcome greeting ── */}
      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div
          className="relative flex-shrink-0 w-12 h-12 rounded-full overflow-hidden border-2"
          style={{ borderColor: "hsl(var(--brand))" }}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={firstName} className="w-full h-full object-cover" />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center text-sm font-bold"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
            >
              {initials}
            </div>
          )}
          {/* Online dot */}
          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-safe border-2 border-paper" />
        </div>

        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            Welcome back, {firstName}
          </h2>
          <p className="text-sm" style={{ color: "hsl(var(--foreground))", opacity: 0.45 }}>
            Your Northeast adventure awaits
          </p>
        </div>
      </div>

      {/* ── Active expedition card OR empty state ── */}
      {loading ? (
        <div
          className="h-28 rounded-2xl animate-pulse"
          style={{ background: "hsl(var(--secondary))/[0.03]" }}
        />
      ) : activeTrip ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15, ease: EASE }}
          className="rounded-2xl border border-foreground/[0.06] p-5 cursor-pointer hover:border-brand/30 transition-colors group"
          style={{ background: "hsl(var(--card))" }}
          onClick={() => navigate("/plan")}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-safe opacity-50" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-safe" />
                </span>
                <span className="text-[10px] font-semibold tracking-[0.12em] uppercase" style={{ color: "hsl(var(--brand))" }}>
                  Resume your trip
                </span>
              </div>

              <h3
                className="font-display text-lg font-semibold truncate"
                style={{ color: "hsl(var(--foreground))" }}
              >
                {activeTrip.title || "Untitled Route"}
              </h3>

              <div className="flex items-center gap-3 text-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.45 }}>
                {activeTrip.destination && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {activeTrip.destination}
                  </span>
                )}
                {activeTrip.start_date && (
                  <span className="font-mono tabular-nums">
                    {new Date(activeTrip.start_date).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                    })}
                    {activeTrip.end_date &&
                      ` – ${new Date(activeTrip.end_date).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                      })}`}
                  </span>
                )}
              </div>
            </div>

            <div className="flex-shrink-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform"
                style={{ background: "hsl(var(--brand))" }}
              >
                <ArrowRight className="h-4 w-4 text-white" />
              </div>
            </div>
          </div>
        </motion.div>
      ) : (
        /* Empty state */
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15, ease: EASE }}
          className="rounded-2xl border-2 border-dashed border-foreground/[0.08] p-6 text-center cursor-pointer hover:border-brand/30 transition-colors"
          onClick={() => navigate("/plan")}
        >
          <div
            className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-3"
            style={{ background: "hsl(var(--brand))/10" }}
          >
            <Plus className="h-5 w-5" style={{ color: "hsl(var(--brand))" }} />
          </div>
          <h3
            className="font-display text-base font-semibold mb-1"
            style={{ color: "hsl(var(--foreground))" }}
          >
            Craft Your First Northeast Route
          </h3>
          <p className="text-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
            Plan a terrain-aware route with permits, pit stops, and offline survival
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};

export default ExpeditionAnchor;
