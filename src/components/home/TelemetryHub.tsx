import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mountain,
  AlertTriangle,
  Shield,
  Clock,
  Thermometer,
  ExternalLink,
  Radio,
  Construction,
} from "lucide-react";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ═══ Tab A: Mountain Passes Data ═══ */
interface PassData {
  name: string;
  altitude: string;
  altitudeFt: number;
  status: "open" | "restricted" | "closed";
  tempC: number | null;
  broNote: string;
}

const PASSES: PassData[] = [
  {
    name: "Sela Pass",
    altitude: "13,700 ft",
    altitudeFt: 13700,
    status: "open",
    tempC: -2,
    broNote: "Project VARTAK — road clear, light snow dusting.",
  },
  {
    name: "Bum La Pass",
    altitude: "15,200 ft",
    altitudeFt: 15200,
    status: "restricted",
    tempC: -8,
    broNote: "Army permit required. Open 8 AM – 1 PM only.",
  },
  {
    name: "Zuluk Silk Route",
    altitude: "9,400 ft",
    altitudeFt: 9400,
    status: "open",
    tempC: 5,
    broNote: "All 32 hairpin turns accessible. Caution: fog after 3 PM.",
  },
  {
    name: "Dzükou Valley",
    altitude: "8,000 ft",
    altitudeFt: 8000,
    status: "open",
    tempC: 8,
    broNote: "Trek route clear. Carry water — no streams on ridge.",
  },
];

const STATUS_STYLES = {
  open: { dot: "bg-emerald-500", label: "Open", text: "text-emerald-600", bg: "bg-emerald-500/10" },
  restricted: { dot: "bg-amber-500", label: "Restricted", text: "text-amber-600", bg: "bg-amber-500/10" },
  closed: { dot: "bg-red-500", label: "Closed", text: "text-red-600", bg: "bg-red-500/10" },
};

/* ═══ Tab B: Road Hazards & Gate Timings ═══ */
interface HazardNotice {
  route: string;
  type: "landslide" | "roadwork" | "gate";
  message: string;
  severity: "warning" | "danger" | "info";
}

const HAZARDS: HazardNotice[] = [
  {
    route: "NH-13 (Bhalukpong – Bomdila)",
    type: "landslide",
    message: "Active landslide zone between KM 42–48. Single-lane traffic with army convoy escort.",
    severity: "danger",
  },
  {
    route: "NH-29 (Kohima – Imphal)",
    type: "roadwork",
    message: "BRO widening project near Mao Gate. Expect 30–45 min delays.",
    severity: "warning",
  },
];

interface GateTiming {
  name: string;
  closingTime: string;
  closingHour: number;
  state: string;
}

const GATES: GateTiming[] = [
  { name: "Bhalukpong Check Gate", closingTime: "8:00 PM", closingHour: 20, state: "Arunachal Pradesh" },
  { name: "Mao Gate", closingTime: "5:00 PM", closingHour: 17, state: "Manipur" },
  { name: "Rangpo Check Post", closingTime: "9:00 PM", closingHour: 21, state: "Sikkim" },
];

interface RiderIntel {
  message: string;
  time: string;
}

const RIDER_INTEL: RiderIntel[] = [
  { message: "Black ice on north descent of Sela after 3:30 PM — go slow.", time: "2 hrs ago" },
  { message: "Fuel available at Dirang IOC pump. Bomdila pump dry since yesterday.", time: "5 hrs ago" },
  { message: "Bhalukpong gate opened 30 min early today. Smooth entry.", time: "8 hrs ago" },
];

/* ═══ Tab C: ILP State Matrix ═══ */
interface ILPState {
  state: string;
  permitType: "ILP Mandatory" | "PAP Required" | "Free Entry";
  portalUrl: string;
  note: string;
}

const ILP_STATES: ILPState[] = [
  { state: "Arunachal Pradesh", permitType: "ILP Mandatory", portalUrl: "https://arunachalilp.com/", note: "Apply 7 days before. Valid 30 days." },
  { state: "Nagaland", permitType: "ILP Mandatory", portalUrl: "https://ilp.nagaland.gov.in/", note: "Apply online. Tourist ILP — 10 days." },
  { state: "Mizoram", permitType: "ILP Mandatory", portalUrl: "https://ilp.mizoram.gov.in/", note: "Apply online or at Silchar checkpoint." },
  { state: "Manipur", permitType: "ILP Mandatory", portalUrl: "https://manipurilp.nic.in/", note: "Required since Dec 2019. Apply online." },
  { state: "Sikkim", permitType: "PAP Required", portalUrl: "https://www.sikkimtourism.gov.in/", note: "Restricted Area Permit for Nathula / Gurudongmar." },
  { state: "Meghalaya", permitType: "Free Entry", portalUrl: "", note: "No permit needed for Indian nationals." },
  { state: "Assam", permitType: "Free Entry", portalUrl: "", note: "No permit needed for Indian nationals." },
  { state: "Tripura", permitType: "Free Entry", portalUrl: "", note: "No permit needed for Indian nationals." },
];

