import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { geocodeAddress } from '@/lib/mapsService';
import { supabase } from "@/integrations/supabase/client";
import mapboxgl from "mapbox-gl";
import 'mapbox-gl/dist/mapbox-gl.css';
import { MAPBOX_TOKEN, isMapboxConfigured, MAP_STYLES } from "@/config/mapbox";
import { createMapSafely } from "@/lib/mapbox/gl";
import MapUnavailable from "@/components/maps/MapUnavailable";
import { searchPlaces } from "@/lib/mapbox/geocoding";
import { toast } from "sonner";
import SEO from "@/components/SEO";
import PhotoCredit from "@/components/PhotoCredit";
import { creditAt, realImages } from "@/data/placePhotos";
import {
  MapPin, Star, Clock, DollarSign, Calendar, Bike, Navigation,
  ArrowLeft, Gem, AlertTriangle, Sparkles, Share2, Heart,
  ChevronLeft, ChevronRight, X, Send, Eye, Mountain
} from "lucide-react";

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
  coordinates: any;
}

interface Review {
  id: string;
  rating: number;
  review_text: string | null;
  created_at: string;
  user_id: string;
  trip_id: string;
  profiles?: { full_name: string | null; avatar_url: string | null } | null;
}

const DISCOVERY_BADGE: Record<string, { label: string; color: string; icon: typeof Star }> = {
  iconic: { label: "Iconic", color: "bg-primary text-primary-foreground", icon: Star },
  "hidden-gem": { label: "Hidden Gem", color: "bg-accent text-accent-foreground", icon: Gem },
  "temporarily-closed": { label: "Temporarily Closed", color: "bg-destructive text-destructive-foreground", icon: AlertTriangle },
};

/* ─── Animation presets ─── */
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const },
  }),
};

const DestinationDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [dest, setDest] = useState<Destination | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [newRating, setNewRating] = useState(5);
  const [newReviewText, setNewReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [related, setRelated] = useState<Destination[]>([]);
  const [nearby, setNearby] = useState<Destination[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!id) return;
    fetchDestination();
  }, [id]);

  const fetchDestination = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("destinations")
      .select("*")
      .eq("id", id!)
      .single();

    if (error || !data) {
      navigate("/explore");
      return;
    }
    setDest(data as any);
    fetchRelated(data.state, data.category, data.id);
    fetchNearby(data.id);
    setLoading(false);
  };

  const fetchRelated = async (state: string | null, category: string, currentId: string) => {
    const { data } = await supabase
      .from("destinations")
      .select("*")
      .neq("id", currentId)
      .or(`state.eq.${state},category.eq.${category}`)
      .limit(4);
    if (data) setRelated(data as any);
  };

  const fetchNearby = async (destId: string) => {
    const { data } = await supabase.rpc("nearby_destinations", {
      _destination_id: destId,
      _radius_km: 100,
    });
    if (data) setNearby(data as any);
  };

  // Load map once destination is ready
  useEffect(() => {
    if (!dest || !mapRef.current) return;

    // Try to parse coordinates from the point type
    let lat = 25.5;
    let lng = 91.8;
    if (dest.coordinates) {
      // Supabase point format: "(lng,lat)" or object {x, y}
      const c = dest.coordinates;
      if (typeof c === "string") {
        const match = c.match(/\(([^,]+),([^)]+)\)/);
        if (match) { lng = parseFloat(match[1]); lat = parseFloat(match[2]); }
      } else if (c && typeof c === "object" && "x" in c) {
        lng = (c as any).x; lat = (c as any).y;
      }
    }

    if (!mapRef.current || !isMapboxConfigured) return;
    mapboxgl.accessToken = MAPBOX_TOKEN;

    const mapInstance = createMapSafely({
      container: mapRef.current,
      style: MAP_STYLES.outdoors,
      center: [lng, lat],
      zoom: 12,
    });
    if (!mapInstance) {
      setMapUnavailable(true);
      return;
    }

    mapInstance.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    const marker = new mapboxgl.Marker({ color: "hsl(var(--safe))" })
      .setLngLat([lng, lat])
      .addTo(mapInstance);

    // If coordinates look like defaults, geocode the location name with Mapbox
    if (lat === 25.5 && lng === 91.8 && dest.location) {
      searchPlaces(`${dest.name}, ${dest.location}`, { limit: 1 })
        .then((results) => {
          if (results.length > 0) {
            const first = results[0];
            mapInstance.setCenter([first.lng, first.lat]);
            marker.setLngLat([first.lng, first.lat]);
          }
        })
        .catch(() => {});
    }

    return () => {
      marker.remove();
      mapInstance.remove();
    };
  }, [dest]);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: dest?.name, text: dest?.description || "", url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  const submitReview = async () => {
    if (!userId) { toast.error("Please log in to submit a review."); return; }
    if (!newReviewText.trim()) { toast.error("Please write a review."); return; }
    setSubmitting(true);

    // We need a trip_id — create a placeholder or use a dummy approach
    // For now, insert into trip_reviews with the destination name as context
    const { data: trips } = await supabase
      .from("trips")
      .select("id")
      .eq("user_id", userId)
      .limit(1);

    if (!trips || trips.length === 0) {
      toast.error("Create a trip first to leave a review.");
      setSubmitting(false);
      return;
    }

    const { error } = await supabase.from("trip_reviews").insert({
      trip_id: trips[0].id,
      user_id: userId,
      rating: newRating,
      review_text: `[${dest?.name}] ${newReviewText}`,
    });

    if (error) {
      toast.error("Failed to submit review.");
    } else {
      toast.success("Review submitted!");
      setNewReviewText("");
      setNewRating(5);
      // Refresh reviews
      fetchReviewsForDest();
    }
    setSubmitting(false);
  };

  const fetchReviewsForDest = async () => {
    if (!dest) return;
    // Get reviews that mention this destination
    const { data } = await supabase
      .from("trip_reviews")
      .select("*, profiles:profiles!trip_reviews_user_id_fkey(full_name, avatar_url)")
      .ilike("review_text", `%[${dest.name}]%`)
      .order("created_at", { ascending: false })
      .limit(20);
    // profiles join may fail if FK doesn't exist, handle gracefully
    if (data) setReviews(data as any);
  };

  useEffect(() => {
    if (dest) fetchReviewsForDest();
  }, [dest]);

  if (loading || !dest) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground text-sm">Loading destination…</p>
          </div>
        </div>
      </div>
    );
  }

  const badge = DISCOVERY_BADGE[dest.discovery_status] || DISCOVERY_BADGE.iconic;
  const BadgeIcon = badge.icon;
  // Seeded rows may only hold "/placeholder.svg"; never show that as a photo.
  // Credits stay index-aligned because real photos always come first.
  const gallery = realImages(dest.images);
  const heroCredit = gallery[0] ? creditAt(dest.image_credits, 0) : undefined;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`${dest.name} — ${dest.state ?? "Northeast India"} Travel Guide`}
        description={
          dest.description ||
          `Visit ${dest.name} in ${dest.location}. Best time: ${dest.best_time ?? "year-round"}. ${dest.category} destination in Northeast India.`
        }
        image={gallery[0]}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "TouristDestination",
          name: dest.name,
          description: dest.description ?? undefined,
          image: gallery[0] ?? undefined,
          address: {
            "@type": "PostalAddress",
            addressLocality: dest.location,
            addressRegion: dest.state ?? undefined,
            addressCountry: "IN",
          },
          aggregateRating: dest.rating
            ? {
                "@type": "AggregateRating",
                ratingValue: dest.rating,
                reviewCount: dest.review_count || 1,
              }
            : undefined,
        }}
      />
      <Header />

      {/* ═══ Hero Banner — Warm editorial ═══ */}
      <section className="relative h-72 md:h-80 bg-gradient-to-br from-espresso via-espresso to-secondary overflow-hidden">
        {/* Grain texture */}
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\' opacity=\'1\'/%3E%3C/svg%3E")' }} />
        {gallery[0] ? (
          <>
            <img
              src={gallery[0]}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
              decoding="async"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
            {/* Darken toward the bottom so the white title stays readable on bright photos */}
            <div className="absolute inset-0 bg-gradient-to-t from-espresso/90 via-espresso/45 to-espresso/25" />
            {heroCredit && (
              <PhotoCredit photo={heroCredit} light className="absolute bottom-2 right-3 z-10 max-w-[60%] text-right" />
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Mountain className="h-32 w-32 text-white/5" />
          </div>
        )}
        <div className="relative z-10 h-full max-w-6xl mx-auto px-4 flex flex-col justify-end pb-10">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-white w-fit mb-4 -ml-2 rounded-full"
            onClick={() => navigate("/explore")}
          >
            <ArrowLeft className="h-4 w-4 mr-1" />Back to Destinations
          </Button>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <Badge className="text-[10px] backdrop-blur-md bg-white/10 border border-white/20 text-white shadow-sm">
                  <BadgeIcon className="h-3 w-3 mr-1" />{badge.label}
                </Badge>
                {dest.biker_friendly && (
                  <Badge className="bg-brand/20 text-primary text-[10px] backdrop-blur-md border border-brand/30 shadow-sm">
                    <Bike className="h-3 w-3 mr-1" />Biker Friendly
                  </Badge>
                )}
                {dest.is_featured && (
                  <Badge className="bg-brand/20 text-primary text-[10px] backdrop-blur-md border border-brand/30 shadow-sm">
                    <Sparkles className="h-3 w-3 mr-1" />Featured
                  </Badge>
                )}
              </div>
              <h1 className="font-display text-3xl md:text-5xl text-white mb-2 leading-[1.1]">{dest.name}</h1>
              <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <MapPin className="h-4 w-4" />{dest.location}{dest.state ? `, ${dest.state}` : ""}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground hover:text-white bg-white/5 border border-white/10 rounded-full hover:bg-white/10 transition-colors"
                onClick={handleShare}
              >
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ═══ Left Column — Main Content ═══ */}
          <div className="lg:col-span-2 space-y-10">
            {/* Quick Stats */}
            <motion.div
              className="grid grid-cols-2 sm:grid-cols-4 gap-3"
              initial="hidden"
              animate="visible"
            >
              {dest.rating && (
                <motion.div custom={0} variants={fadeUp}>
                  <Card className="text-center p-5 bg-card border border-border/80 shadow-sm hover:shadow-md transition-shadow">
                    <Star className="h-5 w-5 mx-auto mb-1.5 text-primary fill-brand" />
                    <div className="text-2xl font-display text-foreground">{dest.rating}</div>
                    <div className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground mt-0.5">{dest.review_count || 0} reviews</div>
                  </Card>
                </motion.div>
              )}
              {dest.entry_fee && (
                <motion.div custom={1} variants={fadeUp}>
                  <Card className="text-center p-5 bg-card border border-border/80 shadow-sm hover:shadow-md transition-shadow">
                    <DollarSign className="h-5 w-5 mx-auto mb-1.5 text-safe" />
                    <div className="text-sm font-bold text-foreground">{dest.entry_fee}</div>
                    <div className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground mt-0.5">Entry Fee</div>
                  </Card>
                </motion.div>
              )}
              {dest.duration && (
                <motion.div custom={2} variants={fadeUp}>
                  <Card className="text-center p-5 bg-card border border-border/80 shadow-sm hover:shadow-md transition-shadow">
                    <Clock className="h-5 w-5 mx-auto mb-1.5 text-river" />
                    <div className="text-sm font-bold text-foreground">{dest.duration}</div>
                    <div className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground mt-0.5">Duration</div>
                  </Card>
                </motion.div>
              )}
              {dest.best_time && (
                <motion.div custom={3} variants={fadeUp}>
                  <Card className="text-center p-5 bg-card border border-border/80 shadow-sm hover:shadow-md transition-shadow">
                    <Calendar className="h-5 w-5 mx-auto mb-1.5 text-primary" />
                    <div className="text-sm font-bold text-foreground">{dest.best_time}</div>
                    <div className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground mt-0.5">Best Time</div>
                  </Card>
                </motion.div>
              )}
            </motion.div>

            {/* Description */}
            {dest.description && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }}>
                <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-muted-foreground mb-2">About</p>
                <h2 className="font-display text-2xl text-foreground mb-4">{dest.name}</h2>
                <p className="text-muted-foreground leading-relaxed text-[15px]">{dest.description}</p>
              </motion.div>
            )}

            {/* Highlights */}
            {dest.highlights && dest.highlights.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }}>
                <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-muted-foreground mb-2">Highlights</p>
                <h2 className="font-display text-xl text-foreground mb-4">What Makes It Special</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {dest.highlights.map((h, i) => (
                    <div key={i} className="flex items-center gap-3 rounded-xl border border-border/80 bg-card p-4 shadow-sm hover:shadow-md transition-shadow">
                      <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-display flex-shrink-0 border border-primary/30">
                        {i + 1}
                      </div>
                      <span className="text-sm text-muted-foreground">{h}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Photo Gallery */}
            {gallery.length > 0 && (
              <div>
                <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-muted-foreground mb-2">Gallery</p>
                <h2 className="font-display text-xl text-foreground mb-4">Photos</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
                  {gallery.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setLightboxIndex(i)}
                      className="aspect-video rounded-xl overflow-hidden bg-muted hover:opacity-90 transition-all duration-300 shadow-sm hover:shadow-md group"
                    >
                      <img src={img} alt={`${dest.name} photo ${i + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" decoding="async" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews Section */}
            <div>
              <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-muted-foreground mb-2">Traveller Stories</p>
              <h2 className="font-display text-xl text-foreground mb-5">Reviews</h2>

              {/* Write a Review */}
              {userId ? (
                <Card className="mb-6 border border-border/80 bg-card shadow-sm rounded-xl">
                  <CardContent className="p-5 space-y-3">
                    <p className="text-sm font-semibold text-foreground">Leave a review</p>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button key={s} onClick={() => setNewRating(s)} className="transition-transform hover:scale-110">
                          <Star className={`h-5 w-5 ${s <= newRating ? "text-primary fill-brand" : "text-muted-foreground"}`} />
                        </button>
                      ))}
                    </div>
                    <Textarea
                      placeholder={`Share your experience at ${dest.name}...`}
                      value={newReviewText}
                      onChange={(e) => setNewReviewText(e.target.value)}
                      rows={3}
                      className="border-border focus-visible:ring-brand/50"
                    />
                    <Button
                      size="sm"
                      onClick={submitReview}
                      disabled={submitting}
                      className="gap-1.5 bg-secondary hover:bg-secondary text-white rounded-full"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? "Submitting..." : "Submit Review"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card className="mb-6 border border-border/80 bg-card shadow-sm rounded-xl">
                  <CardContent className="p-5 text-center text-sm text-muted-foreground">
                    <Link to="/auth" className="text-primary hover:underline font-medium">Log in</Link> to leave a review.
                  </CardContent>
                </Card>
              )}

              {reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8 italic">No reviews yet. Be the first!</p>
              ) : (
                <div className="space-y-4">
                  {reviews.map((r) => (
                    <Card key={r.id} className="border border-border/80 bg-card shadow-sm rounded-xl">
                      <CardContent className="p-5">
                        <div className="flex items-center gap-3 mb-3">
                          <Avatar className="h-9 w-9 border border-border">
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-display">
                              {(r.profiles?.full_name || "U")[0].toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-semibold text-foreground">{r.profiles?.full_name || "Traveller"}</p>
                            <p className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                          </div>
                          <div className="ml-auto flex gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star key={s} className={`h-3.5 w-3.5 ${s <= r.rating ? "text-primary fill-brand" : "text-muted-foreground"}`} />
                            ))}
                          </div>
                        </div>
                        {r.review_text && (
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {r.review_text.replace(/^\[.*?\]\s*/, "")}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Nearby Destinations */}
            {nearby.length > 0 && (
              <div>
                <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-muted-foreground mb-2">Explore Nearby</p>
                <h2 className="font-display text-xl text-foreground mb-1">Nearby Destinations</h2>
                <p className="text-sm text-muted-foreground mb-4">Within 100 km of {dest.name}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {nearby.map((n: any) => (
                    <Link
                      key={n.id}
                      to={`/explore/${n.id}`}
                      className="flex items-center gap-3 p-4 rounded-xl border border-border/80 bg-card hover:shadow-md transition-all duration-300 group"
                    >
                      <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/30 to-muted flex items-center justify-center flex-shrink-0 border border-border/50">
                        <Navigation className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate text-foreground group-hover:text-primary transition-colors">{n.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{n.location}</p>
                      </div>
                      {n.rating && (
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Star className="h-3.5 w-3.5 text-primary fill-brand" />
                          <span className="text-xs font-semibold text-foreground">{n.rating}</span>
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ═══ Right Sidebar ═══ */}
          <div className="space-y-6">
            {/* CTA */}
            <Card className="border border-border/80 bg-card shadow-sm rounded-xl">
              <CardContent className="p-5 space-y-3">
                <Button
                  className="w-full bg-secondary hover:bg-secondary text-white rounded-full shadow-sm"
                  onClick={() => navigate(`/plan?to=${encodeURIComponent(dest.name)}`)}
                >
                  <Navigation className="h-4 w-4 mr-2" />Plan a Trip Here
                </Button>
                <Button
                  variant="outline"
                  className="w-full border-border text-muted-foreground hover:bg-card rounded-full"
                  onClick={() => navigate(`/plan?destination=${encodeURIComponent(dest.name)}`)}
                >
                  <MapPin className="h-4 w-4 mr-2" />Add to Route Planner
                </Button>
              </CardContent>
            </Card>

            {/* Map */}
            <Card className="border border-border/80 bg-card shadow-sm rounded-xl overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-[10px] tracking-[0.2em] uppercase font-semibold text-muted-foreground flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-primary" />Location
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="relative">
                  <div ref={mapRef} className="h-64 min-h-[256px] w-full rounded-b-xl overflow-hidden" />
                  {mapUnavailable && <MapUnavailable />}
                </div>
              </CardContent>
            </Card>

            {/* Info Card */}
            <Card className="border border-border/80 bg-card shadow-sm rounded-xl">
              <CardContent className="p-5 space-y-3">
                <h3 className="text-[10px] tracking-[0.2em] uppercase font-semibold text-muted-foreground">Quick Info</h3>
                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between py-1.5 border-b border-border">
                    <span className="text-muted-foreground">Category</span>
                    <span className="font-semibold capitalize text-foreground">{dest.category}</span>
                  </div>
                  {dest.state && (
                    <div className="flex justify-between py-1.5 border-b border-border">
                      <span className="text-muted-foreground">State</span>
                      <span className="font-semibold text-foreground">{dest.state}</span>
                    </div>
                  )}
                  {dest.entry_fee && (
                    <div className="flex justify-between py-1.5 border-b border-border">
                      <span className="text-muted-foreground">Entry Fee</span>
                      <span className="font-semibold text-foreground">{dest.entry_fee}</span>
                    </div>
                  )}
                  {dest.best_time && (
                    <div className="flex justify-between py-1.5 border-b border-border">
                      <span className="text-muted-foreground">Best Time</span>
                      <span className="font-semibold text-foreground">{dest.best_time}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1.5">
                    <span className="text-muted-foreground">Biker Friendly</span>
                    <span className="font-semibold text-foreground">{dest.biker_friendly ? "Yes" : "No"}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Related Destinations */}
            {related.length > 0 && (
              <Card className="border border-border/80 bg-card shadow-sm rounded-xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] tracking-[0.2em] uppercase font-semibold text-muted-foreground">You Might Also Like</CardTitle>
                </CardHeader>
                <CardContent className="p-3 space-y-1.5">
                  {related.map((r) => (
                    <Link
                      key={r.id}
                      to={`/explore/${r.id}`}
                      className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-card transition-colors group"
                    >
                      <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/30 to-muted flex items-center justify-center flex-shrink-0 border border-border/50">
                        <MapPin className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate text-foreground group-hover:text-primary transition-colors">{r.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{r.location}</p>
                      </div>
                      {r.rating && (
                        <div className="ml-auto flex items-center gap-0.5 flex-shrink-0">
                          <Star className="h-3 w-3 text-primary fill-brand" />
                          <span className="text-xs font-semibold text-foreground">{r.rating}</span>
                        </div>
                      )}
                    </Link>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* ═══ Lightbox ═══ */}
      {lightboxIndex !== null && gallery.length > 0 && (
        <div className="fixed inset-0 z-50 bg-espresso/90 backdrop-blur-sm flex items-center justify-center" onClick={() => setLightboxIndex(null)}>
          <button className="absolute top-4 right-4 text-white/70 hover:text-white z-50 transition-colors" onClick={() => setLightboxIndex(null)}>
            <X className="h-6 w-6" />
          </button>
          {gallery.length > 1 && (
            <>
              <button
                className="absolute left-4 text-white/70 hover:text-white z-50 transition-colors"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex - 1 + gallery.length) % gallery.length); }}
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                className="absolute right-4 text-white/70 hover:text-white z-50 transition-colors"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex + 1) % gallery.length); }}
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}
          <img
            src={gallery[lightboxIndex]}
            alt={`${dest.name} photo`}
            className="max-h-[85vh] max-w-[90vw] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute bottom-6 flex flex-col items-center gap-1.5">
            <span className="text-white/50 text-xs tracking-widest uppercase">{lightboxIndex + 1} / {gallery.length}</span>
            {(() => {
              const credit = creditAt(dest.image_credits, lightboxIndex);
              return credit ? <PhotoCredit photo={credit} light /> : null;
            })()}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default DestinationDetail;
