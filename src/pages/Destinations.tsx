import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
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
    <div className="min-h-screen bg-background">
      <SEO
        title="Northeast India Destinations — Hidden Gems & Iconic Spots"
        description="Explore 60+ destinations across Assam, Meghalaya, Arunachal, Nagaland, Manipur, Mizoram, Tripura & Sikkim — from biker-friendly passes to off-the-map hamlets."
      />
      <Header />

      {/* Hero */}
      <section className="relative py-16 px-4 bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--river))]">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-3">
            Discover <span className="text-primary">Northeast India</span>
          </h1>
          <p className="text-white/80 text-lg max-w-2xl mx-auto mb-6">
            {stats.total}+ destinations across {stats.states} states — {stats.hidden} hidden gems waiting to be explored
          </p>
          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Search waterfalls, treks, villages, passes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-12 h-12 rounded-full bg-white/95 border-0 text-foreground"
            />
          </div>

          {/* Stats */}
          <div className="flex justify-center gap-4 sm:gap-6 mt-6 flex-wrap">
            {[
              { n: stats.total, l: 'Destinations' },
              { n: stats.hidden, l: 'Hidden Gems' },
              { n: stats.biker, l: 'Biker Routes' },
              { n: stats.states, l: 'States' },
            ].map(s => (
              <div key={s.l} className="text-center">
                <div className="text-xl sm:text-2xl font-bold text-white">{s.n}+</div>
                <div className="text-[10px] sm:text-xs text-white/70">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* State Filter */}
      <section className="sticky top-0 z-30 bg-background border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            {NE_STATES.map(s => (
              <Button key={s.id} variant={selectedState === s.id ? 'default' : 'outline'} size="sm"
                onClick={() => setSelectedState(s.id)}>
                <span className="mr-1">{s.emoji}</span>{s.label}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* Category + Biker Filter */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-6">
          {CATEGORIES.map(c => {
            const Icon = c.icon;
            return (
              <Button key={c.id} variant={selectedCategory === c.id ? 'default' : 'outline'} size="sm"
                className="text-xs sm:text-sm"
                onClick={() => setSelectedCategory(c.id)}>
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1" /><span className="hidden sm:inline">{c.label}</span><span className="sm:hidden">{c.label.split(' ')[0]}</span>
              </Button>
            );
          })}
          <div className="w-full sm:w-auto sm:ml-auto mt-1 sm:mt-0">
            <Button variant={showBikerOnly ? 'default' : 'outline'} size="sm"
              onClick={() => setShowBikerOnly(!showBikerOnly)}
              className={`text-xs sm:text-sm ${showBikerOnly ? 'bg-secondary text-secondary-foreground' : ''}`}>
              <Bike className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1" />Biker-Friendly
            </Button>
          </div>
        </div>

        {/* Results count */}
        <p className="text-sm text-muted-foreground mb-4">
          Showing {filtered.length} destination{filtered.length !== 1 ? 's' : ''}
          {selectedState !== 'all' && ` in ${NE_STATES.find(s => s.id === selectedState)?.label}`}
        </p>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1,2,3,4,5,6].map(i => (
              <Card key={i} className="h-72 animate-pulse bg-muted" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <MapPin className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
            <p className="text-lg font-semibold">No destinations found</p>
            <p className="text-muted-foreground">Try adjusting your filters or search term.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(dest => {
              const badge = DISCOVERY_BADGE[dest.discovery_status] || DISCOVERY_BADGE['iconic'];
              const BadgeIcon = badge.icon;
              return (
                <Card key={dest.id} className="group hover:shadow-lg transition-all overflow-hidden">
                  <div className="relative h-48 bg-muted overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--forest))]/30 to-[hsl(var(--river))]/30 flex items-center justify-center">
                      <MapPin className="h-12 w-12 text-white/40" />
                    </div>
                    {/* Discovery Badge */}
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <Badge variant={badge.variant} className="text-xs">
                        <BadgeIcon className="h-3 w-3 mr-1" />{badge.label}
                      </Badge>
                      {dest.biker_friendly && (
                        <Badge className="bg-secondary text-secondary-foreground text-xs">
                          <Bike className="h-3 w-3 mr-1" />Biker
                        </Badge>
                      )}
                    </div>
                    {dest.is_featured && (
                      <Badge className="absolute top-3 right-3 bg-primary text-primary-foreground text-xs">
                        <Sparkles className="h-3 w-3 mr-1" />Featured
                      </Badge>
                    )}
                  </div>

                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-1">
                      <h3 className="font-semibold text-base group-hover:text-primary transition-colors line-clamp-1">
                        {dest.name}
                      </h3>
                      {dest.rating && (
                        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                          <Star className="h-3.5 w-3.5 text-primary fill-primary" />
                          <span className="text-sm font-medium">{dest.rating}</span>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground flex items-center mb-2">
                      <MapPin className="h-3 w-3 mr-1" />{dest.location}
                    </p>

                    {dest.description && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{dest.description}</p>
                    )}

                    {dest.highlights && dest.highlights.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {dest.highlights.slice(0, 3).map((h, i) => (
                          <Badge key={i} variant="outline" className="text-xs">{h}</Badge>
                        ))}
                        {dest.highlights.length > 3 && (
                          <Badge variant="outline" className="text-xs">+{dest.highlights.length - 3}</Badge>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                      {dest.entry_fee && <span className="flex items-center"><DollarSign className="h-3 w-3 mr-0.5" />{dest.entry_fee}</span>}
                      {dest.duration && <span className="flex items-center"><Clock className="h-3 w-3 mr-0.5" />{dest.duration}</span>}
                      {dest.best_time && <span className="flex items-center"><Calendar className="h-3 w-3 mr-0.5" />{dest.best_time}</span>}
                    </div>

                    <div className="flex gap-2">
                      <Button size="sm" className="flex-1" onClick={() => navigate(`/ai-planner?destination=${encodeURIComponent(dest.name)}`)}>
                        <Navigation className="h-3.5 w-3.5 mr-1" />Plan Visit
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => navigate(`/destinations/${dest.id}`)}>
                        <Eye className="h-3.5 w-3.5 mr-1" />Details
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Destinations;