const PERMIT_BADGE_STYLES = {
  "ILP Mandatory": "bg-amber-500/12 text-amber-700 border-amber-500/20",
  "PAP Required": "bg-blue-500/12 text-blue-700 border-blue-500/20",
  "Free Entry": "bg-emerald-500/12 text-emerald-700 border-emerald-500/20",
};

const SEVERITY_ICON = {
  danger: AlertTriangle,
  warning: Construction,
  info: Radio,
};

const SEVERITY_STYLE = {
  danger: "border-red-500/20 bg-red-500/5",
  warning: "border-amber-500/20 bg-amber-500/5",
  info: "border-blue-500/20 bg-blue-500/5",
};

/* ═══ Countdown hook ═══ */
function useCountdown(hour: number) {
  const [remaining, setRemaining] = useState("");

  useEffect(() => {
    const calc = () => {
      const now = new Date();
      const target = new Date(now);
      target.setHours(hour, 0, 0, 0);
      if (target <= now) target.setDate(target.getDate() + 1);
      const diff = target.getTime() - now.getTime();
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setRemaining(`${h}h ${m}m`);
    };
    calc();
    const id = setInterval(calc, 60000);
    return () => clearInterval(id);
  }, [hour]);

  return remaining;
}

/* ═══ Tab labels ═══ */
type TabId = "passes" | "hazards" | "permits";

const TABS: { id: TabId; label: string; icon: typeof Mountain }[] = [
  { id: "passes", label: "Mountain Passes", icon: Mountain },
  { id: "hazards", label: "Road & Gates", icon: AlertTriangle },
  { id: "permits", label: "ILP Matrix", icon: Shield },
];

/* ═══ Gate Countdown Sub-Component ═══ */
const GateRow = ({ gate }: { gate: GateTiming }) => {
  const countdown = useCountdown(gate.closingHour);
  return (
    <div
      className="flex items-center justify-between py-3 border-b border-[#14120F]/[0.04] last:border-0"
    >
      <div>
        <p className="text-sm font-medium" style={{ color: "#14120F" }}>
          {gate.name}
        </p>
        <p className="text-xs" style={{ color: "#14120F", opacity: 0.4 }}>
          {gate.state}
        </p>
      </div>
      <div className="text-right">
        <p className="text-xs font-mono tabular-nums font-semibold" style={{ color: "#D97706" }}>
          Closes {gate.closingTime}
        </p>
        <p className="text-[10px] font-mono tabular-nums" style={{ color: "#14120F", opacity: 0.35 }}>
          {countdown} remaining
        </p>
      </div>
    </div>
  );
};

