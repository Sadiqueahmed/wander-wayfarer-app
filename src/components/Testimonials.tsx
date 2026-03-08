import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Star, Quote, ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { useTestimonials, Testimonial } from "@/hooks/useTestimonials";
import TestimonialForm from "@/components/TestimonialForm";
import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

// Fallback static testimonials when DB is empty
const fallbackTestimonials: Testimonial[] = [
  {
    id: "1",
    name: "Priya Sharma",
    location: "Delhi",
    rating: 5,
    message: "The permit detection saved us so much hassle! We had no idea about ILP requirements until TripWeave flagged it. Our Tawang trip was seamless.",
    trip_name: "Tawang Circuit",
    avatar_url: null,
    created_at: new Date().toISOString(),
  },
  {
    id: "2",
    name: "Rahul Deshmukh",
    location: "Mumbai",
    rating: 5,
    message: "The mountain ETA buffer is genius. Google Maps said 4 hours, TripWeave said 6 — and it was right. No more rushing through winding roads!",
    trip_name: "Meghalaya Explorer",
    avatar_url: null,
    created_at: new Date().toISOString(),
  },
  {
    id: "3",
    name: "Ananya Krishnan",
    location: "Bangalore",
    rating: 5,
    message: "Found an incredible local pilot through TripWeave who knew every hidden waterfall. The community recommendations are gold!",
    trip_name: "Kaziranga & Majuli",
    avatar_url: null,
    created_at: new Date().toISOString(),
  },
];

const TestimonialCard = ({ testimonial }: { testimonial: Testimonial }) => {
  const initials = testimonial.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Card className="min-w-[320px] max-w-[320px] md:min-w-[380px] md:max-w-[380px] flex-shrink-0 border-0 bg-card/80 backdrop-blur-sm shadow-lg hover:shadow-xl transition-shadow">
      <CardContent className="p-6">
        <Quote className="h-8 w-8 text-primary/20 mb-4" />

        <p className="text-foreground/90 text-sm leading-relaxed mb-4 line-clamp-4">
          "{testimonial.message}"
        </p>

        <div className="flex items-center gap-1 mb-4">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className={`h-4 w-4 ${
                i < testimonial.rating
                  ? "fill-primary text-primary"
                  : "text-muted-foreground/30"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-3 pt-4 border-t border-border/50">
          <Avatar className="h-10 w-10 ring-2 ring-primary/20">
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{testimonial.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {testimonial.trip_name && `${testimonial.trip_name} • `}
              {testimonial.location || "India"}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const LoadingSkeleton = () => (
  <div className="flex gap-6 px-4">
    {[1, 2, 3].map((i) => (
      <div key={i} className="min-w-[320px] md:min-w-[380px] p-6 rounded-lg bg-card">
        <Skeleton className="h-8 w-8 mb-4" />
        <Skeleton className="h-20 w-full mb-4" />
        <Skeleton className="h-4 w-24 mb-4" />
        <div className="flex items-center gap-3 pt-4 border-t">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div>
            <Skeleton className="h-4 w-24 mb-1" />
            <Skeleton className="h-3 w-32" />
          </div>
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

  const displayTestimonials =
    testimonials && testimonials.length > 0 ? testimonials : fallbackTestimonials;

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
    if (el) {
      el.addEventListener("scroll", checkScroll);
      return () => el.removeEventListener("scroll", checkScroll);
    }
  }, [displayTestimonials]);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 400;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  return (
    <section className="py-20 bg-gradient-to-b from-background to-muted/30 relative overflow-hidden">
      {/* Decorative elements */}
      <div className="absolute top-10 left-10 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-accent/5 rounded-full blur-3xl" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-10"
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
            Traveler Stories
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Loved by <span className="text-primary">Explorers</span> Like You
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-6">
            Real experiences from travelers who discovered Northeast India with TripWeave
          </p>
          <TestimonialForm />
        </motion.div>

        {/* Horizontal scrolling carousel */}
        <div className="relative">
          {/* Scroll buttons */}
          {canScrollLeft && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute left-0 top-1/2 -translate-y-1/2 z-10 shadow-lg hidden md:flex"
              onClick={() => scroll("left")}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
          )}
          {canScrollRight && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-0 top-1/2 -translate-y-1/2 z-10 shadow-lg hidden md:flex"
              onClick={() => scroll("right")}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          )}

          {/* Gradient fades */}
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background to-transparent z-[5] pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent z-[5] pointer-events-none" />

          {isLoading ? (
            <LoadingSkeleton />
          ) : (
            <div
              ref={scrollRef}
              className="flex gap-6 overflow-x-auto scrollbar-hide px-4 py-2 scroll-smooth"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {displayTestimonials.map((testimonial, index) => (
                <motion.div
                  key={testimonial.id}
                  initial={{ opacity: 0, x: 50 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.1 }}
                >
                  <TestimonialCard testimonial={testimonial} />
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
          className="flex flex-wrap items-center justify-center gap-8 mt-14 pt-10 border-t border-border/30"
        >
          <div className="text-center">
            <div className="text-3xl font-bold text-foreground">4.9/5</div>
            <div className="text-sm text-muted-foreground">Average Rating</div>
          </div>
          <div className="w-px h-10 bg-border hidden sm:block" />
          <div className="text-center">
            <div className="text-3xl font-bold text-foreground">50K+</div>
            <div className="text-sm text-muted-foreground">Happy Travelers</div>
          </div>
          <div className="w-px h-10 bg-border hidden sm:block" />
          <div className="text-center">
            <div className="text-3xl font-bold text-foreground">8</div>
            <div className="text-sm text-muted-foreground">NE States</div>
          </div>
          <div className="w-px h-10 bg-border hidden sm:block" />
          <div className="text-center">
            <div className="text-3xl font-bold text-foreground">1000+</div>
            <div className="text-sm text-muted-foreground">Local Pilots</div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Testimonials;
