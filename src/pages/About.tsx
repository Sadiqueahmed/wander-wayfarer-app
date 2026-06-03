import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { motion, type Variants } from "framer-motion";
import { Mountain, Shield, Users, MapPin, Heart, Compass, Globe, Zap, Award, Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: [0.25, 0.1, 0.25, 1] as const },
  }),
};

const team = [
  {
    name: "Arjun Borah",
    role: "Founder & CEO",
    bio: "Born in Assam, Arjun spent 8 years mapping remote Northeast trails before founding TripWeave.",
    avatar: "AB",
  },
  {
    name: "Meghna Devi",
    role: "Head of Product",
    bio: "Ex-Google Maps engineer passionate about making unexplored regions accessible through technology.",
    avatar: "MD",
  },
  {
    name: "Kiran Thapa",
    role: "Lead Guide Curator",
    bio: "A veteran biker with 200+ NE routes under his belt, Kiran ensures every guide is road-tested.",
    avatar: "KT",
  },
  {
    name: "Liankhumi Ralte",
    role: "Community Lead",
    bio: "From Mizoram, she connects local pilots and travellers to build authentic Northeast experiences.",
    avatar: "LR",
  },
];

const values = [
  { icon: Shield, title: "Safety First", desc: "Real-time road status, ILP permit detection, and 24/7 SOS — because mountain roads demand respect." },
  { icon: Heart, title: "Rooted Locally", desc: "Every feature is built with inputs from Northeast locals — pilots, homestay owners, and community elders." },
  { icon: Compass, title: "Explore Responsibly", desc: "We promote eco-conscious travel and hidden gems over mass-tourism hotspots." },
  { icon: Zap, title: "AI-Powered Intelligence", desc: "Terrain-aware ETAs, budget breakdowns, and smart itineraries — not generic travel advice." },
];

const milestones = [
  { year: "2022", title: "The Idea", desc: "A broken-down bike on NH-15 in Arunachal sparked the idea for smarter NE travel tools." },
  { year: "2023", title: "Beta Launch", desc: "First 500 bikers tested our route planner across the Seven Sisters." },
  { year: "2024", title: "Community Boom", desc: "10,000+ travellers, 60+ destinations, and a thriving Bikerhood community." },
  { year: "2025", title: "AI & Permits", desc: "Launched AI itineraries, ILP detection, and real-time road intelligence." },
  { year: "2026", title: "50K+ Travellers", desc: "Now the leading travel intelligence platform for Northeast India." },
];

const stats = [
  { value: "50K+", label: "Happy Travellers", icon: Users },
  { value: "8", label: "NE States Covered", icon: MapPin },
  { value: "60+", label: "Curated Destinations", icon: Globe },
  { value: "4.9★", label: "Average Rating", icon: Award },
];

const About = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="About TripWeave — Built by Northeast India Locals"
        description="TripWeave is built by riders and locals to make Northeast India travel safer, smarter, and more soulful — from permits to offline survival maps."
      />
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden py-24 md:py-32">
        <div className="absolute inset-0 gradient-ne opacity-90" />
        <div className="absolute inset-0 bg-black/35" />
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
            TripWeave was born from a simple frustration — Northeast India has the most breathtaking
            landscapes in the world, yet no travel platform truly understands its terrain, permits, and people.
          </motion.p>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <motion.div key={stat.label} initial="hidden" whileInView="visible" viewport={{ once: true }}
                variants={fadeUp} custom={i} className="text-center">
                <stat.icon className="h-6 w-6 mx-auto mb-2 text-primary" />
                <div className="text-3xl font-bold text-foreground">{stat.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
              </motion.div>
            ))}
          </div>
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
                We combine AI intelligence with deep local knowledge to give every traveller — from solo bikers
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

      {/* Timeline */}
      <section className="py-20 md:py-28 bg-muted/50">
        <div className="container mx-auto px-4">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}
            className="text-center mb-16">
            <span className="text-primary font-semibold text-sm uppercase tracking-wider">Our Journey</span>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mt-3">From a broken bike to 50K+ travellers</h2>
          </motion.div>

          <div className="max-w-3xl mx-auto relative">
            {/* Vertical line */}
            <div className="absolute left-6 md:left-1/2 top-0 bottom-0 w-px bg-border md:-translate-x-px" />

            {milestones.map((m, i) => (
              <motion.div key={m.year} initial="hidden" whileInView="visible" viewport={{ once: true }}
                variants={fadeUp} custom={i}
                className={`relative flex items-start gap-6 mb-12 ${i % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'} md:gap-12`}>
                {/* Dot */}
                <div className="absolute left-6 md:left-1/2 w-3 h-3 rounded-full bg-primary border-2 border-background -translate-x-1.5 mt-2 z-10" />

                {/* Content */}
                <div className={`ml-14 md:ml-0 md:w-1/2 ${i % 2 === 0 ? 'md:text-right md:pr-12' : 'md:text-left md:pl-12'}`}>
                  <span className="text-primary font-bold text-lg">{m.year}</span>
                  <h3 className="text-foreground font-semibold text-xl mt-1">{m.title}</h3>
                  <p className="text-muted-foreground text-sm mt-2 leading-relaxed">{m.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}
            className="text-center mb-16">
            <span className="text-primary font-semibold text-sm uppercase tracking-wider">The Team</span>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mt-3">People who live and breathe the Northeast</h2>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
            {team.map((member, i) => (
              <motion.div key={member.name} initial="hidden" whileInView="visible" viewport={{ once: true }}
                variants={fadeUp} custom={i}>
                <Card className="p-6 text-center group hover:shadow-lg transition-shadow border-border">
                  <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 text-2xl font-bold text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    {member.avatar}
                  </div>
                  <h3 className="font-semibold text-foreground text-lg">{member.name}</h3>
                  <p className="text-primary text-sm font-medium mb-3">{member.role}</p>
                  <p className="text-muted-foreground text-sm leading-relaxed">{member.bio}</p>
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
                Join 50,000+ travellers who trust TripWeave for smarter, safer Northeast India journeys.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="bg-white text-foreground hover:bg-white/90 font-semibold" asChild>
                  <a href="/plan">Plan Your Trip</a>
                </Button>
                <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 font-semibold" asChild>
                  <a href="/community">Join the Community</a>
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