/* ═══ Main Component ═══ */
const TelemetryHub = () => {
  const [activeTab, setActiveTab] = useState<TabId>("passes");

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
      className="rounded-2xl border border-[#14120F]/[0.06] overflow-hidden"
      style={{ background: "#fff" }}
    >
      {/* ── 3-pill segmented switcher ── */}
      <div className="px-4 pt-4 pb-0">
        <div
          className="inline-flex p-1 rounded-xl gap-0.5 w-full sm:w-auto"
          style={{ background: "hsl(35, 20%, 93%)" }}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  relative flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold
                  transition-all duration-200 flex-1 sm:flex-initial justify-center
                  ${isActive
                    ? "bg-white shadow-sm text-[#14120F]"
                    : "text-[#14120F]/45 hover:text-[#14120F]/65"
                  }
                `}
              >
                <Icon className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="hidden xs:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tab content ── */}
      <div className="p-4 min-h-[280px]">
        <AnimatePresence mode="wait">
          {activeTab === "passes" && (
            <motion.div
              key="passes"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {PASSES.map((p) => {
                const s = STATUS_STYLES[p.status];
                return (
                  <div
                    key={p.name}
                    className="rounded-xl border border-[#14120F]/[0.05] p-4 hover:border-[#14120F]/[0.1] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <div>
                        <h4 className="text-sm font-semibold" style={{ color: "#14120F" }}>
                          {p.name}
                        </h4>
                        <span className="text-xs font-mono tabular-nums" style={{ color: "#14120F", opacity: 0.4 }}>
                          {p.altitude}
                        </span>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${s.bg} ${s.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                        {s.label}
                      </span>
                    </div>

                    {p.tempC !== null && (
                      <div className="flex items-center gap-1.5 mb-2">
                        <Thermometer className="h-3 w-3" style={{ color: "#D97706" }} />
                        <span className="text-xs font-mono tabular-nums font-medium" style={{ color: "#14120F", opacity: 0.6 }}>
                          {p.tempC}°C
                        </span>
                      </div>
                    )}

                    <p className="text-[11px] leading-relaxed" style={{ color: "#14120F", opacity: 0.4 }}>
                      {p.broNote}
                    </p>
                  </div>
                );
              })}
            </motion.div>
          )}

          {activeTab === "hazards" && (
            <motion.div
              key="hazards"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="space-y-4"
            >
              {/* Hazard notices */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold tracking-wide uppercase" style={{ color: "#14120F", opacity: 0.4 }}>
                  Live Notices
                </h4>
                {HAZARDS.map((h, i) => {
                  const Icon = SEVERITY_ICON[h.severity];
                  return (
                    <div
                      key={i}
                      className={`rounded-xl border p-3.5 ${SEVERITY_STYLE[h.severity]}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <Icon className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "#D97706" }} />
                        <div>
                          <p className="text-xs font-semibold mb-0.5" style={{ color: "#14120F" }}>
                            {h.route}
                          </p>
                          <p className="text-[11px] leading-relaxed" style={{ color: "#14120F", opacity: 0.55 }}>
                            {h.message}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gate timings */}
              <div>
                <h4 className="text-xs font-semibold tracking-wide uppercase mb-2" style={{ color: "#14120F", opacity: 0.4 }}>
                  Checkpoint Gate Closing Countdown
                </h4>
                <div className="rounded-xl border border-[#14120F]/[0.05] px-4">
                  {GATES.map((g) => (
                    <GateRow key={g.name} gate={g} />
                  ))}
                </div>
              </div>

              {/* Rider Intel Micro-Feed */}
              <div>
                <h4 className="text-xs font-semibold tracking-wide uppercase mb-2" style={{ color: "#14120F", opacity: 0.4 }}>
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="h-3 w-3 text-[#D97706]" />
                    Live Rider Intel Drops
                  </span>
                </h4>
                <div className="space-y-2">
                  {RIDER_INTEL.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 rounded-lg border border-[#14120F]/[0.04] px-3.5 py-2.5"
                    >
                      <span className="relative flex h-2 w-2 mt-1.5 flex-shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D97706] opacity-40" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#D97706]" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs leading-relaxed" style={{ color: "#14120F", opacity: 0.65 }}>
                          {r.message}
                        </p>
                        <span className="text-[10px] font-mono tabular-nums" style={{ color: "#14120F", opacity: 0.3 }}>
                          {r.time}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "permits" && (
            <motion.div
              key="permits"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: EASE }}
            >
              <div className="rounded-xl border border-[#14120F]/[0.05] overflow-hidden">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#14120F]/[0.05]" style={{ color: "#14120F", opacity: 0.4 }}>
                      <th className="px-4 py-2.5 font-medium">State</th>
                      <th className="px-4 py-2.5 font-medium">Permit</th>
                      <th className="px-4 py-2.5 font-medium hidden sm:table-cell">Note</th>
                      <th className="px-4 py-2.5 font-medium w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {ILP_STATES.map((s) => (
                      <tr
                        key={s.state}
                        className="border-b border-[#14120F]/[0.03] last:border-0 hover:bg-[#14120F]/[0.015] transition-colors"
                      >
                        <td className="px-4 py-2.5 font-semibold whitespace-nowrap" style={{ color: "#14120F" }}>
                          {s.state}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${PERMIT_BADGE_STYLES[s.permitType]}`}
                          >
                            {s.permitType}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 hidden sm:table-cell" style={{ color: "#14120F", opacity: 0.5 }}>
                          {s.note}
                        </td>
                        <td className="px-4 py-2.5">
                          {s.portalUrl && (
                            <a
                              href={s.portalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg hover:bg-[#14120F]/5 transition-colors"
                              title={`Official ${s.state} permit portal`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" style={{ color: "#D97706" }} />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default TelemetryHub;
