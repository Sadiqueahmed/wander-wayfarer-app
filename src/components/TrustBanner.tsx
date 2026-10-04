import { motion } from "framer-motion";
import { Shield, Award, Users, MapPin } from "lucide-react";

const stats = [
  { icon: Users, value: "50K+", label: "Travellers", color: "from-primary/20 to-primary/5" },
  { icon: MapPin, value: "60+", label: "Destinations", color: "from-accent/20 to-accent/5" },
  { icon: Shield, value: "100%", label: "Permit Accuracy", color: "from-emerald-500/20 to-emerald-500/5" },
  { icon: Award, value: "4.9★", label: "User Rating", color: "from-amber-500/20 to-amber-500/5" },
];

const TrustBanner = ({ className }: { className?: string }) => {
  return (
    <section className="py-8 relative overflow-hidden">
      {/* Subtle aurora background */}
      <div className="absolute inset-0 aurora-bg opacity-50" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="flex flex-wrap items-center justify-center gap-6 md:gap-8"
        >
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.1 }}
              className="group flex items-center gap-3.5 px-5 py-3 rounded-2xl border border-border/40 bg-card/50 backdrop-blur-sm hover:border-primary/20 hover:shadow-premium transition-all duration-400"
            >
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center transition-transform duration-300 group-hover:scale-110`}>
                <stat.icon className="h-5 w-5 text-foreground/70" />
              </div>
              <div>
                <div className="font-display text-2xl text-foreground leading-none">
                  {stat.value}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5 font-medium uppercase tracking-wider">
                  {stat.label}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default TrustBanner;
