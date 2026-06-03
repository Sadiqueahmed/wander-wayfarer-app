import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft, Clock, MapPin, Star, Heart, Share2, BookOpen,
  ArrowRight, CheckCircle2, Bike, Shield, Eye,
} from "lucide-react";
import { useGuideInteractions } from "@/hooks/useGuides";
import SEO from "@/components/SEO";

const badgeConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  "veteran-biker": { label: "Veteran Biker", color: "hsl(25 95% 53%)", icon: Bike },
  "verified-local-pilot": { label: "Verified Local Pilot", color: "hsl(142 71% 45%)", icon: CheckCircle2 },
  "community-expert": { label: "Community Expert", color: "hsl(221 83% 53%)", icon: Shield },
};

const difficultyColors: Record<string, string> = {
  beginner: "bg-green-500/10 text-green-600 border-green-500/20",
  intermediate: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  expert: "bg-red-500/10 text-red-600 border-red-500/20",
};

const GuideDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { toggleLike } = useGuideInteractions();

  const { data: guide, isLoading } = useQuery({
    queryKey: ["guide-detail", slug],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await (supabase as any)
        .from("guides")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .single();
      if (error) throw error;

      // Author profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url, is_verified, bio")
        .eq("user_id", data.author_id)
        .single();

      // User liked?
      let user_has_liked = false;
      if (user) {
        const { data: like } = await (supabase as any)
          .from("guide_likes")
          .select("id")
          .eq("guide_id", data.id)
          .eq("user_id", user.id)
          .maybeSingle();
        user_has_liked = !!like;
      }

      return { ...data, tags: data.tags || [], author: profile, user_has_liked };
    },
    enabled: !!slug,
  });

  // Related guides
  const { data: related } = useQuery({
    queryKey: ["related-guides", guide?.category, guide?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("guides")
        .select("id, title, slug, cover_image, category, difficulty, read_time_min, rating, state")
        .eq("is_published", true)
        .eq("category", guide!.category)
        .neq("id", guide!.id)
        .limit(3);
      return data || [];
    },
    enabled: !!guide,
  });

  const renderMarkdown = (content: string) => {
    // Simple markdown renderer
    return content.split("\n").map((line, i) => {
      if (line.startsWith("## ")) return <h2 key={i} className="text-2xl font-bold mt-8 mb-3 text-foreground">{line.slice(3)}</h2>;
      if (line.startsWith("### ")) return <h3 key={i} className="text-xl font-semibold mt-6 mb-2 text-foreground">{line.slice(4)}</h3>;
      if (line.startsWith("---")) return <hr key={i} className="my-6 border-border" />;
      if (line.startsWith("- ")) return <li key={i} className="ml-4 text-muted-foreground list-disc">{renderInline(line.slice(2))}</li>;
      if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 text-muted-foreground list-decimal">{renderInline(line.replace(/^\d+\.\s/, ""))}</li>;
      if (line.trim() === "") return <div key={i} className="h-2" />;
      return <p key={i} className="text-muted-foreground leading-relaxed mb-2">{renderInline(line)}</p>;
    });
  };

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i} className="text-foreground font-semibold">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-12 max-w-4xl">
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-80 w-full rounded-xl mb-8" />
          <Skeleton className="h-6 w-3/4 mb-4" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!guide) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-24 text-center">
          <BookOpen className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Guide Not Found</h1>
          <p className="text-muted-foreground mb-6">This guide doesn't exist or has been unpublished.</p>
          <Button onClick={() => navigate("/guides")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Guides
          </Button>
        </div>
        <Footer />
      </div>
    );
  }

  const badgeCfg = guide.author_badge && badgeConfig[guide.author_badge];

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`${guide.title} — TripWeave Guide`}
        description={
          guide.excerpt ||
          `${guide.title}. A ${guide.difficulty ?? ""} ${guide.category ?? "travel"} guide for Northeast India.`
        }
        image={guide.cover_image || undefined}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.title,
          description: guide.excerpt ?? undefined,
          image: guide.cover_image ?? undefined,
          datePublished: guide.created_at ?? undefined,
          dateModified: guide.updated_at ?? guide.created_at ?? undefined,
          author: guide.author?.full_name
            ? { "@type": "Person", name: guide.author.full_name }
            : undefined,
          articleSection: guide.category ?? undefined,
          keywords: Array.isArray(guide.tags) ? guide.tags.join(", ") : undefined,
        }}
      />
      <Header />

      {/* Cover Image */}
      <div className="relative h-64 md:h-96 overflow-hidden">
        <img
          src={guide.cover_image || "/placeholder.svg"}
          alt={guide.title}
          className="w-full h-full object-cover"
        loading="lazy" decoding="async" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <div className="container mx-auto max-w-4xl">
            <Button variant="ghost" size="sm" className="mb-4 text-primary-foreground bg-background/20 backdrop-blur-sm hover:bg-background/40" onClick={() => navigate("/guides")}>
              <ArrowLeft className="h-4 w-4 mr-1" /> All Guides
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto px-4 max-w-4xl -mt-12 relative z-10 pb-16">
        {/* Meta badges */}
        <div className="flex flex-wrap gap-2 mb-4">
          {guide.difficulty && (
            <Badge className={difficultyColors[guide.difficulty] || ""}>{guide.difficulty}</Badge>
          )}
          {guide.state && (
            <Badge variant="outline" className="gap-1">
              <MapPin className="h-3 w-3" /> {guide.state}
            </Badge>
          )}
          <Badge variant="outline" className="gap-1">
            <Clock className="h-3 w-3" /> {guide.read_time_min} min read
          </Badge>
          <Badge variant="outline" className="gap-1">
            <Eye className="h-3 w-3" /> {(guide.views_count || 0).toLocaleString()} views
          </Badge>
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            <span className="text-sm font-semibold">{guide.rating}</span>
          </div>
        </div>

        {/* Title */}
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">{guide.title}</h1>
        {guide.excerpt && (
          <p className="text-lg text-muted-foreground mb-6">{guide.excerpt}</p>
        )}

        {/* Author card */}
        <Card className="mb-8">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4">
            <Avatar className="h-12 w-12">
              <AvatarImage src={guide.author?.avatar_url || "/placeholder.svg"} />
              <AvatarFallback>{(guide.author?.full_name || "A").substring(0, 2)}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">{guide.author?.full_name || "TripWeave Author"}</span>
                {guide.author?.is_verified && <CheckCircle2 className="h-4 w-4 text-primary fill-primary/20" />}
              </div>
              {badgeCfg && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold mt-1"
                  style={{ borderColor: badgeCfg.color + "40", backgroundColor: badgeCfg.color + "15", color: badgeCfg.color }}
                >
                  <badgeCfg.icon className="h-2.5 w-2.5" />
                  {badgeCfg.label}
                </span>
              )}
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button
                variant="ghost"
                size="sm"
                className={guide.user_has_liked ? "text-destructive" : ""}
                onClick={() => toggleLike.mutate({ guideId: guide.id, liked: guide.user_has_liked })}
              >
                <Heart className={`h-4 w-4 mr-1 ${guide.user_has_liked ? "fill-current" : ""}`} />
                {guide.likes_count || 0}
              </Button>
              <Button variant="ghost" size="sm">
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mb-8">
          {guide.tags.map((tag: string) => (
            <Badge key={tag} variant="secondary" className="text-xs">#{tag}</Badge>
          ))}
        </div>

        {/* Guide content */}
        <article className="prose-custom">
          {renderMarkdown(guide.content)}
        </article>

        {/* Load Itinerary CTA */}
        {guide.destination_preload && (
          <Card className="mt-10 bg-primary/5 border-primary/20">
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-4 sm:p-6">
              <div className="flex-1">
                <h3 className="font-semibold text-foreground mb-1">Ready to ride this route?</h3>
                <p className="text-sm text-muted-foreground">Load this guide into the AI Planner and customize it to your dates and preferences.</p>
              </div>
              <Button
                onClick={() => navigate(`/ai-planner?destination=${encodeURIComponent(guide.destination_preload)}`)}
                className="gap-1.5 w-full sm:w-auto shrink-0"
              >
                <ArrowRight className="h-4 w-4" /> Load Itinerary
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Related Guides */}
        {related && related.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold text-foreground mb-6">Related Guides</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {related.map((r: any) => (
                <Card
                  key={r.id}
                  className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => navigate(`/guides/${r.slug}`)}
                >
                  <img src={r.cover_image || "/placeholder.svg"} alt={r.title} className="w-full h-36 object-cover" loading="lazy" decoding="async" />
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      {r.difficulty && (
                        <Badge className={`text-[10px] ${difficultyColors[r.difficulty] || ""}`}>{r.difficulty}</Badge>
                      )}
                      {r.state && (
                        <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">
                          <MapPin className="h-2.5 w-2.5" /> {r.state}
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-sm line-clamp-2 text-foreground">{r.title}</h3>
                    <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-0.5"><Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {r.rating}</span>
                      <span><Clock className="h-3 w-3 inline" /> {r.read_time_min}m</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default GuideDetail;
