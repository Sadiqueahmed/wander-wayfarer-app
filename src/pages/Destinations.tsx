import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Search, MapPin, Star, Clock, DollarSign, Filter, Heart, Navigation, Calendar,
  Mountain, TreePine, Building, Droplets, Bike, Tent, Eye, Gem, AlertTriangle, Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import SEO from "@/components/SEO";
import PhotoCredit from "@/components/PhotoCredit";
import { creditAt, realImages } from "@/data/placePhotos";

interface Destination {
  id: string;
  name: string;
  description: string | null;
  location: string;
  state: string | null;
  category: string;
  rating: number | null;
  review_count: number | null;
  is_featured: boolean | null;
  entry_fee: string | null;
  best_time: string | null;
  duration: string | null;
  highlights: string[] | null;
  images: string[] | null;
  /** jsonb, aligned with images — see creditAt() */
  image_credits?: unknown;
  discovery_status: string;
  biker_friendly: boolean;
}

const NE_STATES = [
  { id: 'all', label: 'All States', emoji: '🗺️' },
  { id: 'Assam', label: 'Assam', emoji: '🦏' },
  { id: 'Meghalaya', label: 'Meghalaya', emoji: '🌧️' },
  { id: 'Arunachal Pradesh', label: 'Arunachal', emoji: '🏔️' },
  { id: 'Nagaland', label: 'Nagaland', emoji: '🎭' },
  { id: 'Manipur', label: 'Manipur', emoji: '💃' },
  { id: 'Mizoram', label: 'Mizoram', emoji: '⛪' },
  { id: 'Tripura', label: 'Tripura', emoji: '🏛️' },
  { id: 'Sikkim', label: 'Sikkim', emoji: '🙏' },
];

const CATEGORIES = [
  { id: 'all', label: 'All', icon: MapPin },
  { id: 'waterfall', label: 'Waterfalls', icon: Droplets },
  { id: 'adventure', label: 'Treks & Adventure', icon: Mountain },
  { id: 'nature', label: 'Nature & Parks', icon: TreePine },
  { id: 'heritage', label: 'Heritage & Culture', icon: Building },
  { id: 'homestay', label: 'Homestays', icon: Tent },
];

const DISCOVERY_BADGE: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: typeof Star }> = {
  'iconic': { label: 'Iconic', variant: 'default', icon: Star },
  'hidden-gem': { label: 'Hidden Gem', variant: 'secondary', icon: Gem },
  'temporarily-closed': { label: 'Temporarily Closed', variant: 'destructive', icon: AlertTriangle },
};

/* ─── Stagger animation presets ─── */
const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

