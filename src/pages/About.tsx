import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { motion, type Variants } from "framer-motion";
import { Link } from "react-router-dom";
import { Mountain, Shield, Heart, Compass, Zap, Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: [0.25, 0.1, 0.25, 1] as const },
  }),
};

const values = [
  { icon: Shield, title: "Safety First", desc: "Rider road reports, ILP permit checks along your route, and one-tap SOS to nearby riders — because mountain roads demand respect." },
  { icon: Heart, title: "Built by the Community", desc: "Places, pit stops, and road reports added by the people who actually ride these roads." },
  { icon: Compass, title: "Explore Responsibly", desc: "We promote eco-conscious travel and hidden gems over mass-tourism hotspots." },
  { icon: Zap, title: "AI-Powered Intelligence", desc: "Terrain-aware ETAs, budget estimates, and AI-drafted itineraries you can edit — not generic travel advice." },
];

const About = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="About TripWeave"
        description="TripWeave helps you plan safer Northeast India road trips — routes, permits, stays, and offline trip packs in one place."
      />
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden py-24 md:py-32">
        <div className="absolute inset-0 gradient-ne opacity-90" />
        <div className="absolute inset-0 bg-espresso/35" />
        <div className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: `repeating-linear-gradient(60deg, hsl(var(--forest-foreground)) 0px, hsl(var(--forest-foreground)) 1px, transparent 1px, transparent 30px),
                              repeating-linear-gradient(-60deg, hsl(var(--forest-foreground)) 0px, hsl(var(--forest-foreground)) 1px, transparent 1px, transparent 30px)`
          }} />
        <div className="absolute top-16 right-20 w-64 h-64 border border-white/10 rounded-full" />
        <div className="absolute bottom-16 left-16 w-48 h-48 border border-white/10 rounded-full" />

        <div className="relative z-10 container mx-auto px-4 text-center">
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 text-white/90 text-sm font-medium mb-6 backdrop-blur-sm px-4 py-1.5">
            <Mountain className="h-4 w-4" /> Our Story
          </motion.div>
          <motion.h1 initial="hidden" animate="visible" variants={fadeUp} custom={1}
            className="text-4xl md:text-6xl font-bold text-white leading-tight mb-6">
            Built for the Roads
            <span className="block text-3xl md:text-5xl mt-2 text-white/80 font-light tracking-wide">
              Less Travelled
            </span>
          </motion.h1>
          <motion.p initial="hidden" animate="visible" variants={fadeUp} custom={2}
            className="text-lg md:text-xl text-white/85 max-w-2xl mx-auto leading-relaxed font-light">
            Northeast India has some of the most beautiful roads in the country, but planning a trip there means
            juggling permits, patchy signal, and routes that most map apps barely know.
          </motion.p>
        </div>
      </section>

      {/* Mission */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
              <span className="text-primary font-semibold text-sm uppercase tracking-wider">Our Mission</span>
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mt-3 mb-5">
                Making Northeast India's wilderness <span className="text-primary">accessible, safe, and unforgettable</span>
              </h2>
              <p className="text-muted-foreground text-lg leading-relaxed">
                We combine route intelligence with what riders report from the road to give every traveller — from solo bikers
                to family road-trippers — the confidence to explore roads that Google Maps barely knows exist.
              </p>
            </motion.div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => (
              <motion.div key={v.title} initial="hidden" whileInView="visible" viewport={{ once: true }}
                variants={fadeUp} custom={i}>
                <Card className="p-6 h-full border-border hover:border-primary/30 transition-colors group">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                    <v.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">{v.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{v.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
            <Card className="max-w-4xl mx-auto p-10 md:p-16 text-center gradient-ne border-0">
              <Target className="h-10 w-10 text-white/80 mx-auto mb-4" />
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                Ready to explore the unexplored?
              </h2>
              <p className="text-white/80 text-lg mb-8 max-w-xl mx-auto">
                Plan a safer Northeast India trip — routes, permits, and stays in one place.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-card text-foreground hover:bg-card/90 font-semibold" asChild>
                  <Link to="/plan">Plan Your Trip</Link>
                </Button>
                <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 font-semibold" asChild>
                  <Link to="/community">Join the Community</Link>
                </Button>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default About;
