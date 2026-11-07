/**
 * HearthScoutModal — "Northeast Scout" Crowdsource Modal
 * Quick 30-second submission: Add a Family Homestay, Pin a Hidden Waterfall,
 * Report Road / Landslide Intel. Warm paper canvas, Lucide icons only.
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Home,
  Droplets,
  AlertTriangle,
  MapPin,
  Camera,
  Send,
  CheckCircle2,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";
import AddHomestayModal from "@/components/stays/AddHomestayModal";

/** road_reports.report_type values (DB CHECK constraint) with sensible severities. */
const ROAD_INTEL_TYPES = [
  { key: "landslide", label: "Landslide", severity: "critical" },
  { key: "road_closure", label: "Road closed", severity: "critical" },
  { key: "construction", label: "Construction", severity: "moderate" },
  { key: "heavy_fog", label: "Heavy fog", severity: "high" },
  { key: "caution", label: "Other hazard", severity: "moderate" },
] as const;
type RoadIntelType = (typeof ROAD_INTEL_TYPES)[number]["key"];

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ─── Report categories ─── */
interface ScoutCategory {
  id: string;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
  placeholder: string;
}

const SCOUT_CATEGORIES: ScoutCategory[] = [
  {
    id: "homestay",
    label: "Add a Family Homestay",
    description: "Help fellow travelers find remote homes to stay",
    icon: Home,
    color: "hsl(var(--safe))",
    placeholder: "e.g. Nanu's bamboo home in Ziro, ₹800/night, meals included, 2 rooms available, speaks Hindi & Apatani…",
  },
  {
    id: "waterfall",
    label: "Pin a Hidden Waterfall",
    description: "Share a secret spot only locals know about",
    icon: Droplets,
    color: "hsl(var(--river))",
    placeholder: "e.g. Unmarked waterfall 3 km past Nongriat village, take left fork at the bamboo bridge, 15-min hike…",
  },
  {
    id: "road-intel",
    label: "Report Road / Landslide Intel",
    description: "Warn riders about hazards and closures",
    icon: AlertTriangle,
    color: "hsl(var(--danger))",
    placeholder: "e.g. NH-13 blocked at km 42 near Bomdila, landslide since Oct 25, BRO clearing expected 3 days, alt route via Kalaktang available…",
  },
];

