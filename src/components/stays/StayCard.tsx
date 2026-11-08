/**
 * StayCard — one Northeast stay with Biker Truth Badges and Direct Host Connect.
 * Pending entries are labeled and their contact actions stay hidden until verified.
 */
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Bike,
  ShowerHead,
  Flame,
  Signal,
  SignalLow,
  SignalZero,
  Phone,
  MessageCircle,
  Route,
  MapPin,
  Home,
  TreePine,
  Waves,
  Tent,
  Sprout,
  Warehouse,
  Clock,
} from "lucide-react";
import { STAY_TYPES, NETWORK_LABELS, stayLabel, type Stay, type StayType, type NetworkReliability } from "@/types/stay";
import { planLink } from "@/lib/planner/prefill";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const TYPE_ICONS: Record<StayType, React.ElementType> = {
  homestay: Home,
  bamboo_hut: Warehouse,
  treehouse: TreePine,
  cottage: Home,
  floating_hut: Waves,
  eco_camp: Tent,
  farmstay: Sprout,
};

const NETWORK_ICONS: Record<NetworkReliability, React.ElementType> = {
  none: SignalZero,
  patchy: SignalLow,
  good: Signal,
  unknown: SignalZero,
};

const formatINR = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** Digits with country code; bare 10-digit Indian numbers get the 91 prefix. */
const digitsOnly = (phone: string) => {
  const d = phone.replace(/[^0-9]/g, "");
  return d.length === 10 ? `91${d}` : d;
};

interface BadgeProps {
  icon: React.ElementType;
  label: string;
  active: boolean;
}

const TruthBadge = ({ icon: Icon, label, active }: BadgeProps) => (
  <span
    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium"
    style={{
      background: active ? "hsl(var(--brand) / 0.1)" : "hsl(var(--foreground) / 0.04)",
      color: active ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
      textDecoration: active ? "none" : "line-through",
    }}
    title={active ? label : `No ${label.toLowerCase()}`}
  >
    <Icon className="h-3 w-3" />
    {label}
  </span>
);

interface StayCardProps {
  stay: Stay;
  index: number;
}

