import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Star, Quote, ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { useTestimonials, Testimonial } from "@/hooks/useTestimonials";
import TestimonialForm from "@/components/TestimonialForm";
import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const fallbackTestimonials: Testimonial[] = [
  { id: "1", name: "Priya Sharma", location: "Delhi", rating: 5, message: "The permit detection saved us so much hassle! We had no idea about ILP requirements until TripWeave flagged it. Our Tawang trip was seamless.", trip_name: "Tawang Circuit", avatar_url: null, created_at: new Date().toISOString() },
  { id: "2", name: "Rahul Deshmukh", location: "Mumbai", rating: 5, message: "The mountain ETA buffer is genius. Google Maps said 4 hours, TripWeave said 6 — and it was right. No more rushing through winding roads!", trip_name: "Meghalaya Explorer", avatar_url: null, created_at: new Date().toISOString() },
  { id: "3", name: "Ananya Krishnan", location: "Bangalore", rating: 5, message: "Found an incredible local pilot through TripWeave who knew every hidden waterfall. The community recommendations are gold!", trip_name: "Kaziranga & Majuli", avatar_url: null, created_at: new Date().toISOString() },
];

const avatarGradients = [
  "from-primary to-rose-500",
  "from-violet-500 to-indigo-500",
  "from-sky-500 to-cyan-500",
  "from-accent to-emerald-500",
  "from-amber-500 to-orange-500",
];

const TestimonialCard = ({ testimonial, index }: { testimonial: Testimonial; index: number }) => {
  const initials = testimonial.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  const gradient = avatarGradients[index % avatarGradients.length];

  return (
    <div className="min-w-[340px] max-w-[340px] md:min-w-[400px] md:max-w-[400px] flex-shrink-0">
      <div className="h-full premium-card rounded-3xl p-7 group">
        {/* Gradient hover wash */}
        <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/[0.03] to-accent/[0.02] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

        <div className="relative z-10">
          <Quote className="h-8 w-8 text-primary/20 mb-5" />

          <p className="text-foreground/85 text-[15px] leading-relaxed mb-6 line-clamp-4">
            "{testimonial.message}"
          </p>

          <div className="flex items-center gap-1 mb-6">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className={`h-4 w-4 ${i < testimonial.rating ? "fill-amber-400 text-amber-400" : "text-border"}`} />
            ))}
          </div>

          <div className="flex items-center gap-3 pt-5 border-t border-border/30">
            <Avatar className="h-11 w-11 ring-2 ring-white shadow-lg">
              <AvatarFallback className={`bg-gradient-to-br ${gradient} text-white text-sm font-semibold`}>
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{testimonial.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {testimonial.trip_name && `${testimonial.trip_name} · `}
                {testimonial.location || "India"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const LoadingSkeleton = () => (
  <div className="flex gap-5 px-4">
    {[1, 2, 3].map((i) => (
      <div key={i} className="min-w-[340px] md:min-w-[400px] p-7 rounded-3xl border border-border/50 bg-card">
        <Skeleton className="h-8 w-8 mb-5 rounded" />
        <Skeleton className="h-20 w-full mb-6" />
        <Skeleton className="h-4 w-24 mb-6" />
        <div className="flex items-center gap-3 pt-5 border-t border-border/30">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div><Skeleton className="h-4 w-24 mb-1" /><Skeleton className="h-3 w-32" /></div>
        </div>
      </div>
    ))}
  </div>
);

const Testimonials = () => {
  const { data: testimonials, isLoading } = useTestimonials(10);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const displayTestimonials = testimonials && testimonials.length > 0 ? testimonials : fallbackTestimonials;

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) { el.addEventListener("scroll", checkScroll); return () => el.removeEventListener("scroll", checkScroll); }
  }, [displayTestimonials]);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: direction === "left" ? -420 : 420, behavior: "smooth" });
  };

  return (
    <section className="py-28 md:py-36 relative overflow-hidden">
      <div className="absolute inset-0 aurora-bg opacity-30" />
      <div className="absolute top-1/3 left-1/4 w-[400px] h-[400px] bg-gradient-to-br from-primary/[0.04] to-rose-500/[0.02] rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/20 bg-amber-500/[0.05] text-amber-600 text-xs font-semibold tracking-[0.15em] uppercase mb-6"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400" />
            Traveller Stories
          </motion.div>

          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-foreground mb-5 leading-[1.05]">
            Loved by <span className="text-gradient-warm">explorers</span> like you
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-lg leading-relaxed mb-7">
            Real experiences from travellers who discovered Northeast India
          </p>
          <TestimonialForm />
        </motion.div>

        {/* Carousel */}
        <div className="relative">
          {canScrollLeft && (
            <Button variant="outline" size="icon" className="absolute left-0 top-1/2 -translate-y-1/2 z-10 rounded-full shadow-lg border-border/50 bg-card/90 backdrop-blur-sm hidden md:flex hover:bg-primary/5 hover:border-primary/20 hover:shadow-glow transition-all duration-300" onClick={() => scroll("left")}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
          )}
          {canScrollRight && (
            <Button variant="outline" size="icon" className="absolute right-0 top-1/2 -translate-y-1/2 z-10 rounded-full shadow-lg border-border/50 bg-card/90 backdrop-blur-sm hidden md:flex hover:bg-primary/5 hover:border-primary/20 hover:shadow-glow transition-all duration-300" onClick={() => scroll("right")}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          )}

          <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-background to-transparent z-[5] pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-background to-transparent z-[5] pointer-events-none" />

          {isLoading ? (
            <LoadingSkeleton />
          ) : (
            <div ref={scrollRef} className="flex gap-5 overflow-x-auto px-4 py-2 scroll-smooth scrollbar-hide">
              {displayTestimonials.map((testimonial, index) => (
                <motion.div key={testimonial.id} initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: index * 0.08 }}>
                  <TestimonialCard testimonial={testimonial} index={index} />
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-wrap items-center justify-center gap-8 mt-20 pt-12 border-t border-border/20"
        >
          {[
            { value: "4.9/5", label: "Average Rating" },
            { value: "50K+", label: "Happy Travellers" },
            { value: "8", label: "NE States" },
            { value: "1000+", label: "Local Pilots" },
          ].map((stat, index) => (
            <div key={stat.label} className="flex items-center gap-4">
              {index > 0 && <div className="w-px h-10 bg-border/30 hidden sm:block mr-2" />}
              <div className="text-center px-3">
                <div className="font-display text-3xl text-gradient-warm">{stat.value}</div>
                <div className="text-xs text-muted-foreground mt-1 font-medium uppercase tracking-wider">{stat.label}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default Testimonials;
