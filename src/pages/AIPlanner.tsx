import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Sparkles,
  MapPin,
  Calendar,
  DollarSign,
  Users,
  Wand2,
  Clock,
  Camera,
  Mountain,
  Utensils,
  Building,
  TreePine,
  Compass,
  ArrowRight,
  ArrowLeft,
  Zap,
  Route,
  CheckCircle2,
} from "lucide-react";
import PermitGate, { detectPermitStates } from "@/components/northeast/PermitGate";
import SEO from "@/components/SEO";

/* ─── Animation presets ─── */
const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] as const },
  }),
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

const stepTransition = {
  initial: { opacity: 0, x: 40 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] as const } },
  exit: { opacity: 0, x: -40, transition: { duration: 0.3 } },
};

/* ─── Step labels ─── */
const STEP_META = [
  { num: 1, label: "Basics", icon: MapPin },
  { num: 2, label: "Preferences", icon: Compass },
  { num: 3, label: "Generate", icon: Sparkles },
  { num: 4, label: "Itinerary", icon: Route },
];

const AIPlanner = () => {
  const [searchParams] = useSearchParams();
  const prefilledDestination = searchParams.get("destination") || "";
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    destination: prefilledDestination,
    duration: "",
    budget: "",
    travelers: "",
    interests: [] as string[],
    travelStyle: "",
    preferences: ""
  });

  const travelStyles = [
    { id: "luxury", name: "Luxury", icon: Building, desc: "5-star hotels, fine dining, premium experiences" },
    { id: "adventure", name: "Adventure", icon: Mountain, desc: "Trekking, camping, outdoor activities" },
    { id: "cultural", name: "Cultural", icon: Camera, desc: "Heritage sites, local experiences, museums" },
    { id: "nature", name: "Nature", icon: TreePine, desc: "National parks, wildlife, scenic landscapes" },
    { id: "budget", name: "Budget", icon: DollarSign, desc: "Hostels, local transport, street food" },
    { id: "family", name: "Family", icon: Users, desc: "Kid-friendly activities, comfortable stays" }
  ];

  const interests = [
    "Wildlife & Nature",
    "Adventure Sports",
    "Cultural Heritage",
    "Food & Cuisine",
    "Photography",
    "Spiritual Tourism",
    "Festivals & Events",
    "Shopping",
    "Nightlife",
    "Wellness & Spa"
  ];

  const handleGenerateItinerary = async () => {
    setLoading(true);
    // Simulate AI processing
    setTimeout(() => {
      setLoading(false);
      setStep(4);
    }, 3000);
  };

  const toggleInterest = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  return (
    <div className="min-h-screen" style={{ background: "#FAF7F2" }}>
      <SEO
        title="AI Trip Planner — Northeast India Itineraries in Seconds"
        description="Get a personalized Northeast India itinerary in seconds. Streaming AI plans matched to your budget, vibe, and biker mode."
      />
      <Header />

      {/* ═══ AMBER-GOLD HERO ═══ */}
      <section
        className="relative overflow-hidden grain"
        style={{
          background: "linear-gradient(160deg, hsl(35, 50%, 14%) 0%, hsl(28, 55%, 10%) 60%, hsl(20, 45%, 8%) 100%)",
          paddingTop: "5rem",
          paddingBottom: "4rem",
        }}
      >
        {/* Warm glow orb */}
        <div
          className="absolute pointer-events-none"
          style={{
            top: "-30%",
            right: "-10%",
            width: "600px",
            height: "600px",
            borderRadius: "50%",
            background: "radial-gradient(circle, hsla(38, 90%, 55%, 0.12) 0%, transparent 70%)",
            filter: "blur(60px)",
          }}
        />

        <div className="container mx-auto px-4 relative z-10">
          <motion.div
            className="max-w-3xl mx-auto text-center"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
          >
            <motion.div variants={fadeUp} custom={0}>
              <Badge
                className="mb-4 px-4 py-1.5 text-xs font-medium tracking-wider uppercase border-0"
                style={{
                  background: "hsla(38, 80%, 55%, 0.15)",
                  color: "hsl(38, 70%, 70%)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Sparkles className="h-3 w-3 mr-1.5" />
                AI-Powered Planning
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              custom={1}
              className="font-display text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-4"
              style={{
                fontFamily: "'DM Serif Display', serif",
                color: "#FAF7F2",
                lineHeight: 1.1,
              }}
            >
              Your Perfect Trip,{" "}
              <span
                style={{
                  background: "linear-gradient(135deg, hsl(38, 90%, 65%), hsl(25, 85%, 55%))",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Crafted by AI
              </span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              custom={2}
              className="text-lg md:text-xl max-w-xl mx-auto"
              style={{ color: "hsla(35, 20%, 80%, 0.8)" }}
            >
              Tell us your dream destination, and our AI creates a personalized itinerary in minutes
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* ═══ PROGRESS STEPPER ═══ */}
      <div
        className="sticky top-0 z-30 border-b"
        style={{
          background: "rgba(250, 247, 242, 0.85)",
          backdropFilter: "blur(16px) saturate(1.6)",
          WebkitBackdropFilter: "blur(16px) saturate(1.6)",
          borderColor: "hsl(35, 25%, 88%)",
        }}
      >
        <div className="container mx-auto px-4 py-3">
          <div className="max-w-2xl mx-auto flex items-center">
            {STEP_META.map((s, idx) => {
              const StepIcon = s.icon;
              const isActive = step === s.num;
              const isCompleted = step > s.num;
              return (
                <div key={s.num} className={`flex items-center ${idx < 3 ? "flex-1" : ""}`}>
                  <div className="flex items-center gap-2">
                    <motion.div
                      animate={{
                        background: isActive
                          ? "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))"
                          : isCompleted
                          ? "hsl(145, 55%, 42%)"
                          : "hsl(35, 15%, 90%)",
                        color: isActive || isCompleted ? "#fff" : "hsl(35, 10%, 55%)",
                        scale: isActive ? 1.1 : 1,
                      }}
                      transition={{ duration: 0.3 }}
                      className="h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ boxShadow: isActive ? "0 4px 14px hsla(38, 80%, 50%, 0.35)" : "none" }}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <StepIcon className="h-4 w-4" />
                      )}
                    </motion.div>
                    <span
                      className="text-xs font-medium hidden sm:block"
                      style={{
                        color: isActive ? "hsl(35, 45%, 30%)" : "hsl(35, 10%, 55%)",
                      }}
                    >
                      {s.label}
                    </span>
                  </div>
                  {idx < 3 && (
                    <div
                      className="h-0.5 flex-1 mx-3 rounded-full"
                      style={{
                        background: isCompleted
                          ? "hsl(145, 55%, 42%)"
                          : "hsl(35, 15%, 88%)",
                        transition: "background 0.3s ease",
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ═══ MAIN CONTENT ═══ */}
      <main className="container mx-auto px-4 py-10">
        <div className="max-w-4xl mx-auto">
          <AnimatePresence mode="wait">
            {/* ──── STEP 1: Basic Information ──── */}
            {step === 1 && (
              <motion.div key="step1" {...stepTransition}>
                <Card
                  className="border-0 overflow-hidden"
                  style={{
                    background: "#fff",
                    boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 8px 32px hsla(35, 30%, 40%, 0.06)",
                    borderRadius: "1rem",
                  }}
                >
                  <CardHeader className="pb-2 pt-8 px-8">
                    <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={0}>
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center"
                          style={{
                            background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                            boxShadow: "0 4px 12px hsla(38, 80%, 50%, 0.3)",
                          }}
                        >
                          <MapPin className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="text-xl" style={{ color: "hsl(35, 25%, 18%)" }}>
                            Where would you like to go?
                          </CardTitle>
                          <p className="text-sm" style={{ color: "hsl(35, 15%, 50%)" }}>
                            Start with the basics of your dream trip
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  </CardHeader>
                  <CardContent className="px-8 pb-8 space-y-6">
                    <motion.div
                      className="grid grid-cols-1 md:grid-cols-2 gap-6"
                      initial="hidden"
                      animate="visible"
                      variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
                    >
                      {/* Destination */}
                      <motion.div variants={fadeUp}>
                        <label
                          className="text-sm font-semibold mb-2 block"
                          style={{ color: "hsl(35, 20%, 28%)" }}
                        >
                          Destination Region
                        </label>
                        {prefilledDestination && (
                          <div
                            className="mb-2 flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm"
                            style={{
                              background: "hsla(38, 80%, 55%, 0.1)",
                              border: "1px solid hsla(38, 80%, 55%, 0.2)",
                            }}
                          >
                            <MapPin className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(38, 75%, 45%)" }} />
                            <span className="font-medium truncate" style={{ color: "hsl(38, 60%, 35%)" }}>
                              {prefilledDestination}
                            </span>
                            <button
                              type="button"
                              className="ml-auto hover:opacity-70 transition-opacity"
                              style={{ color: "hsl(35, 15%, 50%)" }}
                              onClick={() => {
                                setFormData({ ...formData, destination: "" });
                                window.history.replaceState({}, "", "/ai-planner");
                              }}
                            >
                              ×
                            </button>
                          </div>
                        )}
                        <select
                          value={prefilledDestination ? "custom" : formData.destination}
                          onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                          className="w-full h-11 rounded-xl border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-offset-1 transition-shadow"
                          style={{
                            borderColor: "hsl(35, 20%, 85%)",
                            color: "hsl(35, 20%, 25%)",
                          }}
                          disabled={!!prefilledDestination}
                        >
                          <option value="">Select a region</option>
                          {prefilledDestination && (
                            <option value="custom">{prefilledDestination}</option>
                          )}
                          <option value="northeast">Northeast India</option>
                          <option value="himalayas">Himalayas</option>
                          <option value="rajasthan">Rajasthan</option>
                          <option value="kerala">Kerala</option>
                          <option value="goa">Goa</option>
                          <option value="kashmir">Kashmir</option>
                          <option value="uttarakhand">Uttarakhand</option>
                          <option value="himachal">Himachal Pradesh</option>
                        </select>
                      </motion.div>

                      {/* Duration */}
                      <motion.div variants={fadeUp}>
                        <label
                          className="text-sm font-semibold mb-2 block"
                          style={{ color: "hsl(35, 20%, 28%)" }}
                        >
                          Trip Duration
                        </label>
                        <select
                          value={formData.duration}
                          onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                          className="w-full h-11 rounded-xl border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-offset-1 transition-shadow"
                          style={{ borderColor: "hsl(35, 20%, 85%)", color: "hsl(35, 20%, 25%)" }}
                        >
                          <option value="">Select duration</option>
                          <option value="3-4">3-4 days</option>
                          <option value="5-7">5-7 days</option>
                          <option value="8-10">8-10 days</option>
                          <option value="11-14">11-14 days</option>
                          <option value="15+">15+ days</option>
                        </select>
                      </motion.div>

                      {/* Budget */}
                      <motion.div variants={fadeUp}>
                        <label
                          className="text-sm font-semibold mb-2 block"
                          style={{ color: "hsl(35, 20%, 28%)" }}
                        >
                          Budget (₹)
                        </label>
                        <select
                          value={formData.budget}
                          onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                          className="w-full h-11 rounded-xl border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-offset-1 transition-shadow"
                          style={{ borderColor: "hsl(35, 20%, 85%)", color: "hsl(35, 20%, 25%)" }}
                        >
                          <option value="">Select budget range</option>
                          <option value="budget">₹10,000 - ₹25,000</option>
                          <option value="mid">₹25,000 - ₹50,000</option>
                          <option value="premium">₹50,000 - ₹100,000</option>
                          <option value="luxury">₹100,000+</option>
                        </select>
                      </motion.div>

                      {/* Travelers */}
                      <motion.div variants={fadeUp}>
                        <label
                          className="text-sm font-semibold mb-2 block"
                          style={{ color: "hsl(35, 20%, 28%)" }}
                        >
                          Number of Travelers
                        </label>
                        <select
                          value={formData.travelers}
                          onChange={(e) => setFormData({ ...formData, travelers: e.target.value })}
                          className="w-full h-11 rounded-xl border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-offset-1 transition-shadow"
                          style={{ borderColor: "hsl(35, 20%, 85%)", color: "hsl(35, 20%, 25%)" }}
                        >
                          <option value="">Select travelers</option>
                          <option value="1">Solo (1 person)</option>
                          <option value="2">Couple (2 people)</option>
                          <option value="3-4">Small group (3-4 people)</option>
                          <option value="5+">Large group (5+ people)</option>
                        </select>
                      </motion.div>
                    </motion.div>

                    <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={4}>
                      <Button
                        onClick={() => setStep(2)}
                        className="w-full h-12 text-base font-semibold border-0 rounded-xl"
                        style={{
                          background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                          color: "#fff",
                          boxShadow: "0 4px 14px hsla(38, 80%, 50%, 0.3)",
                        }}
                        disabled={!formData.destination || !formData.duration || !formData.budget || !formData.travelers}
                      >
                        Continue <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* ──── STEP 2: Preferences ──── */}
            {step === 2 && (
              <motion.div key="step2" {...stepTransition} className="space-y-6">
                {/* Travel Style */}
                <Card
                  className="border-0 overflow-hidden"
                  style={{
                    background: "#fff",
                    boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 8px 32px hsla(35, 30%, 40%, 0.06)",
                    borderRadius: "1rem",
                  }}
                >
                  <CardHeader className="pt-8 px-8 pb-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-10 w-10 rounded-xl flex items-center justify-center"
                        style={{
                          background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                          boxShadow: "0 4px 12px hsla(38, 80%, 50%, 0.3)",
                        }}
                      >
                        <Compass className="h-5 w-5 text-white" />
                      </div>
                      <CardTitle style={{ color: "hsl(35, 25%, 18%)" }}>
                        What's your travel style?
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="px-8 pb-8">
                    <motion.div
                      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                      initial="hidden"
                      animate="visible"
                      variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
                    >
                      {travelStyles.map((style) => (
                        <motion.div
                          key={style.id}
                          variants={fadeUp}
                          onClick={() => setFormData({ ...formData, travelStyle: style.id })}
                          className="p-5 rounded-xl cursor-pointer transition-all duration-300"
                          style={{
                            border: `2px solid ${
                              formData.travelStyle === style.id
                                ? "hsl(38, 85%, 52%)"
                                : "hsl(35, 20%, 90%)"
                            }`,
                            background:
                              formData.travelStyle === style.id
                                ? "hsla(38, 80%, 55%, 0.06)"
                                : "#fff",
                            boxShadow:
                              formData.travelStyle === style.id
                                ? "0 4px 16px hsla(38, 80%, 50%, 0.15)"
                                : "none",
                          }}
                          whileHover={{ y: -2, boxShadow: "0 6px 20px hsla(35, 30%, 40%, 0.1)" }}
                        >
                          <div
                            className="h-10 w-10 rounded-lg flex items-center justify-center mb-3"
                            style={{
                              background:
                                formData.travelStyle === style.id
                                  ? "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))"
                                  : "hsl(35, 20%, 94%)",
                            }}
                          >
                            <style.icon
                              className="h-5 w-5"
                              style={{
                                color:
                                  formData.travelStyle === style.id ? "#fff" : "hsl(35, 20%, 45%)",
                              }}
                            />
                          </div>
                          <h3
                            className="font-semibold mb-1"
                            style={{ color: "hsl(35, 25%, 18%)" }}
                          >
                            {style.name}
                          </h3>
                          <p className="text-sm" style={{ color: "hsl(35, 15%, 50%)" }}>
                            {style.desc}
                          </p>
                        </motion.div>
                      ))}
                    </motion.div>
                  </CardContent>
                </Card>

                {/* Interests */}
                <Card
                  className="border-0 overflow-hidden"
                  style={{
                    background: "#fff",
                    boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 8px 32px hsla(35, 30%, 40%, 0.06)",
                    borderRadius: "1rem",
                  }}
                >
                  <CardHeader className="pt-8 px-8 pb-2">
                    <CardTitle style={{ color: "hsl(35, 25%, 18%)" }}>
                      What interests you most?
                    </CardTitle>
                    <p className="text-sm" style={{ color: "hsl(35, 15%, 50%)" }}>
                      Select all that apply
                    </p>
                  </CardHeader>
                  <CardContent className="px-8 pb-8">
                    <div className="flex flex-wrap gap-2">
                      {interests.map((interest) => {
                        const selected = formData.interests.includes(interest);
                        return (
                          <motion.button
                            key={interest}
                            type="button"
                            onClick={() => toggleInterest(interest)}
                            className="px-4 py-2 rounded-full text-sm font-medium cursor-pointer transition-all duration-200"
                            style={{
                              background: selected
                                ? "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))"
                                : "hsl(35, 20%, 95%)",
                              color: selected ? "#fff" : "hsl(35, 20%, 35%)",
                              border: "none",
                              boxShadow: selected
                                ? "0 3px 10px hsla(38, 80%, 50%, 0.3)"
                                : "none",
                            }}
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.97 }}
                          >
                            {interest}
                          </motion.button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                {/* Preferences */}
                <Card
                  className="border-0 overflow-hidden"
                  style={{
                    background: "#fff",
                    boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 8px 32px hsla(35, 30%, 40%, 0.06)",
                    borderRadius: "1rem",
                  }}
                >
                  <CardHeader className="pt-8 px-8 pb-2">
                    <CardTitle style={{ color: "hsl(35, 25%, 18%)" }}>
                      Any specific preferences?
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-8 pb-8">
                    <Textarea
                      value={formData.preferences}
                      onChange={(e) => setFormData({ ...formData, preferences: e.target.value })}
                      placeholder="Tell us about any specific places you want to visit, dietary restrictions, accessibility needs, or other preferences..."
                      className="min-h-24 rounded-xl border-0"
                      style={{
                        background: "hsl(35, 20%, 97%)",
                        color: "hsl(35, 20%, 20%)",
                      }}
                    />
                  </CardContent>
                </Card>

                {/* Nav buttons */}
                <div className="flex gap-4">
                  <Button
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="flex-1 h-12 rounded-xl text-base font-medium"
                    style={{
                      borderColor: "hsl(35, 20%, 85%)",
                      color: "hsl(35, 20%, 35%)",
                    }}
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" /> Back
                  </Button>
                  <Button
                    onClick={() => setStep(3)}
                    className="flex-1 h-12 rounded-xl text-base font-semibold border-0"
                    style={{
                      background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                      color: "#fff",
                      boxShadow: "0 4px 14px hsla(38, 80%, 50%, 0.3)",
                    }}
                    disabled={!formData.travelStyle || formData.interests.length === 0}
                  >
                    Continue <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* ──── STEP 3: Generating ──── */}
            {step === 3 && (
              <motion.div key="step3" {...stepTransition}>
                <Card
                  className="border-0 overflow-hidden"
                  style={{
                    background: "#fff",
                    boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 8px 32px hsla(35, 30%, 40%, 0.06)",
                    borderRadius: "1rem",
                  }}
                >
                  <CardContent className="p-10 text-center">
                    {!loading ? (
                      <motion.div
                        className="space-y-8"
                        initial="hidden"
                        animate="visible"
                        variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
                      >
                        <motion.div variants={scaleIn}>
                          <div
                            className="w-24 h-24 rounded-2xl flex items-center justify-center mx-auto"
                            style={{
                              background: "linear-gradient(135deg, hsla(38, 85%, 52%, 0.12), hsla(25, 80%, 48%, 0.08))",
                            }}
                          >
                            <Wand2 className="h-12 w-12" style={{ color: "hsl(38, 75%, 48%)" }} />
                          </div>
                        </motion.div>
                        <motion.div variants={fadeUp} custom={1}>
                          <h2
                            className="text-3xl font-bold mb-3"
                            style={{
                              fontFamily: "'DM Serif Display', serif",
                              color: "hsl(35, 25%, 18%)",
                            }}
                          >
                            Ready to create your itinerary?
                          </h2>
                          <p className="text-base max-w-md mx-auto mb-8" style={{ color: "hsl(35, 15%, 50%)" }}>
                            Our AI will analyze thousands of destinations and create a personalized trip plan just for you.
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                            {[
                              { icon: Zap, label: "Smart routing" },
                              { icon: Clock, label: "Optimized timing" },
                              { icon: DollarSign, label: "Budget optimization" },
                            ].map((feat, i) => (
                              <motion.div
                                key={feat.label}
                                variants={fadeUp}
                                custom={i + 2}
                                className="flex items-center justify-center gap-2 p-3 rounded-xl"
                                style={{ background: "hsl(35, 20%, 97%)" }}
                              >
                                <feat.icon className="h-4 w-4" style={{ color: "hsl(38, 75%, 48%)" }} />
                                <span className="text-sm font-medium" style={{ color: "hsl(35, 20%, 30%)" }}>
                                  {feat.label}
                                </span>
                              </motion.div>
                            ))}
                          </div>
                        </motion.div>

                        <motion.div variants={fadeUp} custom={5}>
                          <Button
                            onClick={handleGenerateItinerary}
                            className="px-10 py-3 h-auto text-base font-semibold border-0 rounded-xl"
                            style={{
                              background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                              color: "#fff",
                              boxShadow: "0 6px 20px hsla(38, 80%, 50%, 0.35)",
                            }}
                          >
                            <Sparkles className="h-5 w-5 mr-2" />
                            Generate My Itinerary
                          </Button>
                        </motion.div>
                      </motion.div>
                    ) : (
                      <motion.div
                        className="space-y-8 py-6"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.4 }}
                      >
                        <motion.div
                          className="w-24 h-24 rounded-2xl flex items-center justify-center mx-auto"
                          style={{
                            background: "linear-gradient(135deg, hsla(38, 85%, 52%, 0.12), hsla(25, 80%, 48%, 0.08))",
                          }}
                          animate={{ rotate: [0, 5, -5, 0] }}
                          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <Sparkles className="h-12 w-12 animate-pulse" style={{ color: "hsl(38, 75%, 48%)" }} />
                        </motion.div>
                        <div>
                          <h2
                            className="text-2xl font-bold mb-3"
                            style={{
                              fontFamily: "'DM Serif Display', serif",
                              color: "hsl(35, 25%, 18%)",
                            }}
                          >
                            Creating your perfect trip...
                          </h2>
                          <p className="mb-6" style={{ color: "hsl(35, 15%, 50%)" }}>
                            Please wait while our AI crafts your personalized itinerary
                          </p>
                          <div className="max-w-xs mx-auto space-y-3">
                            <Progress value={33} className="w-full h-2" />
                            <p className="text-sm" style={{ color: "hsl(35, 15%, 55%)" }}>
                              Analyzing destinations and routes...
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* ──── STEP 4: Generated Itinerary ──── */}
            {step === 4 &&
              (() => {
                const itineraryDays = [
                  { day: 1, title: "Arrival in Guwahati", activities: ["Kamakhya Temple", "Brahmaputra River Cruise", "Local Assamese dinner"] },
                  { day: 2, title: "Kaziranga National Park", activities: ["Morning safari", "Elephant ride", "Bird watching"] },
                  { day: 3, title: "Shillong - Scotland of East", activities: ["Shillong Peak", "Ward's Lake", "Local markets"] },
                  { day: 4, title: "Cherrapunji Exploration", activities: ["Living Root Bridges", "Mawsmai Caves", "Nohkalikai Falls"] },
                  { day: 5, title: "Dawki & Mawlynnong", activities: ["Crystal clear river", "Cleanest village", "Tree house experience"] },
                  { day: 6, title: "Tawang Monastery", activities: ["Buddhist monastery", "War memorial", "Local cuisine"] },
                  { day: 7, title: "Departure", activities: ["Shopping", "Airport transfer"] },
                ];
                const destinationNames = itineraryDays.map((d) => d.title);
                const detectedPermitStates = detectPermitStates(destinationNames);

                return (
                  <motion.div key="step4" {...stepTransition} className="space-y-6">
                    {/* Header */}
                    <motion.div
                      className="text-center"
                      initial="hidden"
                      animate="visible"
                      variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
                    >
                      <motion.div variants={scaleIn}>
                        <div
                          className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                          style={{
                            background: "linear-gradient(135deg, hsl(145, 55%, 42%), hsl(155, 50%, 35%))",
                            boxShadow: "0 6px 20px hsla(145, 55%, 42%, 0.3)",
                          }}
                        >
                          <CheckCircle2 className="h-8 w-8 text-white" />
                        </div>
                      </motion.div>
                      <motion.h2
                        variants={fadeUp}
                        custom={1}
                        className="text-3xl md:text-4xl font-bold mb-2"
                        style={{
                          fontFamily: "'DM Serif Display', serif",
                          color: "hsl(35, 25%, 18%)",
                        }}
                      >
                        Your Perfect Northeast India Adventure!
                      </motion.h2>
                      <motion.p variants={fadeUp} custom={2} style={{ color: "hsl(35, 15%, 50%)" }}>
                        7-day cultural and nature experience
                      </motion.p>
                    </motion.div>

                    {/* Proactive Permit Alert */}
                    {detectedPermitStates.length > 0 && (
                      <PermitGate detectedStates={detectedPermitStates} />
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Day cards */}
                      <motion.div
                        className="lg:col-span-2 space-y-4"
                        initial="hidden"
                        animate="visible"
                        variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
                      >
                        {itineraryDays.map((day) => (
                          <motion.div key={day.day} variants={fadeUp}>
                            <Card
                              className="border-0 overflow-hidden transition-shadow duration-300 hover:shadow-lg"
                              style={{
                                background: "#fff",
                                boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 4px 16px hsla(35, 30%, 40%, 0.04)",
                                borderRadius: "0.875rem",
                              }}
                            >
                              <CardHeader className="pb-2">
                                <CardTitle
                                  className="flex items-center text-lg"
                                  style={{ color: "hsl(35, 25%, 18%)" }}
                                >
                                  <span
                                    className="mr-3 px-3 py-1 rounded-lg text-xs font-bold"
                                    style={{
                                      background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                                      color: "#fff",
                                    }}
                                  >
                                    Day {day.day}
                                  </span>
                                  {day.title}
                                </CardTitle>
                              </CardHeader>
                              <CardContent>
                                <div className="space-y-2">
                                  {day.activities.map((activity, index) => (
                                    <div key={index} className="flex items-center gap-3 py-1">
                                      <div
                                        className="h-6 w-6 rounded-md flex items-center justify-center flex-shrink-0"
                                        style={{ background: "hsl(35, 20%, 95%)" }}
                                      >
                                        <Clock className="h-3.5 w-3.5" style={{ color: "hsl(35, 20%, 50%)" }} />
                                      </div>
                                      <span className="text-sm" style={{ color: "hsl(35, 15%, 35%)" }}>
                                        {activity}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </CardContent>
                            </Card>
                          </motion.div>
                        ))}
                      </motion.div>

                      {/* Summary sidebar */}
                      <motion.div
                        className="space-y-4"
                        initial="hidden"
                        animate="visible"
                        variants={{ visible: { transition: { staggerChildren: 0.1, delayChildren: 0.3 } } }}
                      >
                        <motion.div variants={fadeUp}>
                          <Card
                            className="border-0 sticky top-24"
                            style={{
                              background: "#fff",
                              boxShadow: "0 1px 3px hsla(35, 20%, 40%, 0.08), 0 8px 32px hsla(35, 30%, 40%, 0.06)",
                              borderRadius: "1rem",
                            }}
                          >
                            <CardHeader>
                              <CardTitle style={{ color: "hsl(35, 25%, 18%)" }}>Trip Summary</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                              {[
                                { label: "Duration", value: "7 days", icon: Calendar },
                                { label: "Total Cost", value: "₹45,000", icon: DollarSign },
                                { label: "Distance", value: "1,200 km", icon: Route },
                                { label: "Destinations", value: "6 cities", icon: MapPin },
                              ].map((stat) => (
                                <div key={stat.label} className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <stat.icon className="h-4 w-4" style={{ color: "hsl(35, 20%, 50%)" }} />
                                    <span className="text-sm" style={{ color: "hsl(35, 15%, 50%)" }}>
                                      {stat.label}
                                    </span>
                                  </div>
                                  <span className="font-semibold text-sm" style={{ color: "hsl(35, 25%, 18%)" }}>
                                    {stat.value}
                                  </span>
                                </div>
                              ))}

                              <div className="pt-4 space-y-3 border-t" style={{ borderColor: "hsl(35, 20%, 92%)" }}>
                                <Button
                                  className="w-full h-11 rounded-xl font-semibold border-0"
                                  style={{
                                    background: "linear-gradient(135deg, hsl(38, 85%, 52%), hsl(25, 80%, 48%))",
                                    color: "#fff",
                                    boxShadow: "0 4px 14px hsla(38, 80%, 50%, 0.3)",
                                  }}
                                >
                                  Customize Itinerary
                                </Button>
                                <Button
                                  variant="outline"
                                  className="w-full h-11 rounded-xl font-medium"
                                  style={{
                                    borderColor: "hsl(35, 20%, 85%)",
                                    color: "hsl(35, 20%, 30%)",
                                  }}
                                >
                                  Save Trip
                                </Button>
                                <Button
                                  variant="outline"
                                  className="w-full h-11 rounded-xl font-medium"
                                  style={{
                                    borderColor: "hsl(35, 20%, 85%)",
                                    color: "hsl(35, 20%, 30%)",
                                  }}
                                >
                                  Share with Friends
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      </motion.div>
                    </div>
                  </motion.div>
                );
              })()}
          </AnimatePresence>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AIPlanner;