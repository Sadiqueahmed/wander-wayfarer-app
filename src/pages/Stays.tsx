/**
 * Stays.tsx — Northeast Stays & Viral Cottages Hub (/stays)
 * Phase 4D, first slice: viral stays gallery, Biker Truth Badges,
 * Direct Host Connect (0% commission), and the Add a Homestay modal.
 *
 * Design: warm paper (#FAF7F2), espresso (#14120F), amber (#D97706 / #F59E0B),
 * Lucide icons only, tabular telemetry.
 */
import { lazy, Suspense, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Bike, ShowerHead, Flame, Signal, Plus, Home, SearchX, Info, LayoutGrid, Map as MapIcon } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import StayCard from "@/components/stays/StayCard";
import AddHomestayModal from "@/components/stays/AddHomestayModal";

// Mapbox GL is heavy; only load it when the map view is opened.
const StaysMap = lazy(() => import("@/components/stays/StaysMap"));
const TransportRentals = lazy(() => import("@/components/planner/TransportRentals"));
import { useStays } from "@/hooks/useStays";
import { NE_STATES, type BadgeFilter, type NEState } from "@/types/stay";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const BADGE_FILTERS: { key: BadgeFilter; label: string; icon: React.ElementType }[] = [
  { key: "bike_parking", label: "Bike parking", icon: Bike },
  { key: "hot_water", label: "Hot water", icon: ShowerHead },
  { key: "fireplace", label: "Fireplace", icon: Flame },
  { key: "network", label: "Good signal", icon: Signal },
];