const Destinations = () => {
  const navigate = useNavigate();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedState, setSelectedState] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showBikerOnly, setShowBikerOnly] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('destinations')
        .select('*')
        .order('rating', { ascending: false });
      setDestinations((data as any) || []);
      setLoading(false);
    };
    fetch();
  }, []);

  const filtered = useMemo(() => {
    return destinations.filter(d => {
      const matchSearch = !searchTerm || 
        d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.description || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchState = selectedState === 'all' || d.state === selectedState;
      const matchCat = selectedCategory === 'all' || d.category === selectedCategory;
      const matchBiker = !showBikerOnly || d.biker_friendly;
      return matchSearch && matchState && matchCat && matchBiker;
    });
  }, [destinations, searchTerm, selectedState, selectedCategory, showBikerOnly]);

  const featured = useMemo(() => destinations.filter(d => d.is_featured), [destinations]);
  const stats = useMemo(() => ({
    total: destinations.length,
    hidden: destinations.filter(d => d.discovery_status === 'hidden-gem').length,
    biker: destinations.filter(d => d.biker_friendly).length,
    states: new Set(destinations.map(d => d.state).filter(Boolean)).size,
  }), [destinations]);

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <SEO
        title="Northeast India Destinations — Hidden Gems & Iconic Spots"
        description="Explore 60+ destinations across Assam, Meghalaya, Arunachal, Nagaland, Manipur, Mizoram, Tripura & Sikkim — from biker-friendly passes to off-the-map hamlets."
      />
      <Header />

      {/* ═══ Hero ═══ */}
      <section className="relative py-20 px-4 bg-gradient-to-br from-[#14120F] via-[#1a1816] to-[#2a2520] overflow-hidden">
        {/* Decorative warm grain overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\' opacity=\'1\'/%3E%3C/svg%3E")' }} />
        <div className="max-w-6xl mx-auto text-center relative z-10">
          <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-stone-400 mb-3">
            Curated Collection
          </p>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl text-white mb-4 leading-[1.1]">
            Discover <span className="italic text-amber-300/90">Northeast India</span>
          </h1>
          <p className="text-stone-400 text-base sm:text-lg max-w-2xl mx-auto mb-8 leading-relaxed">
            {stats.total}+ destinations across {stats.states} states — {stats.hidden} hidden gems waiting to be explored
          </p>

          {/* Search */}
          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-stone-500" />
            <Input
              placeholder="Search waterfalls, treks, villages, passes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-12 h-12 rounded-full bg-white/95 border-0 text-[#14120F] shadow-lg shadow-black/20 placeholder:text-stone-400 focus-visible:ring-amber-300/50"
            />
          </div>

          {/* Stats */}
          <div className="flex justify-center gap-6 sm:gap-10 mt-8 flex-wrap">
            {[
              { n: stats.total, l: 'Destinations' },
              { n: stats.hidden, l: 'Hidden Gems' },
              { n: stats.biker, l: 'Biker Routes' },
              { n: stats.states, l: 'States' },
            ].map(s => (
              <div key={s.l} className="text-center">
                <div className="text-2xl sm:text-3xl font-display text-white">{s.n}+</div>
                <div className="text-[10px] tracking-[0.2em] uppercase text-stone-500 mt-0.5">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ State Filter — Sticky ═══ */}
      <section className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 py-3 overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            {NE_STATES.map(s => (
              <Button
                key={s.id}
                variant={selectedState === s.id ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedState(s.id)}
                className={`rounded-full transition-all duration-200 ${
                  selectedState === s.id
                    ? 'bg-[#14120F] text-white hover:bg-[#14120F]/90 shadow-sm'
                    : 'border-stone-300 text-stone-600 hover:border-stone-400 hover:bg-stone-100'
                }`}
              >
                <span className="mr-1">{s.emoji}</span>{s.label}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* ═══ Category + Biker Filter ═══ */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-6">
          {CATEGORIES.map(c => {
            const Icon = c.icon;
            return (
              <Button
                key={c.id}
                variant={selectedCategory === c.id ? 'default' : 'outline'}
                size="sm"
                className={`text-xs sm:text-sm rounded-full transition-all duration-200 ${
                  selectedCategory === c.id
                    ? 'bg-[#14120F] text-white hover:bg-[#14120F]/90'
                    : 'border-stone-300 text-stone-600 hover:border-stone-400'
                }`}
                onClick={() => setSelectedCategory(c.id)}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1" /><span className="hidden sm:inline">{c.label}</span><span className="sm:hidden">{c.label.split(' ')[0]}</span>
              </Button>
            );
          })}
          <div className="w-full sm:w-auto sm:ml-auto mt-1 sm:mt-0">
            <Button
              variant={showBikerOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowBikerOnly(!showBikerOnly)}
              className={`text-xs sm:text-sm rounded-full transition-all duration-200 ${
                showBikerOnly
                  ? 'bg-amber-700 text-white hover:bg-amber-800'
                  : 'border-stone-300 text-stone-600 hover:border-stone-400'
              }`}
            >
              <Bike className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1" />Biker-Friendly
            </Button>
          </div>
        </div>

        {/* Results count */}
        <p className="text-[11px] tracking-[0.15em] uppercase font-semibold text-stone-500 mb-5">
          Showing {filtered.length} destination{filtered.length !== 1 ? 's' : ''}
          {selectedState !== 'all' && ` in ${NE_STATES.find(s => s.id === selectedState)?.label}`}
        </p>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1,2,3,4,5,6].map(i => (
              <div key={i} className="h-72 animate-pulse rounded-xl bg-stone-200/60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <MapPin className="h-12 w-12 mx-auto mb-3 text-stone-400" />
            <p className="font-display text-xl text-stone-700">No destinations found</p>
            <p className="text-stone-500 text-sm mt-1">Try adjusting your filters or search term.</p>
          </div>
        ) : (
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            key={`${selectedState}-${selectedCategory}-${showBikerOnly}-${searchTerm}`}
          >
            {filtered.map(dest => {
              const badge = DISCOVERY_BADGE[dest.discovery_status] || DISCOVERY_BADGE['iconic'];
              const BadgeIcon = badge.icon;
              return (
                <motion.div key={dest.id} variants={cardVariants}>
                  <Card className="group overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-sm hover:shadow-xl hover:shadow-stone-200/50 transition-all duration-500">
                    {/* Image Container */}
                    <div className="relative h-52 bg-stone-100 overflow-hidden">
                      {/* Fallback sits underneath; the photo (if any) covers it, and hides itself if it fails to load */}
                      <div className="absolute inset-0 bg-gradient-to-br from-[#14120F]/20 to-[#2a2520]/20 flex items-center justify-center pointer-events-none">
                        <MapPin className="h-12 w-12 text-white/20" />
                      </div>
                      {realImages(dest.images)[0] && (
                        <img
                          src={realImages(dest.images)[0]}
                          alt={dest.name}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      )}
                      {/* Hover zoom effect */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                      {/* Discovery Badge — frosted glass */}
                      <div className="absolute top-3 left-3 flex gap-1.5 z-20">
                        <Badge variant={badge.variant} className="text-[10px] backdrop-blur-md bg-white/80 border border-white/30 text-stone-800 shadow-sm">
                          <BadgeIcon className="h-3 w-3 mr-1" />{badge.label}
                        </Badge>
                        {dest.biker_friendly && (
                          <Badge className="bg-amber-100/90 text-amber-800 text-[10px] backdrop-blur-md border border-amber-200/50 shadow-sm">
                            <Bike className="h-3 w-3 mr-1" />Biker
                          </Badge>
                        )}
                      </div>
                      {dest.is_featured && (
                        <Badge className="absolute top-3 right-3 bg-[#14120F]/80 text-amber-300 text-[10px] backdrop-blur-md border border-white/10 shadow-sm z-20">
                          <Sparkles className="h-3 w-3 mr-1" />Featured
                        </Badge>
                      )}
                    </div>

                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-1.5">
                        <h3 className="font-display text-lg text-[#14120F] group-hover:text-amber-800 transition-colors line-clamp-1 leading-tight">
                          {dest.name}
                        </h3>
                        {dest.rating && (
                          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                            <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                            <span className="text-sm font-semibold text-[#14120F]">{dest.rating}</span>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] tracking-wide uppercase text-stone-400 flex items-center mb-2.5">
                        <MapPin className="h-3 w-3 mr-1" />{dest.location}
                      </p>

                      {dest.description && (
                        <p className="text-sm text-stone-600 mb-3 line-clamp-2 leading-relaxed">{dest.description}</p>
                      )}

                      {dest.highlights && dest.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {dest.highlights.slice(0, 3).map((h, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] border-stone-200 text-stone-500 rounded-full">{h}</Badge>
                          ))}
                          {dest.highlights.length > 3 && (
                            <Badge variant="outline" className="text-[10px] border-stone-200 text-stone-500 rounded-full">+{dest.highlights.length - 3}</Badge>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-3 text-[11px] text-stone-400 mb-4 border-t border-stone-100 pt-3">
                        {dest.entry_fee && <span className="flex items-center"><DollarSign className="h-3 w-3 mr-0.5" />{dest.entry_fee}</span>}
                        {dest.duration && <span className="flex items-center"><Clock className="h-3 w-3 mr-0.5" />{dest.duration}</span>}
                        {dest.best_time && <span className="flex items-center"><Calendar className="h-3 w-3 mr-0.5" />{dest.best_time}</span>}
                      </div>

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="flex-1 bg-[#14120F] hover:bg-[#2a2520] text-white rounded-full text-xs shadow-sm"
                          onClick={() => navigate(`/ai-planner?destination=${encodeURIComponent(dest.name)}`)}
                        >
                          <Navigation className="h-3.5 w-3.5 mr-1" />Plan Visit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 border-stone-300 text-stone-600 hover:bg-stone-50 rounded-full text-xs"
                          onClick={() => navigate(`/destinations/${dest.id}`)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />Details
                        </Button>
                      </div>

                      {(() => {
                        const credit = realImages(dest.images)[0] ? creditAt(dest.image_credits, 0) : undefined;
                        return credit ? <PhotoCredit photo={credit} className="mt-3 text-center" /> : null;
                      })()}
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Destinations;
