import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, MapPin, Clock, CalendarCheck, AlertTriangle, ChevronDown, ArrowRight } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const FeaturedDestinations = () => {
  const destinations = [
    { id: 1, name: "Shillong", state: "Meghalaya", image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?q=80&w=2070", rating: 4.8, reviews: 2341, duration: "3-4 days", category: "Hill Station", highlights: ["Scotland of the East", "Living Root Bridges", "Waterfalls"], description: "The Scotland of the East with its rolling hills, pine forests, and vibrant culture." },
    { id: 2, name: "Kaziranga National Park", state: "Assam", image: "https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?q=80&w=2070", rating: 4.9, reviews: 1876, duration: "2-3 days", category: "Wildlife", highlights: ["One-horned Rhinoceros", "UNESCO World Heritage", "Safari"], description: "Home to the world's largest population of one-horned rhinoceros." },
    { id: 3, name: "Tawang", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=2070", rating: 4.7, reviews: 1234, duration: "4-5 days", category: "Mountain", highlights: ["Buddhist Monastery", "Himalayan Views", "War Memorial"], description: "Serene mountain town with the largest monastery in India." },
    { id: 4, name: "Majuli Island", state: "Assam", image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=2070", rating: 4.6, reviews: 987, duration: "2-3 days", category: "Cultural", highlights: ["River Island", "Satras", "Traditional Arts"], description: "World's largest river island with rich Assamese culture." },
    { id: 5, name: "Darjeeling", state: "West Bengal", image: "https://images.unsplash.com/photo-1622308644420-b20142dc993c?q=80&w=2070", rating: 4.8, reviews: 3456, duration: "3-4 days", category: "Hill Station", highlights: ["Tea Gardens", "Toy Train", "Kanchenjunga Views"], description: "Famous for its tea gardens and stunning Himalayan views." },
    { id: 6, name: "Kohima", state: "Nagaland", image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=2070", rating: 4.5, reviews: 756, duration: "2-3 days", category: "Cultural", highlights: ["Hornbill Festival", "War Cemetery", "Tribal Culture"], description: "Experience the rich tribal culture of the Naga people." },
    { id: 7, name: "Ziro Valley", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=2070", rating: 4.6, reviews: 543, duration: "3-4 days", category: "Cultural", highlights: ["Apatani Tribe", "Music Festival", "Pine Groves"], description: "UNESCO site known for unique tribal culture and music festival." },
    { id: 8, name: "Mawlynnong", state: "Meghalaya", image: "https://images.unsplash.com/photo-1448375240586-882707db888b?q=80&w=2070", rating: 4.7, reviews: 432, duration: "1-2 days", category: "Cultural", highlights: ["Cleanest Village", "Living Root Bridge", "Tree House"], description: "Asia's cleanest village with incredible living root bridges." },
    { id: 9, name: "Dirang", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?q=80&w=2070", rating: 4.5, reviews: 298, duration: "2-3 days", category: "Mountain", highlights: ["Hot Springs", "Apple Orchards", "Dzong Fort"], description: "Charming valley town with hot springs and mountain views." },
    { id: 10, name: "Mokokchung", state: "Nagaland", image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2070", rating: 4.4, reviews: 187, duration: "2-3 days", category: "Cultural", highlights: ["Ao Naga Culture", "Traditional Villages", "Handicrafts"], description: "Cultural center of the Ao Nagas with rich traditions." },
    { id: 11, name: "Cherrapunji", state: "Meghalaya", image: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?q=80&w=2070", rating: 4.6, reviews: 765, duration: "2-3 days", category: "Hill Station", highlights: ["Wettest Place", "Living Root Bridges", "Nohkalikai Falls"], description: "One of the wettest places on Earth with spectacular waterfalls." },
    { id: 12, name: "Bomdila", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?q=80&w=2070", rating: 4.3, reviews: 234, duration: "2-3 days", category: "Mountain", highlights: ["Buddhist Monastery", "Apple Orchards", "Craft Center"], description: "Scenic hill station with Buddhist monasteries." },
  ];

  const bestTimeData: Record<string, { months: number[]; label: string; reason: string }> = {
    Shillong: { months: [9, 10, 11, 0, 1, 2, 3, 4], label: "Oct – May", reason: "Clear skies, pleasant weather." },
    "Kaziranga National Park": { months: [10, 11, 0, 1, 2, 3], label: "Nov – Apr", reason: "Park open for safaris." },
    Tawang: { months: [2, 3, 4, 8, 9], label: "Mar – May, Sep – Oct", reason: "Clear Himalayan views." },
    "Majuli Island": { months: [9, 10, 11, 0, 1, 2], label: "Oct – Mar", reason: "Dry season ideal for exploring." },
    Darjeeling: { months: [2, 3, 4, 9, 10], label: "Mar – May, Oct – Nov", reason: "Best Kanchenjunga views." },
    Kohima: { months: [9, 10, 11, 0, 1, 2], label: "Oct – Mar", reason: "Cool weather. Hornbill Festival in Dec." },
    "Ziro Valley": { months: [2, 3, 4, 8, 9], label: "Mar – May, Sep – Oct", reason: "Music festival in Sep." },
    Mawlynnong: { months: [9, 10, 11, 0, 1, 2, 3], label: "Oct – Apr", reason: "Dry trails to root bridges." },
    Dirang: { months: [2, 3, 4, 9, 10], label: "Mar – May, Sep – Oct", reason: "Apple blossoms in spring." },
    Mokokchung: { months: [9, 10, 11, 0, 1, 2], label: "Oct – Mar", reason: "Pleasant for cultural exploration." },
    Cherrapunji: { months: [9, 10, 11, 0, 1, 2, 3], label: "Oct – Apr", reason: "Spectacular post-monsoon waterfalls." },
    Bomdila: { months: [2, 3, 4, 9, 10], label: "Mar – May, Sep – Oct", reason: "Clear mountain views." },
  };

  const currentMonth = new Date().getMonth();
  const getBestTimeStatus = (name: string) => {
    const data = bestTimeData[name];
    if (!data) return { isIdeal: true, label: "Year-round", reason: "Good anytime." };
    return { isIdeal: data.months.includes(currentMonth), label: data.label, reason: data.reason };
  };

  const getCategoryStyle = (category: string) => {
    switch (category) {
      case "Hill Station": return "bg-emerald-500/90 text-white";
      case "Wildlife": return "bg-amber-500/90 text-white";
      case "Mountain": return "bg-sky-500/90 text-white";
      case "Cultural": return "bg-violet-500/90 text-white";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const [showAll, setShowAll] = useState(false);
  const displayed = showAll ? destinations : destinations.slice(0, 6);

  return (
    <section className="py-28 md:py-36 relative overflow-hidden">
      <div className="absolute inset-0 aurora-bg opacity-40" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/[0.05] text-primary text-xs font-semibold tracking-[0.15em] uppercase mb-6"
          >
            <MapPin className="h-3.5 w-3.5" />
            Explore Northeast
          </motion.div>

          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-foreground mb-5 leading-[1.05]">
            Featured <span className="text-gradient-cool">destinations</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg leading-relaxed">
            Discover the most breathtaking destinations across Northeast India
          </p>
        </motion.div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayed.map((dest, index) => (
            <motion.div
              key={dest.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: index * 0.06 }}
            >
              <div className="group h-full premium-card rounded-3xl overflow-hidden">
                {/* Image */}
                <div className="relative h-56 overflow-hidden">
                  <img
                    src={dest.image}
                    alt={dest.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

                  {/* Category */}
                  <div className="absolute top-4 left-4">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold shadow-lg backdrop-blur-sm ${getCategoryStyle(dest.category)}`}>
                      {dest.category}
                    </span>
                  </div>

                  {/* Rating */}
                  <div className="absolute top-4 right-4 flex items-center gap-1 bg-white/95 backdrop-blur-sm rounded-full px-2.5 py-1 shadow-lg">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span className="text-xs font-bold text-foreground">{dest.rating}</span>
                  </div>

                  {/* Name overlay */}
                  <div className="absolute bottom-0 inset-x-0 p-5">
                    <h3 className="text-xl font-semibold text-white tracking-tight">{dest.name}</h3>
                    <div className="flex items-center gap-1 text-white/75 text-sm mt-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {dest.state}
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5">
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2 leading-relaxed">{dest.description}</p>

                  {/* Best time */}
                  {(() => {
                    const s = getBestTimeStatus(dest.name);
                    return (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className={`flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl mb-4 transition-colors ${
                              s.isIdeal
                                ? "bg-emerald-500/[0.08] text-emerald-600 border border-emerald-500/15"
                                : "bg-amber-500/[0.08] text-amber-600 border border-amber-500/15"
                            }`}>
                              {s.isIdeal ? <CalendarCheck className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                              <span>{s.isIdeal ? "Great time to visit" : "Off-season"}</span>
                              <span className="ml-auto opacity-60">{s.label}</span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-[220px] text-xs">{s.reason}</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    );
                  })()}

                  {/* Meta */}
                  <div className="flex items-center justify-between mb-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{dest.duration}</div>
                    <span>{dest.reviews.toLocaleString()} reviews</span>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {dest.highlights.slice(0, 2).map((h) => (
                      <Badge key={h} variant="outline" className="text-[11px] font-normal border-border/50 text-muted-foreground rounded-full">{h}</Badge>
                    ))}
                  </div>

                  {/* CTA */}
                  <Link
                    to={`/plan?to=${encodeURIComponent(dest.name)}`}
                    className="group/btn flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground text-sm font-semibold transition-all duration-400 hover:shadow-glow hover:-translate-y-px btn-shimmer"
                  >
                    Plan trip
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover/btn:translate-x-1" />
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Show all */}
        {!showAll && destinations.length > 6 && (
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mt-14">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setShowAll(true)}
              className="gap-2 rounded-full px-8 border-border/50 hover:border-primary/30 hover:bg-primary/[0.04] hover:shadow-glow transition-all duration-400"
            >
              View all {destinations.length} destinations
              <ChevronDown className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default FeaturedDestinations;