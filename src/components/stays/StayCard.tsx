/**
 * StayCard — one Northeast stay with Biker Truth Badges and Direct Host Connect.
 * Demo entries (is_demo) are labeled and their contact actions are disabled.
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
  Info,
} from "lucide-react";
import { STAY_TYPES, NETWORK_LABELS, type Stay, type StayType, type NetworkReliability } from "@/types/stay";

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
      background: active ? "rgba(217, 119, 6, 0.1)" : "rgba(20, 18, 15, 0.04)",
      color: active ? "#B45309" : "rgba(20, 18, 15, 0.35)",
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
  const type = (stay.stay_type in STAY_TYPES ? stay.stay_type : "homestay") as StayType;
  const TypeIcon = TYPE_ICONS[type];
  const network = (stay.network_reliability in NETWORK_LABELS
    ? stay.network_reliability
    : "unknown") as NetworkReliability;
  const NetIcon = NETWORK_ICONS[network];
  const isPending = stay.status === "pending";
  const canContact = !stay.is_demo && !isPending;
  const phone = stay.host_phone ? digitsOnly(stay.host_phone) : "";
  const whatsapp = stay.host_whatsapp ? digitsOnly(stay.host_whatsapp) : "";

  const weaveRoute = () => {
    navigate(`/plan?to=${encodeURIComponent(`${stay.village}, ${stay.state}`)}`);
  };

  return (
    <motion.article
      className="flex flex-col rounded-2xl overflow-hidden"
      style={{
        background: "#FFFFFF",
        border: "1px solid rgba(20, 18, 15, 0.08)",
        boxShadow: "0 1px 3px rgba(20, 18, 15, 0.04)",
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
            ? `linear-gradient(180deg, rgba(20,18,15,0.15), rgba(20,18,15,0.8)), url(${stay.image_url}) center/cover`
            : "linear-gradient(150deg, #2A2119 0%, #14120F 100%)",
          minHeight: 132,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
            style={{ background: "rgba(250, 247, 242, 0.12)", color: "#F5E6C8" }}
          >
            <TypeIcon className="h-3 w-3" />
            {STAY_TYPES[type]}
          </span>
          {stay.is_demo && (
            <span
              className="px-2 py-0.5 rounded text-[10px] font-bold tracking-widest"
              style={{ background: "#F59E0B", color: "#14120F" }}
              title="Placeholder listing: host details are not real"
            >
              DEMO
            </span>
          )}
          {isPending && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold"
              style={{ background: "rgba(250, 247, 242, 0.9)", color: "#14120F" }}
            >
              <Clock className="h-3 w-3" />
              Awaiting review
            </span>
          )}
        </div>
        <h3
          className="mt-4 text-lg leading-snug"
          style={{ fontFamily: "'DM Serif Display', serif", color: "#FAF7F2" }}
        >
          {stay.name}
        </h3>
        <p className="mt-1 flex items-center gap-1 text-xs" style={{ color: "rgba(250, 247, 242, 0.6)" }}>
          <MapPin className="h-3 w-3" />
          {stay.village}, {stay.state}
          {stay.latitude != null && stay.longitude != null && (
            <span className="ml-1 font-mono tabular-nums" style={{ color: "rgba(250, 247, 242, 0.35)" }}>
              {stay.latitude.toFixed(2)}°N {stay.longitude.toFixed(2)}°E
            </span>
          )}
        </p>
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-5 gap-4">
        {stay.description && (
          <p className="text-sm leading-relaxed" style={{ color: "rgba(20, 18, 15, 0.7)" }}>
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
              background: network === "good" ? "rgba(5, 150, 105, 0.08)" : "rgba(20, 18, 15, 0.04)",
              color: network === "good" ? "#047857" : "rgba(20, 18, 15, 0.55)",
            }}
          >
            <NetIcon className="h-3 w-3" />
            {NETWORK_LABELS[network]}
          </span>
        </div>

        {/* Price + host */}
        <div className="flex items-end justify-between gap-3 mt-auto">
          <div>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
              Per night
            </p>
            <p className="text-sm font-semibold font-mono tabular-nums" style={{ color: "#14120F" }}>
              {stay.price_min != null
                ? stay.price_max != null && stay.price_max !== stay.price_min
                  ? `${formatINR(stay.price_min)}–${formatINR(stay.price_max)}`
                  : formatINR(stay.price_min)
                : "Ask host"}
            </p>
          </div>
          <div className="text-right min-w-0">
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "rgba(20, 18, 15, 0.4)" }}>
              Host · 0% commission
            </p>
            <p className="text-sm truncate" style={{ color: "#14120F" }}>
              {stay.host_name || "Host not listed"}
              {stay.host_community && (
                <span style={{ color: "rgba(20, 18, 15, 0.45)" }}> · {stay.host_community}</span>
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
              style={{ background: "#14120F", color: "#FAF7F2" }}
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
              style={{ background: "#047857", color: "#FFFFFF" }}
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          ) : (
            <ContactDisabled icon={MessageCircle} label="WhatsApp" />
          )}
          <button
            onClick={weaveRoute}
            className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors"
            style={{ background: "rgba(217, 119, 6, 0.1)", color: "#B45309" }}
          >
            <Route className="h-3.5 w-3.5" /> Route
          </button>
        </div>
        {stay.is_demo && (
          <p className="flex items-start gap-1.5 text-[11px] leading-snug" style={{ color: "rgba(20, 18, 15, 0.45)" }}>
            <Info className="h-3 w-3 mt-0.5 shrink-0" />
            Demo listing. The place is real; host, price and contact details are placeholders.
          </p>
        )}
      </div>
    </motion.article>
  );
};

const ContactDisabled = ({ icon: Icon, label }: { icon: React.ElementType; label: string }) => (
  <span
    aria-disabled="true"
    className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium cursor-not-allowed"
    style={{ background: "rgba(20, 18, 15, 0.05)", color: "rgba(20, 18, 15, 0.3)" }}
    title="Contact unavailable for this listing"
  >
    <Icon className="h-3.5 w-3.5" /> {label}
  </span>
);

export default StayCard;
