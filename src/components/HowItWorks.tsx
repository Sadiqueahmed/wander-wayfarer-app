import { MapPin, Brain, Route, Ticket, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

const steps = [
  {
    icon: MapPin,
    step: "01",
    title: "Choose Destination",
    description: "Pick from 60+ Northeast destinations or let AI suggest based on your interests and travel dates.",
    color: "bg-primary",
  },
  {
    icon: Brain,
    step: "02",
    title: "AI Plans Your Trip",
    description: "Our AI builds a terrain-aware itinerary with realistic ETAs, permit alerts, and local recommendations.",
    color: "bg-accent",
  },
  {
    icon: Route,
    step: "03",
    title: "Customize & Refine",
    description: "Drag-and-drop waypoints, adjust timings, add local pilots, and fine-tune every detail.",
    color: "bg-river",
  },
  {
    icon: Ticket,
    step: "04",
    title: "Book & Go",
    description: "Book trains, buses, flights, and hotels through our integrated partners. Download offline maps.",
    color: "bg-forest",
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

const HowItWorks = () => {
  return (
    <section className="py-20 bg-muted/20 relative">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, hsl(var(--foreground)) 1px, transparent 0)`,
          backgroundSize: '40px 40px'
        }}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
            Simple Process
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Plan Your Trip in <span className="text-primary">4 Easy Steps</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            From inspiration to exploration — our AI-powered platform handles the complexity so you can focus on the adventure.
          </p>
        </motion.div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8"
        >
          {steps.map((step, index) => (
            <motion.div key={step.step} variants={itemVariants} className="relative group">
              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-12 left-[60%] w-full h-0.5 bg-gradient-to-r from-border to-transparent z-0" />
              )}

              <div className="relative z-10 text-center">
                {/* Icon container */}
                <motion.div
                  whileHover={{ scale: 1.1 }}
                  transition={{ type: "spring", stiffness: 300 }}
                  className={`inline-flex items-center justify-center w-24 h-24 rounded-2xl ${step.color} text-white mb-6 shadow-lg`}
                >
                  <step.icon className="h-10 w-10" />
                </motion.div>

                {/* Step number */}
                <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-background border-2 border-primary flex items-center justify-center text-xs font-bold text-primary">
                  {step.step}
                </div>

                <h3 className="text-xl font-bold mb-3">{step.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {step.description}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="text-center mt-14"
        >
          <a
            href="/ai-planner"
            className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-3.5 rounded-lg font-semibold transition-colors shadow-lg shadow-primary/20"
            href="/plan"
          >
            <CheckCircle2 className="h-5 w-5" />
            Start Planning Now — It's Free
          </a>
        </motion.div>
      </div>
    </section>
  );
};

export default HowItWorks;
