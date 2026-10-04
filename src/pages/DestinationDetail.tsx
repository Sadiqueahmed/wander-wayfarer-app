import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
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
import { getMapbox, MAPBOX_STYLE, isMapboxConfigured } from "@/config/mapbox";
import { toast } from "sonner";
import SEO from "@/components/SEO";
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

const DestinationDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const mapRef = useRef<HTMLDivElement>(null);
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
      navigate("/destinations");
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

    if (!isMapboxConfigured) return;
    let mapInstance: import('mapbox-gl').Map | null = null;
    let cancelled = false;

    getMapbox().then((mapboxgl) => {
      if (cancelled || !mapRef.current) return;
      mapInstance = new mapboxgl.Map({
        container: mapRef.current,
        style: MAPBOX_STYLE,
        center: [lng, lat],
        zoom: 12,
      });
      mapInstance.addControl(new mapboxgl.NavigationControl(), 'top-right');

      let marker = new mapboxgl.Marker({ color: '#e17100' })
        .setLngLat([lng, lat])
        .setPopup(new mapboxgl.Popup({ offset: 24 }).setText(dest.name))
        .addTo(mapInstance);

      // If coordinates look like defaults, geocode the location name
      if (lat === 25.5 && lng === 91.8 && dest.location) {
        geocodeAddress(`${dest.name}, ${dest.location}`)
          .then(([hit]) => {
            if (!hit || !mapInstance) return;
            mapInstance.setCenter([hit.lng, hit.lat]);
            marker.remove();
            marker = new mapboxgl.Marker({ color: '#e17100' })
              .setLngLat([hit.lng, hit.lat])
              .setPopup(new mapboxgl.Popup({ offset: 24 }).setText(dest.name))
              .addTo(mapInstance);
          })
          .catch(() => {});
      }
    }).catch(() => {});

    return () => { cancelled = true; mapInstance?.remove(); mapInstance = null; };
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
            <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground text-sm">Loading destination…</p>
          </div>
        </div>
      </div>
    );
  }

  const badge = DISCOVERY_BADGE[dest.discovery_status] || DISCOVERY_BADGE.iconic;
  const BadgeIcon = badge.icon;
  const gallery = dest.images?.length ? dest.images : [];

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

      {/* Hero Banner */}
      <section className="relative h-64 md:h-80 bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--river))] overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <Mountain className="h-32 w-32 text-white/10" />
        </div>
        <div className="absolute inset-0 bg-black/30" />
        <div className="relative z-10 h-full max-w-6xl mx-auto px-4 flex flex-col justify-end pb-8">
          <Button variant="ghost" size="sm" className="text-white/80 hover:text-white w-fit mb-4 -ml-2" onClick={() => navigate("/destinations")}>
            <ArrowLeft className="h-4 w-4 mr-1" />Back to Destinations
          </Button>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Badge className={`${badge.color} text-xs`}>
                  <BadgeIcon className="h-3 w-3 mr-1" />{badge.label}
                </Badge>
                {dest.biker_friendly && (
                  <Badge className="bg-secondary text-secondary-foreground text-xs">
                    <Bike className="h-3 w-3 mr-1" />Biker Friendly
                  </Badge>
                )}
                {dest.is_featured && (
                  <Badge className="bg-primary text-primary-foreground text-xs">
                    <Sparkles className="h-3 w-3 mr-1" />Featured
                  </Badge>
                )}
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-white mb-1">{dest.name}</h1>
              <p className="text-white/80 flex items-center gap-1.5 text-sm">
                <MapPin className="h-4 w-4" />{dest.location}{dest.state ? `, ${dest.state}` : ""}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button size="icon" variant="ghost" className="text-white/80 hover:text-white bg-white/10" onClick={handleShare}>
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column — Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {dest.rating && (
                <Card className="text-center p-4">
                  <Star className="h-5 w-5 mx-auto mb-1 text-primary fill-primary" />
                  <div className="text-xl font-bold">{dest.rating}</div>
                  <div className="text-xs text-muted-foreground">{dest.review_count || 0} reviews</div>
                </Card>
              )}
              {dest.entry_fee && (
                <Card className="text-center p-4">
                  <DollarSign className="h-5 w-5 mx-auto mb-1 text-accent" />
                  <div className="text-sm font-bold">{dest.entry_fee}</div>
                  <div className="text-xs text-muted-foreground">Entry Fee</div>
                </Card>
              )}
              {dest.duration && (
                <Card className="text-center p-4">
                  <Clock className="h-5 w-5 mx-auto mb-1 text-[hsl(var(--river))]" />
                  <div className="text-sm font-bold">{dest.duration}</div>
                  <div className="text-xs text-muted-foreground">Duration</div>
                </Card>
              )}
              {dest.best_time && (
                <Card className="text-center p-4">
                  <Calendar className="h-5 w-5 mx-auto mb-1 text-[hsl(var(--earth))]" />
                  <div className="text-sm font-bold">{dest.best_time}</div>
                  <div className="text-xs text-muted-foreground">Best Time</div>
                </Card>
              )}
            </div>

            {/* Description */}
            {dest.description && (
              <div>
                <h2 className="text-xl font-bold mb-3">About {dest.name}</h2>
                <p className="text-muted-foreground leading-relaxed">{dest.description}</p>
              </div>
            )}

            {/* Highlights */}
            {dest.highlights && dest.highlights.length > 0 && (
              <div>
                <h2 className="text-xl font-bold mb-3">Highlights</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {dest.highlights.map((h, i) => (
                    <div key={i} className="flex items-center gap-2.5 rounded-lg border p-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold flex-shrink-0">
                        {i + 1}
                      </div>
                      <span className="text-sm">{h}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Photo Gallery */}
            {gallery.length > 0 && (
              <div>
                <h2 className="text-xl font-bold mb-3">Photos</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {gallery.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setLightboxIndex(i)}
                      className="aspect-video rounded-lg overflow-hidden bg-muted hover:opacity-90 transition-opacity"
                    >
                      <img src={img} alt={`${dest.name} photo ${i + 1}`} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews Section */}
            <div>
              <h2 className="text-xl font-bold mb-4">Reviews</h2>

              {/* Write a Review */}
              {userId ? (
                <Card className="mb-6">
                  <CardContent className="p-4 space-y-3">
                    <p className="text-sm font-medium">Leave a review</p>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button key={s} onClick={() => setNewRating(s)} className="transition-transform hover:scale-110">
                          <Star className={`h-5 w-5 ${s <= newRating ? "text-primary fill-primary" : "text-muted-foreground"}`} />
                        </button>
                      ))}
                    </div>
                    <Textarea
                      placeholder={`Share your experience at ${dest.name}...`}
                      value={newReviewText}
                      onChange={(e) => setNewReviewText(e.target.value)}
                      rows={3}
                    />
                    <Button size="sm" onClick={submitReview} disabled={submitting} className="gap-1.5">
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? "Submitting..." : "Submit Review"}
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card className="mb-6">
                  <CardContent className="p-4 text-center text-sm text-muted-foreground">
                    <Link to="/auth" className="text-primary hover:underline font-medium">Log in</Link> to leave a review.
                  </CardContent>
                </Card>
              )}

              {reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No reviews yet. Be the first!</p>
              ) : (
                <div className="space-y-4">
                  {reviews.map((r) => (
                    <Card key={r.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3 mb-2">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-primary/10 text-primary text-xs">
                              {(r.profiles?.full_name || "U")[0].toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium">{r.profiles?.full_name || "Traveller"}</p>
                            <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</p>
                          </div>
                          <div className="ml-auto flex gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star key={s} className={`h-3.5 w-3.5 ${s <= r.rating ? "text-primary fill-primary" : "text-muted-foreground/30"}`} />
                            ))}
                          </div>
                        </div>
                        {r.review_text && (
                          <p className="text-sm text-muted-foreground">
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
                <h2 className="text-xl font-bold mb-1">Nearby Destinations</h2>
                <p className="text-sm text-muted-foreground mb-4">Within 100 km of {dest.name}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {nearby.map((n: any) => (
                    <Link
                      key={n.id}
                      to={`/destinations/${n.id}`}
                      className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors group"
                    >
                      <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[hsl(var(--forest))]/20 to-[hsl(var(--river))]/20 flex items-center justify-center flex-shrink-0">
                        <Navigation className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{n.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{n.location}</p>
                      </div>
                      {n.rating && (
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Star className="h-3.5 w-3.5 text-primary fill-primary" />
                          <span className="text-xs font-medium">{n.rating}</span>
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-6">
            {/* CTA */}
            <Card>
              <CardContent className="p-5 space-y-3">
                <Button className="w-full" onClick={() => navigate(`/ai-planner?destination=${encodeURIComponent(dest.name)}`)}>
                  <Navigation className="h-4 w-4 mr-2" />Plan a Trip Here
                </Button>
                <Button variant="outline" className="w-full" onClick={() => navigate(`/plan?destination=${encodeURIComponent(dest.name)}`)}>
                  <MapPin className="h-4 w-4 mr-2" />Add to Route Planner
                </Button>
              </CardContent>
            </Card>

            {/* Map */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />Location
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div ref={mapRef} className="h-64 min-h-[256px] w-full rounded-b-xl overflow-hidden" />
              </CardContent>
            </Card>

            {/* Info Card */}
            <Card>
              <CardContent className="p-5 space-y-3">
                <h3 className="font-semibold text-sm">Quick Info</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Category</span>
                    <span className="font-medium capitalize">{dest.category}</span>
                  </div>
                  {dest.state && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">State</span>
                      <span className="font-medium">{dest.state}</span>
                    </div>
                  )}
                  {dest.entry_fee && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Entry Fee</span>
                      <span className="font-medium">{dest.entry_fee}</span>
                    </div>
                  )}
                  {dest.best_time && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Best Time</span>
                      <span className="font-medium">{dest.best_time}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Biker Friendly</span>
                    <span className="font-medium">{dest.biker_friendly ? "✅ Yes" : "❌ No"}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Related Destinations */}
            {related.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">You Might Also Like</CardTitle>
                </CardHeader>
                <CardContent className="p-3 space-y-2">
                  {related.map((r) => (
                    <Link
                      key={r.id}
                      to={`/destinations/${r.id}`}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors"
                    >
                      <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-[hsl(var(--forest))]/20 to-[hsl(var(--river))]/20 flex items-center justify-center flex-shrink-0">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{r.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{r.location}</p>
                      </div>
                      {r.rating && (
                        <div className="ml-auto flex items-center gap-0.5 flex-shrink-0">
                          <Star className="h-3 w-3 text-primary fill-primary" />
                          <span className="text-xs font-medium">{r.rating}</span>
                        </div>
                      )}
                    </Link>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      {/* Lightbox */}
      {lightboxIndex !== null && gallery.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={() => setLightboxIndex(null)}>
          <button className="absolute top-4 right-4 text-white/70 hover:text-white z-50" onClick={() => setLightboxIndex(null)}>
            <X className="h-6 w-6" />
          </button>
          {gallery.length > 1 && (
            <>
              <button
                className="absolute left-4 text-white/70 hover:text-white z-50"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex - 1 + gallery.length) % gallery.length); }}
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                className="absolute right-4 text-white/70 hover:text-white z-50"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex + 1) % gallery.length); }}
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}
          <img
            src={gallery[lightboxIndex]}
            alt={`${dest.name} photo`}
            className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute bottom-4 text-white/60 text-sm">
            {lightboxIndex + 1} / {gallery.length}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default DestinationDetail;