interface HearthScoutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const HearthScoutModal = ({ isOpen, onClose }: HearthScoutModalProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [step, setStep] = useState<"pick" | "form" | "done">("pick");
  const [place, setPlace] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [roadType, setRoadType] = useState<RoadIntelType>("landslide");
  const [homestayOpen, setHomestayOpen] = useState(false);
  const [category, setCategory] = useState<ScoutCategory | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    location: "",
    details: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const resetAndClose = () => {
    setStep("pick");
    setCategory(null);
    setFormData({ title: "", location: "", details: "" });
    setPlace(null);
    setRoadType("landslide");
    setSubmitting(false);
    onClose();
  };

  const handleSubmit = async () => {
    if (!formData.title.trim() || !formData.location.trim() || !formData.details.trim()) {
      toast({
        title: "Fill in all fields",
        description: "Title, location, and details are required.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({ title: "Sign in to submit", description: "Tips you share are linked to your account.", variant: "destructive" });
      return;
    }
    if (category?.id === "waterfall" && !place) {
      toast({
        title: "Pick the spot from the suggestions",
        description: "Waterfalls are pinned on the map, so we need its exact location.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      if (category?.id === "waterfall" && place) {
        const { error } = await supabase.from("pit_stops").insert({
          user_id: user.id,
          name: formData.title.trim(),
          description: formData.details.trim(),
          category: "waterfall",
          lat: place.lat,
          lng: place.lng,
          route_name: formData.location.trim() || place.address,
        });
        if (error) throw error;
      } else if (category?.id === "road-intel") {
        const type = ROAD_INTEL_TYPES.find((t) => t.key === roadType) ?? ROAD_INTEL_TYPES[0];
        const { error } = await supabase.from("road_reports").insert({
          user_id: user.id,
          report_type: type.key,
          severity: type.severity,
          route_name: formData.title.trim(),
          location: formData.location.trim() || place?.address || "Unknown location",
          description: formData.details.trim(),
          lat: place?.lat ?? null,
          lng: place?.lng ?? null,
        });
        if (error) throw error;
      }
      setStep("done");
      toast({
        title: "Intel submitted",
        description: "Your contribution helps every traveler in the Northeast. Thank you.",
      });
    } catch (err) {
      toast({
        title: "Couldn't submit",
        description: err instanceof Error ? err.message : "Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectCategory = (cat: ScoutCategory) => {
    // Homestays need village, state and amenities: use the full Add a Homestay form.
    if (cat.id === "homestay") {
      resetAndClose();
      setHomestayOpen(true);
      return;
    }
    setCategory(cat);
    setStep("form");
  };

  return (
    <>
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-50"
            style={{ background: "hsl(var(--foreground) / 0.6)", backdropFilter: "blur(4px)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetAndClose}
          />

          {/* Modal: centered by a flex wrapper, because framer-motion owns
              `transform` and would wipe out a translateX(-50%) centering. */}
          <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] pointer-events-none">
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Share a tip"
            className="pointer-events-auto w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl shadow-2xl"
            style={{
              background: "hsl(var(--background))",
              border: "1px solid hsl(var(--foreground) / 0.08)",
            }}
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.35, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-6 py-4"
              style={{ borderBottom: "1px solid hsl(var(--foreground) / 0.06)" }}
            >
              <div>
                <h2 className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  Share a tip
                </h2>
                <p className="text-xs" style={{ color: "hsl(var(--foreground) / 0.45)" }}>
                  30-second crowdsource submission
                </p>
              </div>
              <button
                onClick={resetAndClose}
                className="h-8 w-8 rounded-full flex items-center justify-center transition-colors"
                style={{ background: "hsl(var(--foreground) / 0.04)" }}
              >
                <X className="h-4 w-4" style={{ color: "hsl(var(--foreground) / 0.4)" }} />
              </button>
            </div>

            {/* Content */}
            <div className="px-6 py-5">
              <AnimatePresence mode="wait">
                {/* Step 1: Pick category */}
                {step === "pick" && (
                  <motion.div
                    key="pick"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="space-y-3"
                  >
                    <p className="text-sm mb-4" style={{ color: "hsl(var(--foreground) / 0.6)" }}>
                      What would you like to share?
                    </p>
                    {SCOUT_CATEGORIES.map((cat) => {
                      const Icon = cat.icon;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => selectCategory(cat)}
                          className="w-full rounded-xl border p-4 flex items-center gap-4 text-left transition-all hover:shadow-md"
                          style={{
                            background: "hsl(var(--card))",
                            borderColor: "hsl(var(--foreground) / 0.08)",
                          }}
                        >
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                            style={{ background: `${cat.color}12` }}
                          >
                            <Icon className="h-5 w-5" style={{ color: cat.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
                              {cat.label}
                            </p>
                            <p className="text-xs mt-0.5" style={{ color: "hsl(var(--foreground) / 0.45)" }}>
                              {cat.description}
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0" style={{ color: "hsl(var(--foreground) / 0.2)" }} />
                        </button>
                      );
                    })}
                  </motion.div>
                )}

                {/* Step 2: Form */}
                {step === "form" && category && (
                  <motion.div
                    key="form"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="space-y-4"
                  >
                    {/* Category badge */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setStep("pick")}
                        className="text-xs underline"
                        style={{ color: "hsl(var(--foreground) / 0.4)" }}
                      >
                        Back
                      </button>
                      <span className="text-xs" style={{ color: "hsl(var(--foreground) / 0.2)" }}>
                        /
                      </span>
                      <span
                        className="text-xs font-medium px-2 py-0.5 rounded-full"
                        style={{ background: `${category.color}12`, color: category.color }}
                      >
                        {category.label}
                      </span>
                    </div>

                    {/* Title */}
                    <div>
                      <label className="text-xs font-medium mb-1.5 block" style={{ color: "hsl(var(--foreground))" }}>
                        Title
                      </label>
                      <input
                        type="text"
                        value={formData.title}
                        onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                        placeholder={
                          category.id === "homestay"
                            ? "e.g. Bamboo Homestay near Ziro"
                            : category.id === "waterfall"
                            ? "e.g. Hidden falls past Nongriat"
                            : "e.g. NH-13 landslide near Bomdila"
                        }
                        className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all"
                        style={{
                          background: "hsl(var(--card))",
                          border: "1px solid hsl(var(--foreground) / 0.1)",
                          color: "hsl(var(--foreground))",
                        }}
                      />
                    </div>

                    {/* Road intel: what kind of hazard (matches road_reports.report_type) */}
                    {category.id === "road-intel" && (
                      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Kind of road issue">
                        {ROAD_INTEL_TYPES.map((t) => (
                          <button
                            key={t.key}
                            type="button"
                            role="radio"
                            aria-checked={roadType === t.key}
                            onClick={() => setRoadType(t.key)}
                            className="px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
                            style={{
                              background: roadType === t.key ? "#DC262614" : "hsl(var(--card))",
                              color: roadType === t.key ? "hsl(var(--danger))" : "hsl(var(--foreground) / 0.6)",
                              border: `1px solid ${roadType === t.key ? "#DC262655" : "hsl(var(--foreground) / 0.1)"}`,
                            }}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Location */}
                    <div>
                      <label className="text-xs font-medium mb-1.5 block" style={{ color: "hsl(var(--foreground))" }}>
                        <MapPin className="h-3 w-3 inline mr-1" />
                        Location
                      </label>
                      <PlacesAutocomplete
                        value={formData.location}
                        onChange={(v) => {
                          setFormData((p) => ({ ...p, location: v }));
                          setPlace(null); // typing invalidates the picked coordinates
                        }}
                        onPlaceSelect={(pl) => setPlace({ lat: pl.lat, lng: pl.lng, address: pl.address })}
                        placeholder="Search a place, e.g. Nongriat, Meghalaya"
                      />
                      <p className="mt-1 text-[11px]" style={{ color: place ? "hsl(var(--safe))" : "hsl(var(--muted-foreground))" }}>
                        {place
                          ? `Pinned at ${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`
                          : category.id === "waterfall"
                            ? "Pick a suggestion so the spot can be pinned on the map."
                            : "Pick a suggestion to pin it on the map (optional)."}
                      </p>
                    </div>

                    {/* Details */}
                    <div>
                      <label className="text-xs font-medium mb-1.5 block" style={{ color: "hsl(var(--foreground))" }}>
                        Details
                      </label>
                      <textarea
                        value={formData.details}
                        onChange={(e) => setFormData((p) => ({ ...p, details: e.target.value }))}
                        placeholder={category.placeholder}
                        rows={4}
                        className="w-full rounded-lg px-3 py-2.5 text-sm outline-none resize-none transition-all"
                        style={{
                          background: "hsl(var(--card))",
                          border: "1px solid hsl(var(--foreground) / 0.1)",
                          color: "hsl(var(--foreground))",
                        }}
                      />
                    </div>

                    {/* Submit */}
                    {!user ? (
                      <Link
                        to="/auth?redirect=/community"
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium"
                        style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
                      >
                        Sign in to submit
                      </Link>
                    ) : (
                      <button
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all disabled:opacity-50"
                        style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Submitting…
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4" />
                            Share tip
                          </>
                        )}
                      </button>
                    )}
                  </motion.div>
                )}

                {/* Step 3: Success */}
                {step === "done" && (
                  <motion.div
                    key="done"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="text-center py-6"
                  >
                    <div
                      className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-4"
                      style={{ background: "hsl(var(--safe) / 0.1)" }}
                    >
                      <CheckCircle2 className="h-7 w-7" style={{ color: "hsl(var(--safe))" }} />
                    </div>
                    <h3 className="text-lg font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      Thank you
                    </h3>
                    <p className="text-sm mt-2 max-w-xs mx-auto" style={{ color: "hsl(var(--foreground) / 0.5)" }}>
                      Your report has been submitted and will be reviewed by the community.
                      Every contribution makes Northeast travel safer for everyone.
                    </p>
                    <button
                      onClick={resetAndClose}
                      className="mt-6 px-6 py-2.5 rounded-xl text-sm font-medium transition-all"
                      style={{ background: "hsl(var(--foreground) / 0.06)", color: "hsl(var(--foreground))" }}
                    >
                      Close
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
    <AddHomestayModal open={homestayOpen} onOpenChange={setHomestayOpen} />
    </>
  );
};

export default HearthScoutModal;
