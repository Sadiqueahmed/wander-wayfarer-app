import { useState } from "react";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NortheastCulturalMap from "@/components/northeast/NortheastCulturalMap";
import LanguageEtiquetteHelper from "@/components/northeast/LanguageEtiquetteHelper";
import RegionalSoundscapes from "@/components/northeast/RegionalSoundscapes";
import PitStopLayer from "@/components/northeast/PitStopLayer";
import CheckpointTracker from "@/components/northeast/CheckpointTracker";
import IlpCheckGateMap from "@/components/northeast/IlpCheckGateMap";
import ImageLightbox, { useLightbox } from "@/components/ui/image-lightbox";
import SEO from "@/components/SEO";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, MapPin, Calendar, Users, Camera, Mountain, TreePine, ZoomIn, Music, Coffee, FileCheck, Gem, ShieldCheck, Compass } from "lucide-react";
import { useNavigate } from "react-router-dom";

/* ─── Stagger animation presets ─── */
const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } },
};

const Northeast = () => {
  const navigate = useNavigate();
  const { lightboxOpen, setLightboxOpen, lightboxIndex, openLightbox } = useLightbox();

  const destinations = [
    { id: 1, name: "Shillong", state: "Meghalaya", image: "https://images.unsplash.com/photo-1598091383021-15ddea10925d?q=80&w=2070", rating: 4.8, reviews: 1250, description: "Scotland of the East with rolling hills and cascading waterfalls", bestTime: "Oct-May", duration: "3-4 days", highlights: ["Living Root Bridges", "Elephant Falls", "Umiam Lake"], coordinates: [91.8933, 25.5788] },
    { id: 2, name: "Kaziranga National Park", state: "Assam", image: "https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?q=80&w=2070", rating: 4.9, reviews: 856, description: "Home to the one-horned rhinoceros and rich biodiversity", bestTime: "Nov-Apr", duration: "2-3 days", highlights: ["One-horned Rhino", "Tiger Safari", "Elephant Safari"], coordinates: [93.3712, 26.5775] },
    { id: 3, name: "Tawang", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=2070", rating: 4.7, reviews: 634, description: "Mystical monastery town with breathtaking mountain views", bestTime: "Mar-Oct", duration: "4-5 days", highlights: ["Tawang Monastery", "Sela Pass", "Jaswant Garh"], coordinates: [91.8622, 27.5856] },
    { id: 4, name: "Majuli Island", state: "Assam", image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=2070", rating: 4.6, reviews: 423, description: "World's largest river island with unique Vaishnavite culture", bestTime: "Oct-Mar", duration: "2-3 days", highlights: ["Satras", "River Life", "Cultural Heritage"], coordinates: [94.2037, 27.0530] },
    { id: 5, name: "Ziro Valley", state: "Arunachal Pradesh", image: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=2070", rating: 4.8, reviews: 567, description: "UNESCO World Heritage Site with Apatani tribal culture", bestTime: "Mar-May, Sep-Nov", duration: "3-4 days", highlights: ["Music Festival", "Pine Groves", "Tribal Culture"], coordinates: [93.8548, 27.5883] },
    { id: 6, name: "Kohima", state: "Nagaland", image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?q=80&w=2070", rating: 4.5, reviews: 389, description: "Historical town with rich Naga heritage and war memorials", bestTime: "Oct-May", duration: "2-3 days", highlights: ["War Cemetery", "Hornbill Festival", "Naga Heritage"], coordinates: [94.1086, 25.6747] },
  ];

  const experiences = [
    { title: "Wildlife Safaris", description: "Spot one-horned rhinos, tigers, and elephants", icon: TreePine, locations: ["Kaziranga", "Manas", "Nameri"], accent: "from-emerald-500/15 to-green-500/15" },
    { title: "Cultural Immersion", description: "Experience unique tribal cultures and traditions", icon: Users, locations: ["Ziro Valley", "Majuli", "Kohima"], accent: "from-amber-500/15 to-orange-500/15" },
    { title: "Adventure Trekking", description: "Trek through pristine mountains and valleys", icon: Mountain, locations: ["Tawang", "Dzukou Valley", "Mechuka"], accent: "from-sky-500/15 to-blue-500/15" },
    { title: "Photography Tours", description: "Capture stunning landscapes and wildlife", icon: Camera, locations: ["Shillong", "Tawang", "Kaziranga"], accent: "from-violet-500/15 to-purple-500/15" },
  ];

  // Quick jump nav items
  const sections = [
    { id: "soundscapes", label: "Soundscapes", icon: Music },
    { id: "cultural-map", label: "Cultural Map", icon: MapPin },
    { id: "pit-stops", label: "Pit Stops", icon: Coffee },
    { id: "checkpoints", label: "Checkpoints", icon: FileCheck },
    { id: "ilp-gates", label: "ILP Check Gates", icon: ShieldCheck },
    { id: "destinations", label: "Destinations", icon: Star },
    { id: "hidden-gems", label: "Hidden Gems", icon: Gem },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <SEO
        title="Northeast India — Cultures, Pit Stops & Hidden Gems"
        description="Discover the Seven Sisters: cultural maps, regional soundscapes, biker pit stops, checkpoints, and hidden gems across Northeast India."
      />
      <Header />

      {/* ═══ Hero — Deep forest-jade ═══ */}
      <section className="relative py-24 sm:py-28 lg:py-32 px-4 bg-gradient-to-br from-[#0a1f15] via-[#0f2a1c] to-[#142018] overflow-hidden">
        {/* Decorative grain overlay */}
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\' opacity=\'1\'/%3E%3C/svg%3E")' }} />
        {/* Subtle radial glow */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_40%,rgba(52,211,153,0.08),transparent)]" />

        <motion.div
          className="max-w-4xl mx-auto text-center relative z-10"
          initial="hidden"
          animate="visible"
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
        >
          <motion.div variants={fadeUp}>
            <Badge className="mb-4 gap-1.5 bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 backdrop-blur-sm text-[10px] tracking-[0.2em] uppercase font-semibold px-3 py-1">
              <Compass className="h-3 w-3" /> Eight States · India's Last Frontier
            </Badge>
          </motion.div>

          <motion.h1 variants={fadeUp} className="font-display text-4xl sm:text-5xl lg:text-6xl text-white mb-4 leading-[1.1]">
            Discover <span className="italic text-emerald-300/90">Northeast India</span>
          </motion.h1>

          <motion.p variants={fadeUp} className="text-stone-400 text-base sm:text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
            Beyond tourist trails — experience the sounds, flavors, and secret paths of India's most extraordinary region
          </motion.p>

          <motion.div variants={fadeUp} className="flex gap-3 sm:gap-4 justify-center flex-wrap">
            <Button
              size="lg"
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-8 shadow-lg shadow-emerald-900/30"
              onClick={() => navigate("/ai-planner")}
            >
              Plan Your Journey
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 text-stone-300 hover:bg-white/5 hover:text-white rounded-full px-8"
              onClick={() => navigate("/guides")}
            >
              Read Guides
            </Button>
          </motion.div>

          {/* Quick stats */}
          <motion.div variants={fadeUp} className="flex justify-center gap-8 sm:gap-12 mt-12 flex-wrap">
            {[
              { n: "8", l: "States" },
              { n: "200+", l: "Tribes" },
              { n: "60+", l: "Destinations" },
              { n: "4", l: "UNESCO Sites" },
            ].map((s) => (
              <div key={s.l} className="text-center">
                <div className="text-2xl sm:text-3xl font-display text-white">{s.n}</div>
                <div className="text-[10px] tracking-[0.2em] uppercase text-stone-500 mt-0.5">{s.l}</div>
              </div>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ═══ Quick Jump Nav — Frosted sticky pill bar ═══ */}
      <nav className="sticky top-0 z-30 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 py-2.5 overflow-x-auto">
          <div className="flex gap-1.5 min-w-max justify-start sm:justify-center">
            {sections.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-stone-500 hover:text-[#0a1f15] hover:bg-emerald-50 transition-all duration-200 whitespace-nowrap shrink-0"
                  onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" })}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* ═══ 1. Regional Soundscapes ═══ */}
      <div id="soundscapes">
        <RegionalSoundscapes />
      </div>

      {/* ═══ 2. Cultural Map ═══ */}
      <section id="cultural-map" className="py-20 bg-[#F5F0EA]">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            className="text-center mb-12"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={fadeUp}
          >
            <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-stone-400 mb-2">Interactive Explorer</p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14120F] mb-3">Cultural & Tribal Map</h2>
            <p className="text-stone-500 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              Toggle tribal boundaries and discover live & upcoming festivals across the Seven Sisters and Sikkim
            </p>
          </motion.div>
          <motion.div
            className="bg-white rounded-2xl shadow-sm border border-stone-200/60 overflow-hidden"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <NortheastCulturalMap className="h-[500px]" />
          </motion.div>
        </div>
      </section>

      {/* ═══ Language Helper — Collapsible ═══ */}
      <section className="py-14 bg-[#FAF7F2]">
        <div className="max-w-6xl mx-auto px-4">
          <details className="group">
            <summary className="flex items-center justify-between cursor-pointer list-none rounded-2xl border border-stone-200/80 bg-white p-5 hover:shadow-sm transition-all duration-200">
              <div>
                <h2 className="font-display text-xl text-[#14120F]">Language & Etiquette Helper</h2>
                <p className="text-sm text-stone-400 mt-0.5">Essential phrases with audio pronunciation and cultural etiquette</p>
              </div>
              <span className="text-stone-400 text-sm group-open:rotate-180 transition-transform duration-300">▼</span>
            </summary>
            <div className="mt-4">
              <LanguageEtiquetteHelper />
            </div>
          </details>
        </div>
      </section>

      {/* ═══ 3. Pit-Stop Map ═══ */}
      <div id="pit-stops">
        <PitStopLayer />
      </div>

      {/* ═══ 4. Checkpoint Tracker ═══ */}
      <div id="checkpoints">
        <CheckpointTracker />
      </div>

      {/* ═══ 4b. ILP Check Gates Map ═══ */}
      <section id="ilp-gates" className="py-20 bg-[#F5F0EA]">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            className="text-center mb-10"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={fadeUp}
          >
            <Badge className="mb-3 gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-[10px] tracking-[0.15em] uppercase font-semibold">
              <ShieldCheck className="h-3 w-3" /> Official ILP Data
            </Badge>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14120F] mb-3">Map of ILP Check Gates</h2>
            <p className="text-stone-500 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              Switch between Arunachal Pradesh and Nagaland to see every Inner Line Permit check gate, the tourist towns
              each gate opens up and the offices authorised to issue permits. Search, filter by district and get
              turn-by-turn directions to the gate on your route.
            </p>
          </motion.div>

          <IlpCheckGateMap />
        </div>
      </section>


      {/* ═══ 5. Destinations Grid ═══ */}
      <section id="destinations" className="py-20 bg-[#FAF7F2]">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            className="text-center mb-14"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={fadeUp}
          >
            <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-stone-400 mb-2">Curated Collection</p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14120F] mb-3">Top Destinations</h2>
            <p className="text-stone-500 text-base sm:text-lg">Must-visit places in Northeast India</p>
          </motion.div>

          <motion.div
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={containerVariants}
          >
            {destinations.map((destination, idx) => (
              <motion.div key={destination.id} variants={cardVariants}>
                <Card className="overflow-hidden group bg-white border border-stone-200/60 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl">
                  <div className="relative cursor-pointer overflow-hidden" onClick={() => openLightbox(idx)}>
                    <img
                      src={destination.image}
                      alt={destination.name}
                      className="w-full h-52 object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                      <ZoomIn className="h-8 w-8 text-white drop-shadow-lg" />
                    </div>
                    <Badge className="absolute top-3 right-3 bg-white/90 text-[#14120F] backdrop-blur-md border border-white/40 text-[10px] tracking-wide uppercase font-semibold shadow-sm">
                      {destination.state}
                    </Badge>
                  </div>

                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-1.5">
                      <h3 className="font-display text-lg text-[#14120F] group-hover:text-emerald-800 transition-colors line-clamp-1 leading-tight">
                        {destination.name}
                      </h3>
                      <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                        <span className="text-sm font-semibold text-[#14120F]">{destination.rating}</span>
                      </div>
                    </div>

                    <p className="text-sm text-stone-500 mb-3 line-clamp-2 leading-relaxed">{destination.description}</p>

                    <div className="flex justify-between text-[11px] text-stone-400 mb-3 border-t border-stone-100 pt-3">
                      <div className="flex items-center gap-1"><Calendar className="h-3 w-3" /><span>Best: {destination.bestTime}</span></div>
                      <div className="flex items-center gap-1"><MapPin className="h-3 w-3" /><span>{destination.duration}</span></div>
                    </div>

                    <div className="mb-4">
                      <div className="flex flex-wrap gap-1">
                        {destination.highlights.map((h, i) => (
                          <Badge key={i} variant="outline" className="text-[10px] border-stone-200 text-stone-500 rounded-full">{h}</Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        className="flex-1 bg-[#14120F] hover:bg-[#2a2520] text-white rounded-full text-xs shadow-sm"
                        size="sm"
                        onClick={() => navigate(`/ai-planner?destination=${encodeURIComponent(destination.name)}`)}
                      >
                        Plan Visit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 border-stone-300 text-stone-600 hover:bg-stone-50 rounded-full text-xs"
                      >
                        Learn More
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ═══ 6. Hidden Gems Teaser ═══ */}
      <section id="hidden-gems" className="py-20 bg-gradient-to-b from-[#F5F0EA] to-[#FAF7F2]">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.div variants={fadeUp} className="inline-flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500/15 to-purple-500/15 flex items-center justify-center border border-violet-200/40">
                <Gem className="h-5 w-5 text-violet-600" />
              </div>
              <h2 className="font-display text-3xl sm:text-4xl text-[#14120F]">Hidden Gem Unlock System</h2>
            </motion.div>

            <motion.p variants={fadeUp} className="text-stone-500 text-base sm:text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
              Explore responsibly and earn badges for visiting off-the-beaten-path locations. Use Local Pilots and village homestays to earn Eco-Points.
            </motion.p>

            <motion.div
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4 max-w-3xl mx-auto mb-10"
              variants={containerVariants}
            >
              {[
                { emoji: "💎", name: "Hidden Gem Hunter", desc: "Visit 5+ secret spots", bg: "from-sky-50 to-cyan-50" },
                { emoji: "🌿", name: "Eco Warrior", desc: "100+ eco-points", bg: "from-emerald-50 to-green-50" },
                { emoji: "💗", name: "Local Champion", desc: "3+ Local Pilot trips", bg: "from-rose-50 to-pink-50" },
                { emoji: "🏕️", name: "Digital Nomad", desc: "5+ village homestays", bg: "from-amber-50 to-orange-50" },
                { emoji: "⭐", name: "Seven Sisters", desc: "Visit all 7 states", bg: "from-violet-50 to-purple-50" },
              ].map((b) => (
                <motion.div key={b.name} variants={cardVariants}>
                  <Card className={`p-4 text-center bg-gradient-to-br ${b.bg} border border-stone-200/50 rounded-2xl hover:shadow-md hover:-translate-y-0.5 transition-all duration-300`}>
                    <p className="text-3xl mb-2">{b.emoji}</p>
                    <p className="text-xs font-semibold text-[#14120F]">{b.name}</p>
                    <p className="text-[10px] text-stone-400 mt-0.5">{b.desc}</p>
                  </Card>
                </motion.div>
              ))}
            </motion.div>

            <motion.div variants={fadeUp}>
              <Button
                size="lg"
                className="bg-[#14120F] hover:bg-[#2a2520] text-white rounded-full px-10 shadow-sm"
                onClick={() => navigate("/community")}
              >
                Start Earning Badges
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ═══ Experiences ═══ */}
      <section className="py-20 bg-[#F5F0EA]">
        <div className="max-w-6xl mx-auto px-4">
          <motion.div
            className="text-center mb-14"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={fadeUp}
          >
            <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-stone-400 mb-2">What Makes It Special</p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14120F] mb-3">Unique Experiences</h2>
            <p className="text-stone-500 text-base sm:text-lg">What makes Northeast India special</p>
          </motion.div>

          <motion.div
            className="grid md:grid-cols-2 lg:grid-cols-4 gap-5"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={containerVariants}
          >
            {experiences.map((exp, i) => {
              const Icon = exp.icon;
              return (
                <motion.div key={i} variants={cardVariants}>
                  <Card className="text-center bg-white border border-stone-200/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 rounded-2xl overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className={`w-16 h-16 bg-gradient-to-br ${exp.accent} rounded-2xl flex items-center justify-center mx-auto mb-4 border border-stone-200/30`}>
                        <Icon className="h-7 w-7 text-[#14120F]" />
                      </div>
                      <CardTitle className="font-display text-lg text-[#14120F]">{exp.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-stone-500 mb-4 leading-relaxed">{exp.description}</p>
                      <div className="flex flex-wrap gap-1 justify-center">
                        {exp.locations.map((loc, idx) => (
                          <Badge key={idx} variant="outline" className="text-[10px] border-stone-200 text-stone-400 rounded-full">{loc}</Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* ═══ CTA — Deep forest ═══ */}
      <section className="relative py-20 bg-gradient-to-br from-[#0a1f15] via-[#0f2a1c] to-[#142018] overflow-hidden">
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\' opacity=\'1\'/%3E%3C/svg%3E")' }} />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_50%_50%,rgba(52,211,153,0.06),transparent)]" />

        <motion.div
          className="max-w-3xl mx-auto px-4 text-center relative z-10"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
        >
          <motion.h2 variants={fadeUp} className="font-display text-3xl sm:text-4xl text-white mb-4">
            Ready to Explore <span className="italic text-emerald-300/90">Northeast India</span>?
          </motion.h2>
          <motion.p variants={fadeUp} className="text-stone-400 text-lg mb-10 leading-relaxed">
            Let us help you plan the perfect Northeast India adventure
          </motion.p>
          <motion.div variants={fadeUp} className="flex gap-4 justify-center flex-wrap">
            <Button
              size="lg"
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full px-10 shadow-lg shadow-emerald-900/30"
              onClick={() => navigate("/ai-planner")}
            >
              Start Planning
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 text-stone-300 hover:bg-white/5 hover:text-white rounded-full px-10"
              onClick={() => navigate("/guides")}
            >
              Get Travel Guide
            </Button>
          </motion.div>
        </motion.div>
      </section>

      <Footer />

      <ImageLightbox
        images={destinations.map((d) => ({ src: d.image, alt: d.name, caption: `${d.name}, ${d.state} — ${d.description}` }))}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
      />
    </div>
  );
};

export default Northeast;
