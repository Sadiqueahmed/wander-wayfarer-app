import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, MapPin, Clock, CalendarCheck, AlertTriangle, ChevronDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion } from "framer-motion";

const FeaturedDestinations = () => {
  const destinations = [
    {
      id: 1,
      name: "Shillong",
      state: "Meghalaya",
      image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?q=80&w=2070",
      rating: 4.8,
      reviews: 2341,
      duration: "3-4 days",
      category: "Hill Station",
      highlights: ["Scotland of the East", "Living Root Bridges", "Waterfalls"],
      description: "The Scotland of the East with its rolling hills, pine forests, and vibrant culture."
    },
    {
      id: 2,
      name: "Kaziranga National Park",
      state: "Assam",
      image: "https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?q=80&w=2070",
      rating: 4.9,
      reviews: 1876,
      duration: "2-3 days",
      category: "Wildlife",
      highlights: ["One-horned Rhinoceros", "UNESCO World Heritage", "Safari"],
      description: "Home to the world's largest population of one-horned rhinoceros."
    },
    {
      id: 3,
      name: "Tawang",
      state: "Arunachal Pradesh",
      image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=2070",
      rating: 4.7,
      reviews: 1234,
      duration: "4-5 days",
      category: "Mountain",
      highlights: ["Buddhist Monastery", "Himalayan Views", "War Memorial"],
      description: "Serene mountain town with the largest monastery in India."
    },
    {
      id: 4,
      name: "Majuli Island",
      state: "Assam",
      image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=2070",
      rating: 4.6,
      reviews: 987,
      duration: "2-3 days",
      category: "Cultural",
      highlights: ["River Island", "Satras", "Traditional Arts"],
      description: "World's largest river island with rich Assamese culture and traditions."
    },
    {
      id: 5,
      name: "Darjeeling",
      state: "West Bengal",
      image: "https://images.unsplash.com/photo-1622308644420-b20142dc993c?q=80&w=2070",
      rating: 4.8,
      reviews: 3456,
      duration: "3-4 days",
      category: "Hill Station",
      highlights: ["Tea Gardens", "Toy Train", "Kanchenjunga Views"],
      description: "Famous for its tea gardens and stunning views of the Himalayas."
    },
    {
      id: 6,
      name: "Kohima",
      state: "Nagaland",
      image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=2070",
      rating: 4.5,
      reviews: 756,
      duration: "2-3 days",
      category: "Cultural",
      highlights: ["Hornbill Festival", "War Cemetery", "Tribal Culture"],
      description: "Experience the rich tribal culture and history of the Naga people."
    },
    {
      id: 7,
      name: "Ziro Valley",
      state: "Arunachal Pradesh",
      image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=2070",
      rating: 4.6,
      reviews: 543,
      duration: "3-4 days",
      category: "Cultural",
      highlights: ["Apatani Tribe", "Music Festival", "Pine Groves"],
      description: "UNESCO World Heritage site known for its unique tribal culture and music festival."
    },
    {
      id: 8,
      name: "Mawlynnong",
      state: "Meghalaya",
      image: "https://images.unsplash.com/photo-1448375240586-882707db888b?q=80&w=2070",
      rating: 4.7,
      reviews: 432,
      duration: "1-2 days",
      category: "Cultural",
      highlights: ["Cleanest Village", "Living Root Bridge", "Tree House"],
      description: "Asia's cleanest village with incredible living root bridges."
    },
    {
      id: 9,
      name: "Dirang",
      state: "Arunachal Pradesh",
      image: "https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?q=80&w=2070",
      rating: 4.5,
      reviews: 298,
      duration: "2-3 days",
      category: "Mountain",
      highlights: ["Hot Springs", "Apple Orchards", "Dzong Fort"],
      description: "Charming valley town with hot springs and stunning mountain views."
    },
    {
      id: 10,
      name: "Mokokchung",
      state: "Nagaland",
      image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2070",
      rating: 4.4,
      reviews: 187,
      duration: "2-3 days",
      category: "Cultural",
      highlights: ["Ao Naga Culture", "Traditional Villages", "Handicrafts"],
      description: "Cultural center of the Ao Nagas with rich traditions and handicrafts."
    },
    {
      id: 11,
      name: "Cherrapunji",
      state: "Meghalaya",
      image: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?q=80&w=2070",
      rating: 4.6,
      reviews: 765,
      duration: "2-3 days",
      category: "Hill Station",
      highlights: ["Wettest Place", "Living Root Bridges", "Nohkalikai Falls"],
      description: "One of the wettest places on Earth with spectacular waterfalls."
    },
    {
      id: 12,
      name: "Bomdila",
      state: "Arunachal Pradesh",
      image: "https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?q=80&w=2070",
      rating: 4.3,
      reviews: 234,
      duration: "2-3 days",
      category: "Mountain",
      highlights: ["Buddhist Monastery", "Apple Orchards", "Craft Center"],
      description: "Scenic hill station with Buddhist monasteries and craft centers."
    }
  ];

  const bestTimeData: Record<string, { months: number[]; label: string; reason: string }> = {
    "Shillong": { months: [9, 10, 11, 0, 1, 2, 3, 4], label: "Oct – May", reason: "Clear skies, pleasant weather. Monsoon (Jun–Sep) brings heavy rain." },
    "Kaziranga National Park": { months: [10, 11, 0, 1, 2, 3], label: "Nov – Apr", reason: "Park open for safaris. Closed Jun–Oct due to flooding." },
    "Tawang": { months: [2, 3, 4, 8, 9], label: "Mar – May, Sep – Oct", reason: "Clear Himalayan views. Winter is harsh; monsoon blocks roads." },
    "Majuli Island": { months: [9, 10, 11, 0, 1, 2], label: "Oct – Mar", reason: "Dry season ideal for exploring. Monsoon causes flooding." },
    "Darjeeling": { months: [2, 3, 4, 9, 10], label: "Mar – May, Oct – Nov", reason: "Best Kanchenjunga views. Monsoon brings landslides." },
    "Kohima": { months: [9, 10, 11, 0, 1, 2], label: "Oct – Mar", reason: "Cool, dry weather. Dec hosts the famous Hornbill Festival." },
    "Ziro Valley": { months: [2, 3, 4, 8, 9], label: "Mar – May, Sep – Oct", reason: "Lush greenery, music festival in Sep. Monsoon is very wet." },
    "Mawlynnong": { months: [9, 10, 11, 0, 1, 2, 3], label: "Oct – Apr", reason: "Dry trails to root bridges. Wettest place on Earth in monsoon." },
    "Dirang": { months: [2, 3, 4, 9, 10], label: "Mar – May, Sep – Oct", reason: "Apple blossoms in spring. Roads may close in winter/monsoon." },
    "Mokokchung": { months: [9, 10, 11, 0, 1, 2], label: "Oct – Mar", reason: "Pleasant weather for cultural exploration. Monsoon is heavy." },
    "Cherrapunji": { months: [9, 10, 11, 0, 1, 2, 3], label: "Oct – Apr", reason: "Waterfalls are spectacular post-monsoon. Avoid Jun–Sep peak rain." },
    "Bomdila": { months: [2, 3, 4, 9, 10], label: "Mar – May, Sep – Oct", reason: "Clear mountain views. Heavy snow in winter, rain in monsoon." },
  };

  const currentMonth = new Date().getMonth();

  const getBestTimeStatus = (name: string): { isIdeal: boolean; label: string; reason: string } => {
    const data = bestTimeData[name];
    if (!data) return { isIdeal: true, label: "Year-round", reason: "Good to visit anytime." };
    return {
      isIdeal: data.months.includes(currentMonth),
      label: data.label,
      reason: data.reason,
    };
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "Hill Station":
        return "bg-accent text-accent-foreground";
      case "Wildlife":
        return "bg-travel-success text-white";
      case "Mountain":
        return "bg-secondary text-secondary-foreground";
      case "Cultural":
        return "bg-travel-warning text-white";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const [showAll, setShowAll] = useState(false);
  const displayedDestinations = showAll ? destinations : destinations.slice(0, 6);

  return (
    <section className="py-20 bg-muted/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            Explore Northeast
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Featured <span className="text-primary">Destinations</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Discover the most breathtaking destinations across India, especially the unexplored Northeast
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {displayedDestinations.map((destination, index) => (
            <motion.div
              key={destination.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.05 }}
            >
              <Card className="trip-card group overflow-hidden h-full">
                <div className="relative">
                  <img 
                    src={destination.image}
                    alt={destination.name}
                    className="w-full h-64 object-cover group-hover:scale-110 transition-transform duration-500"
                  loading="lazy" decoding="async" />
                  <div className="absolute top-4 left-4">
                    <Badge className={getCategoryColor(destination.category)}>
                      {destination.category}
                    </Badge>
                  </div>
                  <div className="absolute top-4 right-4 bg-card/90 backdrop-blur-sm rounded-full px-3 py-1 flex items-center space-x-1">
                    <Star className="h-4 w-4 fill-primary text-primary" />
                    <span className="text-sm font-medium">{destination.rating}</span>
                  </div>
                </div>

                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xl font-bold">{destination.name}</h3>
                    <div className="flex items-center text-muted-foreground text-sm">
                      <MapPin className="h-4 w-4 mr-1" />
                      {destination.state}
                    </div>
                  </div>

                  <p className="text-muted-foreground mb-4 line-clamp-2">
                    {destination.description}
                  </p>

                  {(() => {
                    const status = getBestTimeStatus(destination.name);
                    return (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md mb-3 ${
                              status.isIdeal
                                ? "bg-accent/20 text-accent-foreground"
                                : "bg-destructive/10 text-destructive"
                            }`}>
                              {status.isIdeal ? (
                                <CalendarCheck className="h-3.5 w-3.5" />
                              ) : (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              )}
                              <span>{status.isIdeal ? "Great time to visit" : "Off-season"}</span>
                              <span className="text-muted-foreground ml-auto">{status.label}</span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-[220px] text-xs">
                            {status.reason}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    );
                  })()}

                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Clock className="h-4 w-4 mr-1" />
                      {destination.duration}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {destination.reviews.toLocaleString()} reviews
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {destination.highlights.slice(0, 2).map((highlight) => (
                      <Badge key={highlight} variant="outline" className="text-xs">
                        {highlight}
                      </Badge>
                    ))}
                  </div>

                  <Button className="w-full" asChild>
                    <a href={`/plan?to=${encodeURIComponent(destination.name)}`}>
                      Plan Trip to {destination.name}
                    </a>
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {!showAll && destinations.length > 6 && (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mt-12"
          >
            <Button
              variant="outline"
              size="lg"
              onClick={() => setShowAll(true)}
              className="gap-2"
            >
              View All {destinations.length} Destinations
              <ChevronDown className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default FeaturedDestinations;