import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Search, Clock, MapPin, Star, BookOpen, Camera, Mountain, Utensils,
  Heart, Filter, Bike, FileText, Shield, CheckCircle2, Compass,
  Wrench, CloudRain, ArrowRight, Sparkles,
} from "lucide-react";
import { useGuides, useGuideInteractions, useGuideStats } from "@/hooks/useGuides";
import type { Guide } from "@/hooks/useGuides";
import SEO from "@/components/SEO";

/* ─── Animation presets ─── */
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.07, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const },
  }),
};

const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};

const categories = [
  { key: "all", label: "All Guides", icon: BookOpen },
  { key: "bike-expeditions", label: "Bike trips", icon: Bike },
  { key: "bike-maintenance", label: "Bike Maintenance", icon: Wrench },
  { key: "itinerary", label: "Itineraries", icon: Compass },
  { key: "permits-logistics", label: "Permits & Logistics", icon: FileText },
  { key: "food-culture", label: "Food & Culture", icon: Utensils },
  { key: "photography", label: "Photography", icon: Camera },
];

const neStates = [
  "All States", "Assam", "Meghalaya", "Arunachal Pradesh", "Nagaland",
  "Manipur", "Mizoram", "Tripura", "Sikkim",
];

const badgeConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  "veteran-biker": { label: "Veteran Biker", color: "hsl(var(--primary))", icon: Bike },
  "verified-local-pilot": { label: "Verified local guide", color: "hsl(142 71% 45%)", icon: CheckCircle2 },
  "community-expert": { label: "Community Expert", color: "hsl(221 83% 53%)", icon: Shield },
};

const difficultyColors: Record<string, string> = {
  beginner: "bg-safe/10 text-safe border-safe/20",
  intermediate: "bg-brand/10 text-primary border-brand/20",
  expert: "bg-danger/10 text-danger border-danger/20",
};

