import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mountain,
  AlertTriangle,
  Shield,
  ExternalLink,
  Radio,
  Info,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ═══ Tab A: Mountain Passes (typical seasonal conditions, not live) ═══ */
interface PassData {
  name: string;
  altitude: string;
  note: string;
}

const PASSES: PassData[] = [
  { name: "Sela Pass", altitude: "13,700 ft", note: "Usually open year-round. Snow and black ice are common Dec–Mar." },
  { name: "Bum La Pass", altitude: "15,200 ft", note: "Army permit required. Usually open to visitors in the morning only." },
  { name: "Zuluk Silk Route", altitude: "9,400 ft", note: "Permit needed. Fog is common in the afternoon; snow Dec–Mar." },
  { name: "Dzükou Valley", altitude: "8,000 ft", note: "Trek route. Carry water, there are no streams on the ridge." },
];

/* ═══ Tab B: Rider road reports (real, from road_reports) & usual gate timings ═══ */
interface RoadReport {
  id: string;
  route_name: string;
  location: string;
  description: string | null;
  severity: string;
  created_at: string;
}

function useRecentRoadReports() {
  return useQuery({
    queryKey: ["road_reports", "recent", 3],
    queryFn: async (): Promise<RoadReport[]> => {
      const { data, error } = await supabase
        .from("road_reports")
        .select("id, route_name, location, description, severity, created_at")
        .eq("is_active", true)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 2 * 60_000,
  });
}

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
  "ILP Mandatory": "bg-brand/12 text-primary border-brand/20",
  "PAP Required": "bg-river/12 text-river border-river/20",
  "Free Entry": "bg-safe/12 text-safe border-safe/20",
};

const SEVERITY_STYLE: Record<string, string> = {
  high: "border-danger/20 bg-danger/5",
  critical: "border-danger/20 bg-danger/5",
  moderate: "border-brand/20 bg-brand/5",
  low: "border-river/20 bg-river/5",
};

const NotLiveNote = ({ children }: { children: React.ReactNode }) => (
  <p className="flex items-start gap-1.5 text-[11px] leading-relaxed mb-3" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
    <Info className="h-3 w-3 mt-0.5 flex-shrink-0" />
    <span>{children}</span>
  </p>
);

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
  { id: "hazards", label: "Road Reports", icon: AlertTriangle },
  { id: "permits", label: "Permits", icon: Shield },
];

/* ═══ Gate Countdown Sub-Component ═══ */
const GateRow = ({ gate }: { gate: GateTiming }) => {
  const countdown = useCountdown(gate.closingHour);
  return (
    <div
      className="flex items-center justify-between py-3 border-b border-foreground/[0.04] last:border-0"
    >
      <div>
        <p className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>
          {gate.name}
        </p>
        <p className="text-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
          {gate.state}
        </p>
      </div>
      <div className="text-right">
        <p className="text-xs font-mono tabular-nums font-semibold" style={{ color: "hsl(var(--brand))" }}>
          Usually closes {gate.closingTime}
        </p>
        <p className="text-[10px] font-mono tabular-nums" style={{ color: "hsl(var(--foreground))", opacity: 0.35 }}>
          {countdown} remaining
        </p>
      </div>
    </div>
  );
};

/* ═══ Main Component ═══ */
const TelemetryHub = () => {
  const [activeTab, setActiveTab] = useState<TabId>("passes");
  const reports = useRecentRoadReports();

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: EASE }}
      className="rounded-2xl border border-foreground/[0.06] overflow-hidden"
      style={{ background: "hsl(var(--card))" }}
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
                    ? "bg-card shadow-sm text-foreground"
                    : "text-foreground/45 hover:text-foreground/65"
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
            >
              <NotLiveNote>Typical seasonal conditions, not live. Check locally before you ride.</NotLiveNote>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PASSES.map((p) => (
                <div
                  key={p.name}
                  className="rounded-xl border border-foreground/[0.05] p-4 hover:border-foreground/[0.1] transition-colors"
                >
                  <div className="mb-2">
                    <h4 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {p.name}
                    </h4>
                    <span className="text-xs font-mono tabular-nums" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
                      {p.altitude}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
                    {p.note}
                  </p>
                </div>
              ))}
              </div>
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
              {/* Recent rider reports (real data) */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold tracking-wide uppercase inline-flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
                  <Radio className="h-3 w-3 text-brand" />
                  Recent rider reports
                </h4>
                {reports.isLoading ? (
                  <div className="h-16 rounded-xl bg-secondary/[0.03] animate-pulse" />
                ) : reports.isError ? (
                  <p className="text-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
                    Couldn't load road reports right now.
                  </p>
                ) : (reports.data ?? []).length === 0 ? (
                  <p className="text-xs" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
                    No recent reports.{" "}
                    <Link to="/community" className="font-semibold text-brand hover:underline">
                      Add one
                    </Link>{" "}
                    from the road to help other riders.
                  </p>
                ) : (
                  (reports.data ?? []).map((r) => (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3.5 ${SEVERITY_STYLE[r.severity] ?? "border-foreground/[0.06]"}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(var(--brand))" }} />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold mb-0.5" style={{ color: "hsl(var(--foreground))" }}>
                            {r.route_name} · {r.location}
                          </p>
                          {r.description && (
                            <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--foreground))", opacity: 0.55 }}>
                              {r.description}
                            </p>
                          )}
                          <span className="text-[10px] font-mono tabular-nums" style={{ color: "hsl(var(--foreground))", opacity: 0.35 }}>
                            {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Gate timings */}
              <div>
                <h4 className="text-xs font-semibold tracking-wide uppercase mb-2" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
                  Usual checkpoint closing times
                </h4>
                <NotLiveNote>Gate times can change. Confirm with the checkpoint or your host.</NotLiveNote>
                <div className="rounded-xl border border-foreground/[0.05] px-4">
                  {GATES.map((g) => (
                    <GateRow key={g.name} gate={g} />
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
              <div className="rounded-xl border border-foreground/[0.05] overflow-hidden">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-foreground/[0.05]" style={{ color: "hsl(var(--foreground))", opacity: 0.4 }}>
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
                        className="border-b border-foreground/[0.03] last:border-0 hover:bg-secondary/[0.015] transition-colors"
                      >
                        <td className="px-4 py-2.5 font-semibold whitespace-nowrap" style={{ color: "hsl(var(--foreground))" }}>
                          {s.state}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${PERMIT_BADGE_STYLES[s.permitType]}`}
                          >
                            {s.permitType}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 hidden sm:table-cell" style={{ color: "hsl(var(--foreground))", opacity: 0.5 }}>
                          {s.note}
                        </td>
                        <td className="px-4 py-2.5">
                          {s.portalUrl && (
                            <a
                              href={s.portalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg hover:bg-secondary/5 transition-colors"
                              title={`Official ${s.state} permit portal`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" style={{ color: "hsl(var(--brand))" }} />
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
