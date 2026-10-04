import {
  Brain,
  Map,
  Users,
  Smartphone,
  Route,
  MapPin,
  Calendar,
  Fuel,
  Navigation,
  Download,
  Star,
  CreditCard,
  ArrowRight,
  Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const Features = () => {
  const mainFeatures = [
    {
      icon: Brain,
      title: "AI Autopilot Itinerary",
      description: "Smart travel plans based on budget, duration, and preferences. The AI suggests best routes and hidden gems.",
      gradient: "from-primary/15 to-rose-500/10",
      iconGradient: "from-primary to-rose-500",
    },
    {
      icon: Map,
      title: "Interactive Trip Planner",
      description: "Plan routes with up to 100 waypoints. Drag & drop to reorder stops with real-time travel estimates.",
      gradient: "from-violet-500/15 to-indigo-500/10",
      iconGradient: "from-violet-500 to-indigo-500",
    },
    {
      icon: Users,
      title: "Collaborative Planning",
      description: "Invite friends and family to co-edit trips. Make group decisions with shared itineraries and voting.",
      gradient: "from-sky-500/15 to-cyan-500/10",
      iconGradient: "from-sky-500 to-cyan-500",
    },
    {
      icon: Smartphone,
      title: "Offline Access",
      description: "Download maps and trip details for offline access — never worry about connectivity in remote areas.",
      gradient: "from-accent/15 to-emerald-500/10",
      iconGradient: "from-accent to-emerald-500",
    },
  ];

  const additionalFeatures = [
    { icon: Route, title: "Smart Routing", description: "Avoid tolls, ferries, highways, or dirt roads" },
    { icon: MapPin, title: "1000+ POIs", description: "Curated places with photos and reviews" },
    { icon: Calendar, title: "Daily Itineraries", description: "Day-by-day plans with timings" },
    { icon: Fuel, title: "Cost Calculator", description: "Real-time fuel cost estimation" },
    { icon: Navigation, title: "Turn-by-Turn Nav", description: "Google Maps integration" },
    { icon: Download, title: "Export & Share", description: "PDF export and email sharing" },
    { icon: Star, title: "Community Reviews", description: "Reviews with photo uploads" },
    { icon: CreditCard, title: "Integrated Bookings", description: "IRCTC, RedBus, OYO — direct" },
  ];

  return (
    <section className="py-28 md:py-36 relative overflow-hidden">
      {/* Decorative orbs */}
      <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-gradient-to-br from-primary/[0.04] to-rose-500/[0.02] rounded-full blur-3xl translate-x-1/3 pointer-events-none" />
      <div className="absolute bottom-20 left-0 w-[400px] h-[400px] bg-gradient-to-br from-accent/[0.04] to-emerald-500/[0.02] rounded-full blur-3xl -translate-x-1/3 pointer-events-none" />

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
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-accent/20 bg-accent/[0.05] text-accent text-xs font-semibold tracking-[0.15em] uppercase mb-6"
          >
            <Zap className="h-3.5 w-3.5" />
            Platform
          </motion.div>

          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-foreground mb-5 leading-[1.05]">
            Why travellers choose{" "}
            <span className="text-gradient">TripWeave</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg leading-relaxed">
            The most comprehensive trip planning platform for India — designed by
            Indian travellers, for Indian travellers.
          </p>
        </motion.div>

        {/* Bento Grid — Main Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
          {mainFeatures.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className={`group relative premium-card rounded-3xl p-8 md:p-10 overflow-hidden`}
            >
              {/* Gradient overlay on hover */}
              <div className={`absolute inset-0 rounded-3xl bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />

              <div className="relative z-10">
                {/* Icon with gradient bg */}
                <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.iconGradient} mb-7 shadow-lg transition-transform duration-400 group-hover:scale-110 group-hover:-rotate-3`}>
                  <feature.icon className="h-6 w-6 text-white" />
                </div>

                <h3 className="text-xl font-semibold text-foreground mb-3 tracking-tight">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Additional Features — Compact bento */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl border border-border/40 bg-gradient-to-br from-muted/50 to-muted/20 p-8 md:p-10 backdrop-blur-sm"
        >
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
              <Zap className="h-4 w-4 text-white" />
            </div>
            <h3 className="font-display text-2xl text-foreground">
              Everything you need
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {additionalFeatures.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: index * 0.04 }}
                className="group flex items-start gap-3.5 p-4 rounded-2xl hover:bg-card/80 hover:shadow-sm transition-all duration-300"
              >
                <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-primary/[0.08] flex items-center justify-center group-hover:bg-primary/[0.14] transition-colors duration-300">
                  <feature.icon className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-foreground mb-0.5">{feature.title}</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{feature.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* CTA Banner */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mt-16"
        >
          <div className="relative rounded-3xl overflow-hidden">
            <div className="absolute inset-0">
              <img
                src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&q=80&w=1600"
                alt="Scenic valley"
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-foreground/92 via-foreground/80 to-foreground/60" />
              {/* Warm wash */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-accent/10 mix-blend-overlay" />
            </div>

            <div className="relative z-10 px-8 md:px-14 py-16 md:py-20 flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="text-center md:text-left max-w-xl">
                <h3 className="font-display text-3xl md:text-4xl text-white mb-4 leading-tight">
                  Ready to explore India?
                </h3>
                <p className="text-white/65 text-lg leading-relaxed">
                  Join thousands who've discovered Northeast India with our AI-powered platform.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  to="/plan"
                  className="group inline-flex items-center gap-2.5 bg-white text-foreground px-8 py-4 rounded-full text-sm font-semibold transition-all duration-400 hover:shadow-xl hover:-translate-y-1"
                >
                  Start planning free
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/ai-planner"
                  className="inline-flex items-center gap-2.5 border-2 border-white/25 text-white px-8 py-4 rounded-full text-sm font-semibold transition-all duration-400 hover:bg-white/10 hover:border-white/40"
                >
                  Try AI Planner
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Features;