const StayCard = ({ stay, index }: StayCardProps) => {
  const navigate = useNavigate();
  const type = (stay.stay_type && stay.stay_type in STAY_TYPES ? stay.stay_type : "homestay") as StayType;
  const TypeIcon = TYPE_ICONS[type];
  const network = (stay.network_reliability in NETWORK_LABELS
    ? stay.network_reliability
    : "unknown") as NetworkReliability;
  const NetIcon = NETWORK_ICONS[network];
  const isPending = stay.status === "pending";
  const canContact = !isPending;
  const phone = stay.host_phone ? digitsOnly(stay.host_phone) : "";
  const whatsapp = stay.host_whatsapp ? digitsOnly(stay.host_whatsapp) : "";

  const weaveRoute = () => {
    navigate(planLink({ to: `${stay.village}, ${stay.state}`, lat: stay.latitude, lng: stay.longitude }));
  };

  return (
    <motion.article
      className="flex flex-col rounded-2xl overflow-hidden"
      style={{
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--foreground) / 0.08)",
        boxShadow: "0 1px 3px hsl(var(--espresso) / 0.04)",
      }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.05, duration: 0.4, ease: EASE }}
    >
      {/* Editorial tile */}
      <div
        className="relative px-5 pt-5 pb-4"
        style={{
          background: stay.image_url
            ? `linear-gradient(180deg, hsl(var(--espresso) / 0.15), hsl(var(--espresso) / 0.8)), url(${stay.image_url}) center/cover`
            : "linear-gradient(150deg, hsl(var(--secondary)) 0%, hsl(var(--espresso)) 100%)",
          minHeight: 132,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
            style={{ background: "hsl(var(--paper) / 0.12)", color: "hsl(var(--paper) / 0.9)" }}
          >
            <TypeIcon className="h-3 w-3" />
            {stayLabel(stay)}
          </span>
          {isPending && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold"
              style={{ background: "hsl(var(--paper) / 0.9)", color: "hsl(var(--foreground))" }}
            >
              <Clock className="h-3 w-3" />
              Awaiting review
            </span>
          )}
        </div>
        <h3
          className="mt-4 text-lg leading-snug"
          style={{ fontFamily: "'DM Serif Display', serif", color: "hsl(var(--paper))" }}
        >
          {stay.name}
        </h3>
        <p className="mt-1 flex items-center gap-1 text-xs" style={{ color: "hsl(var(--paper) / 0.6)" }}>
          <MapPin className="h-3 w-3" />
          {stay.village}, {stay.state}
          {stay.latitude != null && stay.longitude != null && (
            <span className="ml-1 font-mono tabular-nums" style={{ color: "hsl(var(--paper) / 0.35)" }}>
              {stay.latitude.toFixed(2)}°N {stay.longitude.toFixed(2)}°E
            </span>
          )}
        </p>
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-5 gap-4">
        {stay.description && (
          <p className="text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.7)" }}>
            {stay.description}
          </p>
        )}

        {/* Biker Truth Badges */}
        <div className="flex flex-wrap gap-1.5">
          <TruthBadge icon={Bike} label="Bike parking" active={stay.has_bike_parking} />
          <TruthBadge icon={ShowerHead} label="Hot water" active={stay.has_hot_water} />
          <TruthBadge icon={Flame} label="Fireplace" active={stay.has_fireplace} />
          <span
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium"
            style={{
              background: network === "good" ? "hsl(var(--safe) / 0.08)" : "hsl(var(--foreground) / 0.04)",
              color: network === "good" ? "hsl(var(--safe))" : "hsl(var(--muted-foreground))",
            }}
          >
            <NetIcon className="h-3 w-3" />
            {NETWORK_LABELS[network]}
          </span>
        </div>

        {/* Price + host */}
        <div className="flex items-end justify-between gap-3 mt-auto">
          <div>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
              Per night
            </p>
            <p className="text-sm font-semibold font-mono tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
              {stay.price_min != null
                ? stay.price_max != null && stay.price_max !== stay.price_min
                  ? `${formatINR(stay.price_min)}–${formatINR(stay.price_max)}`
                  : formatINR(stay.price_min)
                : "Ask host"}
            </p>
          </div>
          <div className="text-right min-w-0">
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
              Host · 0% commission
            </p>
            <p className="text-sm truncate" style={{ color: "hsl(var(--foreground))" }}>
              {stay.host_name || "Host not listed"}
              {stay.host_community && (
                <span style={{ color: "hsl(var(--muted-foreground))" }}> · {stay.host_community}</span>
              )}
            </p>
          </div>
        </div>

        {/* Direct Host Connect */}
        <div className="grid grid-cols-3 gap-2">
          {canContact && phone ? (
            <a
              href={`tel:+${phone}`}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
            >
              <Phone className="h-3.5 w-3.5" /> Call
            </a>
          ) : (
            <ContactDisabled icon={Phone} label="Call" />
          )}
          {canContact && whatsapp ? (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium"
              style={{ background: "hsl(var(--safe))", color: "#FFFFFF" }}
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          ) : (
            <ContactDisabled icon={MessageCircle} label="WhatsApp" />
          )}
          <button
            onClick={weaveRoute}
            className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors"
            style={{ background: "hsl(var(--brand) / 0.1)", color: "hsl(var(--primary))" }}
          >
            <Route className="h-3.5 w-3.5" /> Route
          </button>
        </div>
      </div>
    </motion.article>
  );
};

const ContactDisabled = ({ icon: Icon, label }: { icon: React.ElementType; label: string }) => (
  <span
    aria-disabled="true"
    className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium cursor-not-allowed"
    style={{ background: "hsl(var(--foreground) / 0.05)", color: "hsl(var(--muted-foreground))" }}
    title="Contact unavailable for this listing"
  >
    <Icon className="h-3.5 w-3.5" /> {label}
  </span>
);

export default StayCard;