const Guides = () => {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState("all");
  const [activeState, setActiveState] = useState<string | undefined>();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const { data: guides, isLoading } = useGuides(
    activeCategory,
    activeState,
    searchQuery || undefined
  );
  const { data: stats } = useGuideStats();
  const { toggleLike } = useGuideInteractions();

  const featured = guides?.find((g) => g.is_featured);
  const gridGuides = guides?.filter((g) => g.id !== featured?.id) || [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput);
  };

  const handleLoadItinerary = (guide: Guide) => {
    const dest = guide.destination_preload || guide.title;
    navigate(`/plan?to=${encodeURIComponent(dest)}`);
  };

  const AuthorBadge = ({ badge }: { badge: string | null }) => {
    if (!badge || !badgeConfig[badge]) return null;
    const cfg = badgeConfig[badge];
    const Icon = cfg.icon;
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
        style={{ borderColor: cfg.color + "40", backgroundColor: cfg.color + "15", color: cfg.color }}
      >
        <Icon className="h-2.5 w-2.5" />
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <SEO
        title="Travel Guides — Northeast India Bikers, Permits & Itineraries"
        description="In-depth Northeast India guides on bike trips, permits, food, photography, and survival tips written by verified locals and veteran riders."
      />
      <Header />

      {/* ═══ ESPRESSO HERO ═══ */}
      <section
        className="relative overflow-hidden grain"
        style={{
          background: "linear-gradient(160deg, hsl(var(--espresso)) 0%, hsl(var(--espresso)) 60%, hsl(var(--espresso)) 100%)",
          paddingTop: "5rem",
          paddingBottom: "4.5rem",
        }}
      >
        {/* Warm glow */}
        <div
          className="absolute pointer-events-none"
          style={{
            top: "-25%",
            left: "-8%",
            width: "500px",
            height: "500px",
            borderRadius: "50%",
            background: "radial-gradient(circle, hsl(var(--brand) / 0.1) 0%, transparent 70%)",
            filter: "blur(50px)",
          }}
        />

        <div className="container mx-auto px-4 relative z-10">
          <motion.div
            className="text-center max-w-3xl mx-auto"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.div variants={fadeUp} custom={0}>
              <Badge
                className="mb-4 px-4 py-1.5 text-xs font-medium tracking-wider uppercase border-0"
                style={{
                  background: "hsl(var(--brand) / 0.15)",
                  color: "hsl(35, 60%, 70%)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Sparkles className="h-3 w-3 mr-1.5" />
                TripWeave Guides
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              custom={1}
              className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4"
              style={{
                fontFamily: "'DM Serif Display', serif",
                color: "hsl(var(--paper))",
                lineHeight: 1.15,
              }}
            >
              Northeast India{" "}
              <span
                style={{
                  background: "linear-gradient(135deg, hsl(35, 90%, 65%), hsl(var(--brand)))",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Knowledge Base
              </span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              custom={2}
              className="text-lg max-w-xl mx-auto mb-8"
              style={{ color: "hsl(var(--paper) / 0.8)" }}
            >
              Rider-tested routes, local pilot insights, and community-contributed guides for India's last frontier
            </motion.p>

            <motion.form
              variants={fadeUp}
              custom={3}
              onSubmit={handleSearch}
              className="relative max-w-lg mx-auto mb-8"
            >
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5"
                style={{ color: "hsl(var(--muted-foreground))" }}
              />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search guides — Sela Pass, ILP, Monsoon trails..."
                className="w-full pl-12 pr-4 py-3.5 text-base rounded-xl border-0"
                style={{
                  background: "hsl(var(--paper) / 0.1)",
                  color: "hsl(var(--paper))",
                  backdropFilter: "blur(12px)",
                  border: "1px solid hsla(35, 40%, 60%, 0.2)",
                }}
              />
            </motion.form>

            <motion.div
              variants={fadeUp}
              custom={4}
              className="flex flex-wrap justify-center gap-6 sm:gap-10 text-sm"
            >
              {[
                { value: stats?.guides || 0, label: "Guides" },
                { value: stats?.authors || 0, label: "Authors" },
                { value: 8, label: "NE States" },
              ].map((stat) => (
                <div key={stat.label} className="text-center">
                  <div
                    className="text-2xl font-bold"
                    style={{
                      background: "linear-gradient(135deg, hsl(35, 90%, 70%), hsl(var(--brand)))",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {stat.value}
                  </div>
                  <div style={{ color: "hsla(35, 20%, 70%, 0.7)" }}>{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ═══ STICKY CATEGORY FILTER BAR ═══ */}
      <div
        className="sticky top-0 z-30 border-b"
        style={{
          background: "hsl(var(--paper) / 0.88)",
          backdropFilter: "blur(16px) saturate(1.6)",
          WebkitBackdropFilter: "blur(16px) saturate(1.6)",
          borderColor: "hsl(var(--muted))",
        }}
      >
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-wrap gap-2 justify-center mb-2.5">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  onClick={() => setActiveCategory(cat.key)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200"
                  style={{
                    background: isActive
                      ? "linear-gradient(135deg, hsl(30, 50%, 18%), hsl(25, 55%, 14%))"
                      : "hsl(35, 20%, 94%)",
                    color: isActive ? "hsl(var(--paper))" : "hsl(var(--muted-foreground))",
                    boxShadow: isActive
                      ? "0 3px 10px hsla(30, 50%, 18%, 0.25)"
                      : "none",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1.5 justify-center">
            {neStates.map((s) => {
              const isActive = activeState === (s === "All States" ? undefined : s);
              const isAllActive = s === "All States" && !activeState;
              return (
                <button
                  key={s}
                  onClick={() => setActiveState(s === "All States" ? undefined : s)}
                  className="px-3 py-1 rounded-md text-xs font-medium transition-all duration-200"
                  style={{
                    background: isActive || isAllActive ? "hsl(var(--muted))" : "transparent",
                    color: isActive || isAllActive ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  }}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ═══ FEATURED GUIDE ═══ */}
      {featured && !isLoading && (
        <section className="py-14" style={{ background: "hsl(var(--background))" }}>
          <div className="container mx-auto px-4">
            <motion.div
              className="text-center mb-8"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
            >
              <motion.div variants={fadeUp}>
                <Badge
                  className="mb-3 px-3 py-1 text-xs font-semibold border-0"
                  style={{
                    background: "linear-gradient(135deg, hsl(var(--brand)), hsl(var(--brand)))",
                    color: "#fff",
                  }}
                >
                  Editor's Pick
                </Badge>
              </motion.div>
              <motion.h2
                variants={fadeUp}
                custom={1}
                className="text-3xl font-bold"
                style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--foreground))" }}
              >
                Featured Guide
              </motion.h2>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] }}
            >
              <Card
                className="max-w-4xl mx-auto overflow-hidden border-0 transition-shadow duration-300 hover:shadow-xl"
                style={{
                  background: "hsl(var(--card))",
                  boxShadow: "0 1px 3px hsl(var(--espresso) / 0.08), 0 8px 32px hsl(var(--espresso) / 0.06)",
                  borderRadius: "1rem",
                }}
              >
                <div className="md:flex">
                  <div className="md:w-1/2 relative overflow-hidden">
                    <img
                      src={featured.cover_image || "/placeholder.svg"}
                      alt={featured.title}
                      className="w-full h-64 md:h-full object-cover transition-transform duration-500 hover:scale-105"
                      loading="lazy"
                      decoding="async"
                    />
                    {featured.difficulty && (
                      <Badge className={`absolute top-3 left-3 ${difficultyColors[featured.difficulty] || ""}`}>
                        {featured.difficulty}
                      </Badge>
                    )}
                  </div>
                  <div className="md:w-1/2 p-7">
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <span
                        className="text-xs px-2.5 py-1 rounded-md font-semibold"
                        style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                      >
                        {categories.find(c => c.key === featured.category)?.label || featured.category}
                      </span>
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 fill-brand text-primary" />
                        <span className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
                          {featured.rating}
                        </span>
                      </div>
                      {featured.state && (
                        <span
                          className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md"
                          style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                        >
                          <MapPin className="h-3 w-3" /> {featured.state}
                        </span>
                      )}
                    </div>

                    <h3
                      className="text-2xl font-bold mb-3"
                      style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--foreground))" }}
                    >
                      {featured.title}
                    </h3>
                    <p className="mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {featured.excerpt}
                    </p>

                    <div className="flex items-center gap-3 mb-4">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={featured.author?.avatar_url || "/placeholder.svg"} />
                        <AvatarFallback>{(featured.author?.full_name || "A").substring(0, 2)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <span className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
                          {featured.author?.full_name || "TripWeave Author"}
                        </span>
                        <div className="flex items-center gap-2">
                          <AuthorBadge badge={featured.author_badge} />
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-1 text-sm ml-auto"
                        style={{ color: "hsl(var(--muted-foreground))" }}
                      >
                        <Clock className="h-4 w-4" /> {featured.read_time_min} min
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {featured.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="text-xs px-2 py-0.5 rounded-md font-medium"
                          style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <Button
                        className="flex-1 h-10 rounded-xl font-semibold border-0"
                        style={{
                          background: "linear-gradient(135deg, hsl(var(--espresso)), hsl(var(--espresso)))",
                          color: "hsl(var(--paper))",
                        }}
                        onClick={() => navigate(`/guides/${featured.slug}`)}
                      >
                        Read Full Guide
                      </Button>
                      {featured.destination_preload && (
                        <Button
                          variant="outline"
                          className="gap-1.5 rounded-xl"
                          style={{ borderColor: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
                          onClick={() => handleLoadItinerary(featured)}
                        >
                          <ArrowRight className="h-4 w-4" /> Load Itinerary
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </section>
      )}

      {/* ═══ GUIDE GRID ═══ */}
      <section className="py-14" style={{ background: "hsl(var(--card))" }}>
        <div className="container mx-auto px-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-8">
            <h2
              className="text-2xl sm:text-3xl font-bold"
              style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--foreground))" }}
            >
              {activeCategory === "all" ? "Latest Guides" : categories.find(c => c.key === activeCategory)?.label}
            </h2>
            <span className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
              {gridGuides.length} guide{gridGuides.length !== 1 ? "s" : ""}
            </span>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="overflow-hidden border-0" style={{ borderRadius: "1rem", background: "hsl(var(--card))" }}>
                  <Skeleton className="h-48 w-full" />
                  <div className="p-5 space-y-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : gridGuides.length === 0 ? (
            <motion.div
              className="text-center py-16 rounded-2xl"
              style={{ background: "hsl(var(--card))" }}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <BookOpen className="h-12 w-12 mx-auto mb-3" style={{ color: "hsl(35, 15%, 75%)" }} />
              <p className="text-lg font-semibold" style={{ color: "hsl(var(--foreground))" }}>No guides found</p>
              <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                Try a different category or search term
              </p>
            </motion.div>
          ) : (
            <motion.div
              className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={containerVariants}
            >
              {gridGuides.map((guide) => (
                <GuideCard
                  key={guide.id}
                  guide={guide}
                  onLike={() => toggleLike.mutate({ guideId: guide.id, liked: guide.user_has_liked || false })}
                  onLoadItinerary={() => handleLoadItinerary(guide)}
                  AuthorBadge={AuthorBadge}
                />
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* ═══ CTA ═══ */}
      <section
        className="relative overflow-hidden grain"
        style={{
          background: "linear-gradient(160deg, hsl(var(--espresso)) 0%, hsl(var(--espresso)) 100%)",
          paddingTop: "4.5rem",
          paddingBottom: "4.5rem",
        }}
      >
        <div className="container mx-auto px-4 text-center relative z-10">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.h2
              variants={fadeUp}
              className="text-3xl font-bold mb-4"
              style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--paper))" }}
            >
              Share Your Knowledge
            </motion.h2>
            <motion.p
              variants={fadeUp}
              custom={1}
              className="text-xl mb-8 max-w-lg mx-auto"
              style={{ color: "hsl(var(--paper) / 0.8)" }}
            >
              Convert your trip diary into a guide and help fellow travelers explore the Northeast
            </motion.p>
            <motion.div variants={fadeUp} custom={2} className="flex gap-3 justify-center flex-wrap">
              <Button
                size="lg"
                className="rounded-xl font-semibold border-0 h-12 px-6"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--brand)), hsl(var(--brand)))",
                  color: "#fff",
                  boxShadow: "0 4px 14px hsl(var(--brand) / 0.35)",
                }}
                onClick={() => navigate("/guides/write")}
              >
                <BookOpen className="h-5 w-5 mr-2" /> Write a Guide
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="rounded-xl font-medium h-12 px-6"
                style={{
                  borderColor: "hsla(35, 40%, 60%, 0.3)",
                  color: "hsl(var(--paper))",
                }}
                onClick={() => {}}
              >
                <Bike className="h-5 w-5 mr-2" /> Submit a Route
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

/* ─── Guide Card Component ─── */
interface GuideCardProps {
  guide: Guide;
  onLike: () => void;
  onLoadItinerary: () => void;
  AuthorBadge: React.FC<{ badge: string | null }>;
}

const GuideCard = ({ guide, onLike, onLoadItinerary, AuthorBadge }: GuideCardProps) => {
  const navigate = useNavigate();
  const catLabel = categories.find((c) => c.key === guide.category)?.label || guide.category;
  const CatIcon = categories.find((c) => c.key === guide.category)?.icon || BookOpen;

  return (
    <motion.div variants={cardVariants}>
      <Card
        className="overflow-hidden border-0 group transition-shadow duration-300 hover:shadow-xl h-full flex flex-col"
        style={{
          background: "hsl(var(--card))",
          boxShadow: "0 1px 3px hsl(var(--espresso) / 0.06), 0 4px 16px hsl(var(--espresso) / 0.04)",
          borderRadius: "1rem",
        }}
      >
        <div className="relative overflow-hidden">
          <img
            src={guide.cover_image || "/placeholder.svg"}
            alt={guide.title}
            className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
          <div className="absolute top-3 left-3 flex gap-1.5">
            <span
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold"
              style={{
                background: "hsl(var(--paper) / 0.92)",
                backdropFilter: "blur(8px)",
                color: "hsl(var(--foreground))",
              }}
            >
              <CatIcon className="h-3 w-3" /> {catLabel}
            </span>
            {guide.difficulty && (
              <Badge className={`backdrop-blur-sm ${difficultyColors[guide.difficulty] || ""}`}>
                {guide.difficulty}
              </Badge>
            )}
          </div>
          <div className="absolute top-3 right-3 flex gap-1">
            <button
              className="h-8 w-8 rounded-lg flex items-center justify-center transition-colors"
              style={{
                background: "hsl(var(--paper) / 0.92)",
                backdropFilter: "blur(8px)",
                // The chip is always paper, so its icon uses fixed dark colours in both themes.
                color: guide.user_has_liked ? "hsl(0 74% 42%)" : "hsl(var(--espresso) / 0.75)",
              }}
              aria-label={guide.user_has_liked ? "Unlike guide" : "Like guide"}
              aria-pressed={!!guide.user_has_liked}
              onClick={(e) => { e.stopPropagation(); onLike(); }}
            >
              <Heart className={`h-4 w-4 ${guide.user_has_liked ? "fill-current" : ""}`} />
            </button>
          </div>
          {guide.state && (
            <div className="absolute bottom-3 left-3">
              <span
                className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-lg font-medium"
                style={{
                  background: "hsl(var(--paper) / 0.85)",
                  backdropFilter: "blur(8px)",
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                <MapPin className="h-3 w-3" /> {guide.state}
              </span>
            </div>
          )}
        </div>

        <CardHeader className="pb-3 pt-5 px-5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-brand text-primary" />
              <span className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
                {guide.rating}
              </span>
              <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                ({guide.views_count.toLocaleString()} views)
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
              <Clock className="h-3 w-3" /> {guide.read_time_min} min
            </div>
          </div>
          <CardTitle
            className="text-lg leading-tight line-clamp-2"
            style={{ color: "hsl(var(--foreground))" }}
          >
            {guide.title}
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-0 px-5 pb-5 flex-1 flex flex-col">
          <p className="text-sm mb-4 line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>
            {guide.excerpt}
          </p>

          <div className="flex items-center gap-2 mb-3">
            <Avatar className="h-6 w-6">
              <AvatarImage src={guide.author?.avatar_url || "/placeholder.svg"} />
              <AvatarFallback className="text-[10px]">
                {(guide.author?.full_name || "A").substring(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="text-sm font-medium flex items-center gap-1" style={{ color: "hsl(var(--foreground))" }}>
                {guide.author?.full_name || "TripWeave Author"}
                {guide.author?.is_verified && (
                  <CheckCircle2 className="h-3 w-3" style={{ color: "hsl(var(--safe))" }} />
                )}
              </span>
              <AuthorBadge badge={guide.author_badge} />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {guide.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-xs px-2 py-0.5 rounded-md font-medium"
                style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
              >
                #{tag}
              </span>
            ))}
            {guide.tags.length > 3 && (
              <span
                className="text-xs px-2 py-0.5 rounded-md font-medium"
                style={{ background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}
              >
                +{guide.tags.length - 3}
              </span>
            )}
          </div>

          <div className="flex gap-2 mt-auto">
            <Button
              className="flex-1 rounded-xl font-medium h-9"
              variant="outline"
              style={{ borderColor: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
              onClick={() => navigate(`/guides/${guide.slug}`)}
            >
              Read Guide
            </Button>
            {guide.destination_preload && (
              <Button
                size="sm"
                className="gap-1 rounded-xl font-medium border-0 h-9"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--espresso)), hsl(var(--espresso)))",
                  color: "hsl(var(--paper))",
                }}
                onClick={onLoadItinerary}
              >
                <ArrowRight className="h-3.5 w-3.5" /> Load Route
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default Guides;
