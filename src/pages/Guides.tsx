import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
  Heart, Share2, Filter, Bike, FileText, Shield, CheckCircle2, Compass,
  Wrench, CloudRain, ArrowRight, Sparkles,
} from "lucide-react";
import { useGuides, useGuideInteractions, useGuideStats } from "@/hooks/useGuides";
import type { Guide } from "@/hooks/useGuides";
import SEO from "@/components/SEO";

const categories = [
  { key: "all", label: "All Guides", icon: BookOpen },
  { key: "bike-expeditions", label: "Bike Expeditions", icon: Bike },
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
  "veteran-biker": { label: "Veteran Biker", color: "hsl(var(--neon-orange, 25 95% 53%))", icon: Bike },
  "verified-local-pilot": { label: "Verified Local Pilot", color: "hsl(142 71% 45%)", icon: CheckCircle2 },
  "community-expert": { label: "Community Expert", color: "hsl(221 83% 53%)", icon: Shield },
};

const difficultyColors: Record<string, string> = {
  beginner: "bg-green-500/10 text-green-600 border-green-500/20",
  intermediate: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  expert: "bg-red-500/10 text-red-600 border-red-500/20",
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
    navigate(`/ai-planner?destination=${encodeURIComponent(dest)}`);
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
    <div className="min-h-screen bg-background">
      <SEO
        title="Travel Guides — Northeast India Bikers, Permits & Itineraries"
        description="In-depth Northeast India guides on bike expeditions, permits, food, photography, and survival tips written by verified locals and veteran riders."
      />
      <Header />

      {/* Hero */}
      <section className="relative py-16 bg-gradient-to-br from-primary/10 via-accent/5 to-background overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImEiIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCI+PHBhdGggZD0iTTAgMGg2MHY2MEgweiIgZmlsbD0ibm9uZSIvPjxjaXJjbGUgY3g9IjMwIiBjeT0iMzAiIHI9IjEiIGZpbGw9InJnYmEoMCwwLDAsMC4wMykiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjYSkiLz48L3N2Zz4=')] opacity-60" />
        <div className="container mx-auto px-4 relative">
          <div className="text-center max-w-3xl mx-auto">
            <Badge className="mb-4 gap-1.5" variant="outline">
              <Sparkles className="h-3 w-3" /> TripWeave Guides
            </Badge>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4">
              Northeast India Knowledge Base
            </h1>
            <p className="text-lg text-muted-foreground mb-8">
              Rider-tested routes, local pilot insights, and community-contributed guides for India's last frontier
            </p>

            <form onSubmit={handleSearch} className="relative max-w-lg mx-auto mb-8">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search guides — Sela Pass, ILP, Monsoon trails..."
                className="pl-10 pr-4 py-3 text-lg"
              />
            </form>

            <div className="flex flex-wrap justify-center gap-4 sm:gap-8 text-sm text-muted-foreground">
              <div><span className="font-semibold text-foreground">{stats?.guides || 0}</span> Guides</div>
              <div><span className="font-semibold text-foreground">{stats?.authors || 0}</span> Authors</div>
              <div><span className="font-semibold text-foreground">8</span> NE States</div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-6 border-b">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap gap-2 justify-center mb-4">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Button
                  key={cat.key}
                  variant={activeCategory === cat.key ? "default" : "outline"}
                  size="sm"
                  className="rounded-full gap-1.5"
                  onClick={() => setActiveCategory(cat.key)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat.label}
                </Button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1.5 justify-center">
            {neStates.map((s) => (
              <Button
                key={s}
                variant={activeState === (s === "All States" ? undefined : s) ? "secondary" : "ghost"}
                size="sm"
                className="text-xs h-7"
                onClick={() => setActiveState(s === "All States" ? undefined : s)}
              >
                {s}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Guide */}
      {featured && !isLoading && (
        <section className="py-12">
          <div className="container mx-auto px-4">
            <div className="text-center mb-8">
              <Badge className="mb-4">Editor's Pick</Badge>
              <h2 className="text-3xl font-bold">Featured Guide</h2>
            </div>

            <Card className="max-w-4xl mx-auto overflow-hidden hover:shadow-lg transition-shadow">
              <div className="md:flex">
                <div className="md:w-1/2 relative">
                  <img src={featured.cover_image || "/placeholder.svg"} alt={featured.title} className="w-full h-64 md:h-full object-cover" loading="lazy" decoding="async" />
                  {featured.difficulty && (
                    <Badge className={`absolute top-3 left-3 ${difficultyColors[featured.difficulty] || ""}`}>
                      {featured.difficulty}
                    </Badge>
                  )}
                </div>
                <div className="md:w-1/2 p-6">
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <Badge variant="secondary">{categories.find(c => c.key === featured.category)?.label || featured.category}</Badge>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="text-sm font-medium">{featured.rating}</span>
                    </div>
                    {featured.state && (
                      <Badge variant="outline" className="gap-1 text-xs">
                        <MapPin className="h-3 w-3" /> {featured.state}
                      </Badge>
                    )}
                  </div>

                  <h3 className="text-2xl font-bold mb-3">{featured.title}</h3>
                  <p className="text-muted-foreground mb-4">{featured.excerpt}</p>

                  <div className="flex items-center gap-3 mb-4">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={featured.author?.avatar_url || "/placeholder.svg"} />
                      <AvatarFallback>{(featured.author?.full_name || "A").substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <span className="text-sm font-medium">{featured.author?.full_name || "TripWeave Author"}</span>
                      <div className="flex items-center gap-2">
                        <AuthorBadge badge={featured.author_badge} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground ml-auto">
                      <Clock className="h-4 w-4" /> {featured.read_time_min} min
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 mb-4">
                    {featured.tags.slice(0, 4).map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs">#{tag}</Badge>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={() => navigate(`/guides/${featured.slug}`)}>Read Full Guide</Button>
                    {featured.destination_preload && (
                      <Button variant="outline" className="gap-1.5" onClick={() => handleLoadItinerary(featured)}>
                        <ArrowRight className="h-4 w-4" /> Load Itinerary
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>
      )}

      {/* Grid */}
      <section className="py-12 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold">
              {activeCategory === "all" ? "Latest Guides" : categories.find(c => c.key === activeCategory)?.label}
            </h2>
            <span className="text-sm text-muted-foreground">{gridGuides.length} guide{gridGuides.length !== 1 ? "s" : ""}</span>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <Skeleton className="h-48 w-full" />
                  <div className="p-4 space-y-3">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : gridGuides.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="text-lg font-medium">No guides found</p>
              <p className="text-sm">Try a different category or search term</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridGuides.map((guide) => (
                <GuideCard
                  key={guide.id}
                  guide={guide}
                  onLike={() => toggleLike.mutate({ guideId: guide.id, liked: guide.user_has_liked || false })}
                  onLoadItinerary={() => handleLoadItinerary(guide)}
                  AuthorBadge={AuthorBadge}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-gradient-to-r from-primary to-accent text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Share Your Knowledge</h2>
          <p className="text-xl mb-8 opacity-90">
            Convert your trip diary into a guide and help fellow travelers explore the Northeast
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Button variant="secondary" size="lg" onClick={() => navigate("/guides/write")}>
              <BookOpen className="h-5 w-5 mr-2" /> Write a Guide
            </Button>
            <Button variant="outline" size="lg" className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10">
              <Bike className="h-5 w-5 mr-2" /> Submit a Route
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

/* ----- Guide Card Component ----- */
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
    <Card className="overflow-hidden hover:shadow-lg transition-shadow group">
      <div className="relative">
        <img
          src={guide.cover_image || "/placeholder.svg"}
          alt={guide.title}
          className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Badge className="bg-background/90 text-foreground backdrop-blur-sm gap-1">
            <CatIcon className="h-3 w-3" /> {catLabel}
          </Badge>
          {guide.difficulty && (
            <Badge className={`backdrop-blur-sm ${difficultyColors[guide.difficulty] || ""}`}>
              {guide.difficulty}
            </Badge>
          )}
        </div>
        <div className="absolute top-3 right-3 flex gap-1">
          <Button
            variant="ghost" size="sm"
            className={`h-8 w-8 p-0 bg-background/90 backdrop-blur-sm hover:bg-background ${guide.user_has_liked ? "text-destructive" : ""}`}
            onClick={(e) => { e.stopPropagation(); onLike(); }}
          >
            <Heart className={`h-4 w-4 ${guide.user_has_liked ? "fill-current" : ""}`} />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 bg-background/90 backdrop-blur-sm hover:bg-background">
            <Share2 className="h-4 w-4" />
          </Button>
        </div>
        {guide.state && (
          <div className="absolute bottom-3 left-3">
            <Badge variant="outline" className="bg-background/80 backdrop-blur-sm text-xs gap-1">
              <MapPin className="h-3 w-3" /> {guide.state}
            </Badge>
          </div>
        )}
      </div>

      <CardHeader className="pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
            <span className="text-sm font-medium">{guide.rating}</span>
            <span className="text-xs text-muted-foreground">({guide.views_count.toLocaleString()} views)</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" /> {guide.read_time_min} min
          </div>
        </div>
        <CardTitle className="text-lg leading-tight line-clamp-2">{guide.title}</CardTitle>
      </CardHeader>

      <CardContent className="pt-0">
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{guide.excerpt}</p>

        <div className="flex items-center gap-2 mb-3">
          <Avatar className="h-6 w-6">
            <AvatarImage src={guide.author?.avatar_url || "/placeholder.svg"} />
            <AvatarFallback className="text-[10px]">{(guide.author?.full_name || "A").substring(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-sm font-medium flex items-center gap-1">
              {guide.author?.full_name || "TripWeave Author"}
              {guide.author?.is_verified && <CheckCircle2 className="h-3 w-3 text-primary fill-primary/20" />}
            </span>
            <AuthorBadge badge={guide.author_badge} />
          </div>
        </div>

        <div className="flex flex-wrap gap-1 mb-4">
          {guide.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="outline" className="text-xs">#{tag}</Badge>
          ))}
          {guide.tags.length > 3 && (
            <Badge variant="outline" className="text-xs">+{guide.tags.length - 3}</Badge>
          )}
        </div>

        <div className="flex gap-2">
          <Button className="flex-1" variant="outline" onClick={() => navigate(`/guides/${guide.slug}`)}>Read Guide</Button>
          {guide.destination_preload && (
            <Button size="sm" className="gap-1" onClick={onLoadItinerary}>
              <ArrowRight className="h-3.5 w-3.5" /> Load Route
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default Guides;