const Stays = () => {
  const { stays, tableReady, isLoading } = useStays();
  const [stateFilter, setStateFilter] = useState<NEState | "all">("all");
  const [badges, setBadges] = useState<Set<BadgeFilter>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [view, setView] = useState<"grid" | "map">("grid");
  const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null);

  const toggleBadge = (key: BadgeFilter) =>
    setBadges((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const statesWithStays = useMemo(() => new Set(stays.map((s) => s.state)), [stays]);

  const filtered = useMemo(
    () =>
      stays.filter((s) => {
        if (stateFilter !== "all" && s.state !== stateFilter) return false;
        if (badges.has("bike_parking") && !s.has_bike_parking) return false;
        if (badges.has("hot_water") && !s.has_hot_water) return false;
        if (badges.has("fireplace") && !s.has_fireplace) return false;
        if (badges.has("network") && s.network_reliability !== "good") return false;
        return true;
      }),
    [stays, stateFilter, badges],
  );

  // In map view, the list shows only stays inside the current viewport.
  const listed = useMemo(
    () => (view === "map" && visibleIds ? filtered.filter((s) => visibleIds.has(s.id)) : filtered),
    [view, visibleIds, filtered],
  );

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <SEO
        title="Northeast Stays & Viral Cottages — TripWeave"
        description="Bamboo huts, treehouses, floating phumdi huts and family homestays across Northeast India. Book directly with hosts at 0% commission."
      />
      <Header />

      {/* ═══ ESPRESSO HERO ═══ */}
      <section
        className="relative overflow-hidden"
        style={{
          background: "linear-gradient(160deg, hsl(var(--espresso)) 0%, hsl(var(--espresso)) 60%, hsl(var(--espresso)) 100%)",
          paddingTop: "6rem",
          paddingBottom: "3.5rem",
        }}
      >
        <div
          className="absolute pointer-events-none"
          style={{
            top: "-30%",
            right: "-10%",
            width: 460,
            height: 460,
            borderRadius: "50%",
            background: "radial-gradient(circle, hsl(var(--brand) / 0.1) 0%, transparent 70%)",
            filter: "blur(50px)",
          }}
        />
        <div className="container mx-auto px-4 relative z-10 max-w-5xl">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium tracking-wider uppercase"
              style={{ background: "hsl(var(--brand) / 0.15)", color: "hsl(35, 60%, 70%)" }}
            >
              <Home className="h-3 w-3" /> Stays & Viral Cottages
            </span>
            <h1
              className="mt-4 text-3xl sm:text-4xl md:text-5xl tracking-tight max-w-2xl"
              style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--paper))", lineHeight: 1.15 }}
            >
              Sleep where the road{" "}
              <span style={{ color: "hsl(var(--primary))" }}>runs out.</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base max-w-xl" style={{ color: "hsl(var(--paper) / 0.6)" }}>
              Bamboo huts over the Umngot, floating huts on Loktak, Apatani homes in Ziro. Call the family directly,
              with no booking platform and no commission.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-transform hover:scale-[1.02]"
                style={{ background: "linear-gradient(135deg, hsl(var(--brand)) 0%, hsl(var(--brand)) 100%)", color: "#FFFFFF" }}
              >
                <Plus className="h-4 w-4" /> Add a Homestay
              </button>
              <p className="text-xs font-mono tabular-nums" style={{ color: "hsl(var(--paper) / 0.45)" }}>
                {stays.length} stays · {statesWithStays.size}/8 states
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="container mx-auto px-4 max-w-5xl py-8 space-y-5">
        {/* State pills */}
        <div
          className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto scrollbar-hide"
          style={{ background: "hsl(var(--foreground) / 0.04)" }}
          role="tablist"
          aria-label="Filter by state"
        >
          {(["all", ...NE_STATES] as const).map((s) => {
            const active = stateFilter === s;
            return (
              <button
                key={s}
                role="tab"
                aria-selected={active}
                onClick={() => setStateFilter(s)}
                className="px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all"
                style={{
                  background: active ? "hsl(var(--card))" : "transparent",
                  color: active ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  boxShadow: active ? "0 1px 3px hsl(var(--espresso) / 0.08)" : "none",
                }}
              >
                {s === "all" ? "All states" : s}
              </button>
            );
          })}
        </div>

        {/* Biker Truth filters */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider mr-1" style={{ color: "hsl(var(--muted-foreground))" }}>
            Biker truth
          </span>
          {BADGE_FILTERS.map(({ key, label, icon: Icon }) => {
            const on = badges.has(key);
            return (
              <button
                key={key}
                aria-pressed={on}
                onClick={() => toggleBadge(key)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
                style={{
                  background: on ? "hsl(var(--brand) / 0.12)" : "hsl(var(--card))",
                  color: on ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                  border: `1px solid ${on ? "hsl(var(--brand) / 0.35)" : "hsl(var(--foreground) / 0.1)"}`,
                }}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            );
          })}
          <div
            className="ml-auto flex items-center p-0.5 rounded-lg"
            style={{ background: "hsl(var(--foreground) / 0.05)" }}
            role="group"
            aria-label="View"
          >
            {(
              [
                ["grid", LayoutGrid, "Grid"],
                ["map", MapIcon, "Map"],
              ] as const
            ).map(([key, Icon, label]) => (
              <button
                key={key}
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all"
                style={{
                  background: view === key ? "hsl(var(--card))" : "transparent",
                  color: view === key ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  boxShadow: view === key ? "0 1px 2px hsl(var(--espresso) / 0.08)" : "none",
                }}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        {view === "map" && (
          <div className="space-y-2">
            <Suspense
              fallback={
                <div className="h-[420px] sm:h-[480px] rounded-2xl animate-pulse" style={{ background: "hsl(var(--foreground) / 0.05)" }} />
              }
            >
              <StaysMap stays={filtered} onVisibleChange={setVisibleIds} />
            </Suspense>
            <p className="text-xs font-mono tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
              {listed.length} of {filtered.length} stays in view · pan or zoom to search an area
            </p>
          </div>
        )}

        {/* Notice while the stays table is not live yet */}
        {!tableReady && (
          <p
            className="flex items-start gap-2 rounded-xl px-4 py-3 text-xs leading-relaxed"
            style={{ background: "hsl(var(--brand) / 0.08)", color: "hsl(var(--primary))" }}
          >
            <Info className="h-4 w-4 shrink-0 mt-px" />
            <span>Stay listings and community submissions open once the stays database goes live.</span>
          </p>
        )}

        {/* Grid */}
        {isLoading && stays.length === 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-80 rounded-2xl animate-pulse" style={{ background: "hsl(var(--foreground) / 0.05)" }} />
            ))}
          </div>
        ) : listed.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {listed.map((stay, i) => (
              <StayCard key={stay.id} stay={stay} index={i} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <SearchX className="h-8 w-8 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
              {view === "map" && filtered.length > 0 ? "No stays in this part of the map" : "No stays match these filters yet"}
            </p>
            <p className="text-xs mt-1 mb-5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Know one? Add it, and it helps the next rider who comes through.
            </p>
            <button
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
            >
              <Plus className="h-4 w-4" /> Add a Homestay
            </button>
          </div>
        )}

        {/* Bikes, cars and drivers (moved here from the planner in P4.1; P5.1 folds them into listings). */}
        <section id="transport" aria-label="Bike and car rentals" className="scroll-mt-24 pt-6">
          <Suspense fallback={<div className="h-64 rounded-2xl animate-pulse" style={{ background: "hsl(var(--foreground) / 0.05)" }} />}>
            <TransportRentals />
          </Suspense>
        </section>
      </div>

      <AddHomestayModal open={addOpen} onOpenChange={setAddOpen} />
      <Footer />
    </div>
  );
};

export default Stays;
