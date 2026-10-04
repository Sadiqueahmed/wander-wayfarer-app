import { MapPin, Brain, Route, Ticket, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const steps = [
  {
    icon: MapPin,
    step: "01",
    title: "Choose Destination",
    description: "Pick from 60+ Northeast destinations or let AI suggest based on your interests and travel dates.",
    gradient: "from-primary/15 to-primary/5",
    iconColor: "text-primary",
    glowColor: "group-hover:shadow-[0_0_30px_hsl(16_85%_58%/0.15)]",
  },
  {
    icon: Brain,
    step: "02",
    title: "AI Plans Your Trip",
    description: "Our AI builds a terrain-aware itinerary with realistic ETAs, permit alerts, and local recommendations.",
    gradient: "from-violet-500/15 to-violet-500/5",
    iconColor: "text-violet-500",
    glowColor: "group-hover:shadow-[0_0_30px_rgba(139,92,246,0.15)]",
  },
  {
    icon: Route,
    step: "03",
    title: "Customize & Refine",
    description: "Drag-and-drop waypoints, adjust timings, add local pilots, and fine-tune every detail.",
    gradient: "from-sky-500/15 to-sky-500/5",
    iconColor: "text-sky-500",
    glowColor: "group-hover:shadow-[0_0_30px_rgba(14,165,233,0.15)]",
  },
  {
    icon: Ticket,
    step: "04",
    title: "Book & Go",
    description: "Book trains, buses, flights, and hotels through our integrated partners. Download offline maps.",
    gradient: "from-accent/15 to-accent/5",
    iconColor: "text-accent",
    glowColor: "group-hover:shadow-[0_0_30px_hsl(168_65%_42%/0.15)]",
  },
];

const HowItWorks = () => {
  return (
    <section className="py-28 md:py-36 relative overflow-hidden">
      {/* Aurora background */}
      <div className="absolute inset-0 aurora-bg" />

      {/* Animated gradient orb */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-primary/[0.04] via-accent/[0.03] to-violet-500/[0.02] blur-3xl animate-pulse-glow pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/[0.05] text-primary text-xs font-semibold tracking-[0.15em] uppercase mb-6"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            How It Works
          </motion.div>

          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-foreground mb-5 leading-[1.05]">
            Plan your trip in{" "}
            <span className="text-gradient-warm">four steps</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-lg leading-relaxed">
            From inspiration to exploration — our AI handles the complexity so you
            can focus on the adventure.
          </p>
        </motion.div>

        {/* Steps grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, index) => (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.55, delay: index * 0.12 }}
              className={`group relative premium-card rounded-3xl p-8 text-center ${step.glowColor} transition-all duration-500`}
            >
              {/* Gradient background on hover */}
              <div className={`absolute inset-0 rounded-3xl bg-gradient-to-b ${step.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />

              <div className="relative z-10">
                {/* Step number */}
                <div className="font-display text-7xl text-foreground/[0.04] leading-none mb-0 select-none">
                  {step.step}
                </div>

                {/* Icon */}
                <motion.div
                  whileHover={{ y: -4, scale: 1.08, rotate: 2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 15 }}
                  className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${step.gradient} border border-white/50 -mt-6 mb-6 shadow-lg`}
                >
                  <step.icon className={`h-7 w-7 ${step.iconColor}`} />
                </motion.div>

                <h3 className="text-lg font-semibold text-foreground mb-2.5 tracking-tight">
                  {step.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </div>

              {/* Connecting arrow (desktop) */}
              {index < steps.length - 1 && (
                <div className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20">
                  <div className="w-6 h-6 rounded-full bg-card border border-border/60 flex items-center justify-center shadow-sm">
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="text-center mt-20"
        >
          <Link
            to="/plan"
            className="group inline-flex items-center gap-3 bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground px-9 py-4 rounded-full text-sm font-semibold transition-all duration-400 hover:shadow-glow-lg hover:-translate-y-1 btn-shimmer"
          >
            Start planning — it's free
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
};

export default HowItWorks;
