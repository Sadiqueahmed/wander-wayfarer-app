import { motion } from "framer-motion";
import { Quote, MapPin, Star, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const STORIES = [
  {
    name: "Arjun Nair",
    route: "Guwahati → Tawang via Sela Pass",
    avatar: "AN",
    quote:
      "The offline survival PDF saved us when signal died 30 km before Sela. Every gate timing and mechanic number was right there on our phone.",
    rating: 5,
    tag: "Verified Route",
  },
  {
    name: "Priya Sharma",
    route: "Shillong → Dawki → Cherrapunji Loop",
    avatar: "PS",
    quote:
      "The permit alerts caught that we needed an ILP for our Manipur extension. Would have been turned back at Mao Gate without it.",
    rating: 5,
    tag: "Verified Route",
  },
  {
    name: "Rahul Deka",
    route: "Ziro Valley Festival Run",
    avatar: "RD",
    quote:
      "Booked a bamboo homestay through the host's direct WhatsApp link — no middleman fees. The Apatani family cooked us dinner over a wood fire.",
    rating: 5,
    tag: "Verified Stay",
  },
];

const CommunityStories = () => {
  const navigate = useNavigate();

  return (
    <section className="py-20 sm:py-24 px-4" style={{ background: "#FAF7F2" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, ease: EASE }}
        >
          <h2
            className="font-display text-3xl sm:text-4xl font-semibold mb-3"
            style={{ color: "#14120F" }}
          >
            Stories from the Road
          </h2>
          <p className="text-base max-w-lg mx-auto" style={{ color: "#14120F", opacity: 0.45 }}>
            Real expedition logs from riders and travelers who planned with TripWeave.
          </p>
        </motion.div>

        {/* Stories grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STORIES.map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1, ease: EASE }}
              className="rounded-2xl border border-[#14120F]/[0.06] p-5 sm:p-6"
              style={{ background: "#fff" }}
            >
              {/* Quote icon */}
              <Quote className="h-5 w-5 mb-4" style={{ color: "#D97706", opacity: 0.3 }} />

              {/* Quote text */}
              <p
                className="text-[13px] leading-relaxed mb-5 italic"
                style={{ color: "#14120F", opacity: 0.6 }}
              >
                "{s.quote}"
              </p>

              {/* Author */}
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: "#14120F", color: "#FAF7F2" }}
                >
                  {s.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold" style={{ color: "#14120F" }}>
                    {s.name}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-2.5 w-2.5 flex-shrink-0" style={{ color: "#D97706" }} />
                    <span
                      className="text-[11px] truncate"
                      style={{ color: "#14120F", opacity: 0.4 }}
                    >
                      {s.route}
                    </span>
                  </div>
                </div>
              </div>

              {/* Rating & badge */}
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#14120F]/[0.05]">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: s.rating }).map((_, j) => (
                    <Star key={j} className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                  ))}
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/15">
                  {s.tag}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* CTA */}
        <motion.div
          className="text-center mt-10"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.2, ease: EASE }}
        >
          <Button
            onClick={() => navigate("/community")}
            variant="ghost"
            className="gap-2 text-sm font-semibold"
            style={{ color: "#D97706" }}
          >
            Explore Community Stories
            <ArrowRight className="h-4 w-4" />
          </Button>
        </motion.div>
      </div>
    </section>
  );
};

export default CommunityStories;
