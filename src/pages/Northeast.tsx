import { useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NortheastCulturalMap from "@/components/northeast/NortheastCulturalMap";
import LanguageEtiquetteHelper from "@/components/northeast/LanguageEtiquetteHelper";
import RegionalSoundscapes from "@/components/northeast/RegionalSoundscapes";
import PitStopLayer from "@/components/northeast/PitStopLayer";
import CheckpointTracker from "@/components/northeast/CheckpointTracker";
import IlpCheckGateMap from "@/components/northeast/IlpCheckGateMap";
import ImageLightbox, { useLightbox } from "@/components/ui/image-lightbox";
import SEO from "@/components/SEO";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, MapPin, Calendar, Users, Camera, Mountain, TreePine, ZoomIn, Music, Coffee, FileCheck, Gem, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Northeast = () => {
  const navigate = useNavigate();
  const { lightboxOpen, setLightboxOpen, lightboxIndex, openLightbox } = useLightbox();

  const destinations = [
    { id: 1, name: "Shillong", state: "Meghalaya", image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?q=80&w=2070", rating: 4.8, reviews: 1250, description: "Scotland of the East with rolling hills and cascading waterfalls", bestTime: "Oct-May", duration: "3-4 days", highlights: ["Living Root Bridges", "Elephant Falls", "Umiam Lake"], coordinates: [91.8933, 25.5788] },
    { id: 2, name: "Kaziranga National Park", state: "Assam", image: "https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?q=80&w=2070", rating: 4.9, reviews: 856, description: "Home to the one-horned rhinoceros and rich biodiversity", bestTime: "Nov-Apr", duration: "2-3 days", highlights: ["One-horned Rhino", "Tiger Safari", "Elephant Safari"], coordinates: [93.3712, 26.5775] },
    { id: 3, name: "Tawang", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=2070", rating: 4.7, reviews: 634, description: "Mystical monastery town with breathtaking mountain views", bestTime: "Mar-Oct", duration: "4-5 days", highlights: ["Tawang Monastery", "Sela Pass", "Jaswant Garh"], coordinates: [91.8622, 27.5856] },
    { id: 4, name: "Majuli Island", state: "Assam", image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=2070", rating: 4.6, reviews: 423, description: "World's largest river island with unique Vaishnavite culture", bestTime: "Oct-Mar", duration: "2-3 days", highlights: ["Satras", "River Life", "Cultural Heritage"], coordinates: [94.2037, 27.0530] },
    { id: 5, name: "Ziro Valley", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=2070", rating: 4.8, reviews: 567, description: "UNESCO World Heritage Site with Apatani tribal culture", bestTime: "Mar-May, Sep-Nov", duration: "3-4 days", highlights: ["Music Festival", "Pine Groves", "Tribal Culture"], coordinates: [93.8548, 27.5883] },
    { id: 6, name: "Kohima", state: "Nagaland", image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=2070", rating: 4.5, reviews: 389, description: "Historical town with rich Naga heritage and war memorials", bestTime: "Oct-May", duration: "2-3 days", highlights: ["War Cemetery", "Hornbill Festival", "Naga Heritage"], coordinates: [94.1086, 25.6747] },
  ];

  const experiences = [
    { title: "Wildlife Safaris", description: "Spot one-horned rhinos, tigers, and elephants", icon: TreePine, locations: ["Kaziranga", "Manas", "Nameri"] },
    { title: "Cultural Immersion", description: "Experience unique tribal cultures and traditions", icon: Users, locations: ["Ziro Valley", "Majuli", "Kohima"] },
    { title: "Adventure Trekking", description: "Trek through pristine mountains and valleys", icon: Mountain, locations: ["Tawang", "Dzukou Valley", "Mechuka"] },
    { title: "Photography Tours", description: "Capture stunning landscapes and wildlife", icon: Camera, locations: ["Shillong", "Tawang", "Kaziranga"] },
  ];

  // Quick jump nav items
  const sections = [
    { id: "soundscapes", label: "Soundscapes", icon: Music },
    { id: "cultural-map", label: "Cultural Map", icon: MapPin },
    { id: "pit-stops", label: "Pit Stops", icon: Coffee },
    { id: "checkpoints", label: "Checkpoints", icon: FileCheck },
    { id: "ilp-gates", label: "ILP Check Gates", icon: ShieldCheck },
    { id: "destinations", label: "Destinations", icon: Star },
    { id: "hidden-gems", label: "Hidden Gems", icon: Gem },
  ];

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Northeast India — Cultures, Pit Stops & Hidden Gems"
        description="Discover the Seven Sisters: cultural maps, regional soundscapes, biker pit stops, checkpoints, and hidden gems across Northeast India."
      />
      <Header />

      {/* Hero */}
      <section className="relative h-64 sm:h-80 lg:h-96 bg-gradient-to-br from-forest/20 via-primary/10 to-accent/10 flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImEiIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiIHdpZHRoPSI4MCIgaGVpZ2h0PSI4MCI+PHBhdGggZD0iTTAgMGg4MHY4MEgweiIgZmlsbD0ibm9uZSIvPjxjaXJjbGUgY3g9IjQwIiBjeT0iNDAiIHI9IjEuNSIgZmlsbD0icmdiYSgzNCw5Nyw1MSwwLjA4KSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNhKSIvPjwvc3ZnPg==')] opacity-50" />
        <div className="relative z-10 text-center max-w-4xl mx-auto px-4">
          <Badge variant="outline" className="mb-3 sm:mb-4 gap-1.5 bg-background/50 backdrop-blur-sm text-xs sm:text-sm">
            <Gem className="h-3 w-3" /> The Hidden Layers of Northeast India
          </Badge>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-3 sm:mb-4">
            Discover Northeast India
          </h1>
          <p className="text-base sm:text-lg lg:text-xl text-foreground/80 mb-6 sm:mb-8 px-2">
            Beyond tourist trails — experience the sounds, flavors, and secret paths of India's last frontier
          </p>
          <div className="flex gap-3 sm:gap-4 justify-center flex-wrap">
            <Button size="lg" className="gradient-hero text-white" onClick={() => navigate("/ai-planner")}>
              Plan Your Journey
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate("/guides")}>
              Read Guides
            </Button>
          </div>
        </div>
      </section>

      {/* Quick Jump Nav */}
      <nav className="sticky top-16 z-30 bg-background/95 backdrop-blur-sm border-b py-2 sm:py-3">
        <div className="container mx-auto px-4">
          <div className="flex gap-1.5 sm:gap-2 justify-start sm:justify-center overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            {sections.map((s) => {
              const Icon = s.icon;
              return (
                <Button
                  key={s.id}
                  variant="ghost"
                  size="sm"
                  className="gap-1 sm:gap-1.5 text-xs whitespace-nowrap shrink-0"
                  onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" })}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {s.label}
                </Button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* 1. Regional Soundscapes */}
      <div id="soundscapes">
        <RegionalSoundscapes />
      </div>

      {/* 2. Cultural Map */}
      <section id="cultural-map" className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Cultural & Tribal Map</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Toggle tribal boundaries and discover live & upcoming festivals across the Seven Sisters and Sikkim
            </p>
          </div>
          <div className="bg-background rounded-xl shadow-lg overflow-hidden">
            <NortheastCulturalMap className="h-[500px]" />
          </div>
        </div>
      </section>

      {/* Language Helper — Collapsible */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <details className="group">
            <summary className="flex items-center justify-between cursor-pointer list-none rounded-lg border bg-card p-4 hover:bg-muted/50 transition-colors">
              <div>
                <h2 className="text-xl font-bold">Language & Etiquette Helper</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Essential phrases with audio pronunciation and cultural etiquette</p>
              </div>
              <span className="text-muted-foreground text-sm group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <div className="mt-4">
              <LanguageEtiquetteHelper />
            </div>
          </details>
        </div>
      </section>

      {/* 3. Pit-Stop Map */}
      <div id="pit-stops">
        <PitStopLayer />
      </div>

      {/* 4. Checkpoint Tracker */}
      <div id="checkpoints">
        <CheckpointTracker />
      </div>

      {/* 4b. ILP Check Gates Map (Arunachal Pradesh & Nagaland) */}
      <section id="ilp-gates" className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-8 sm:mb-12">
            <Badge variant="outline" className="mb-3 gap-1.5">
              <ShieldCheck className="h-3 w-3" /> Official ILP data
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">Map of ILP Check Gates</h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
              Switch between Arunachal Pradesh and Nagaland to see every Inner Line Permit check gate, the tourist towns
              each gate opens up and the offices authorised to issue permits. Search, filter by district and get
              turn-by-turn directions to the gate on your route.
            </p>
          </div>

          <IlpCheckGateMap />
        </div>
      </section>


      {/* 5. Destinations Grid */}
      <section id="destinations" className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Top Destinations</h2>
            <p className="text-lg text-muted-foreground">Must-visit places in Northeast India</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {destinations.map((destination, idx) => (
              <Card key={destination.id} className="overflow-hidden hover:shadow-lg transition-shadow group">
                <div className="relative cursor-pointer" onClick={() => openLightbox(idx)}>
                  <img src={destination.image} alt={destination.name} className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" decoding="async" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <ZoomIn className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
                  </div>
                  <Badge className="absolute top-3 right-3 bg-background/90 text-primary backdrop-blur-sm">{destination.state}</Badge>
                </div>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-xl">{destination.name}</CardTitle>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="text-sm font-medium">{destination.rating}</span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{destination.description}</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <div className="flex items-center gap-1"><Calendar className="h-4 w-4 text-muted-foreground" /><span>Best: {destination.bestTime}</span></div>
                      <div className="flex items-center gap-1"><MapPin className="h-4 w-4 text-muted-foreground" /><span>{destination.duration}</span></div>
                    </div>
                    <div>
                      <p className="text-sm font-medium mb-2">Highlights:</p>
                      <div className="flex flex-wrap gap-1">
                        {destination.highlights.map((h, i) => <Badge key={i} variant="secondary" className="text-xs">{h}</Badge>)}
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button className="flex-1" size="sm" onClick={() => navigate(`/ai-planner?destination=${encodeURIComponent(destination.name)}`)}>Plan Visit</Button>
                      <Button variant="outline" size="sm">Learn More</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Hidden Gems Teaser */}
      <section id="hidden-gems" className="py-16 bg-gradient-to-b from-muted/30 to-background">
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center">
              <Gem className="h-5 w-5 text-purple-600" />
            </div>
            <h2 className="text-3xl font-bold">Hidden Gem Unlock System</h2>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            Explore responsibly and earn badges for visiting off-the-beaten-path locations. Use Local Pilots and village homestays to earn Eco-Points.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4 max-w-3xl mx-auto mb-8">
            {[
              { emoji: "💎", name: "Hidden Gem Hunter", desc: "Visit 5+ secret spots" },
              { emoji: "🌿", name: "Eco Warrior", desc: "100+ eco-points" },
              { emoji: "💗", name: "Local Champion", desc: "3+ Local Pilot trips" },
              { emoji: "🏕️", name: "Digital Nomad", desc: "5+ village homestays" },
              { emoji: "⭐", name: "Seven Sisters", desc: "Visit all 7 states" },
            ].map((b) => (
              <Card key={b.name} className="p-3 text-center hover:shadow-md transition-shadow">
                <p className="text-2xl mb-1">{b.emoji}</p>
                <p className="text-xs font-semibold">{b.name}</p>
                <p className="text-[10px] text-muted-foreground">{b.desc}</p>
              </Card>
            ))}
          </div>
          <Button size="lg" onClick={() => navigate("/community")}>
            Start Earning Badges
          </Button>
        </div>
      </section>

      {/* Experiences */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Unique Experiences</h2>
            <p className="text-lg text-muted-foreground">What makes Northeast India special</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {experiences.map((exp, i) => {
              const Icon = exp.icon;
              return (
                <Card key={i} className="text-center hover:shadow-lg transition-shadow">
                  <CardHeader>
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Icon className="h-8 w-8 text-primary" />
                    </div>
                    <CardTitle className="text-lg">{exp.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">{exp.description}</p>
                    <div className="space-y-1">
                      {exp.locations.map((loc, idx) => <Badge key={idx} variant="outline" className="text-xs mr-1">{loc}</Badge>)}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-gradient-to-r from-primary to-accent text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Explore Northeast India?</h2>
          <p className="text-xl mb-8 opacity-90">Let us help you plan the perfect Northeast India adventure</p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button size="lg" variant="secondary" onClick={() => navigate("/ai-planner")}>Start Planning</Button>
            <Button size="lg" variant="outline" className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10" onClick={() => navigate("/guides")}>
              Get Travel Guide
            </Button>
          </div>
        </div>
      </section>

      <Footer />

      <ImageLightbox
        images={destinations.map((d) => ({ src: d.image, alt: d.name, caption: `${d.name}, ${d.state} — ${d.description}` }))}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
      />
    </div>
  );
};

export default Northeast;
