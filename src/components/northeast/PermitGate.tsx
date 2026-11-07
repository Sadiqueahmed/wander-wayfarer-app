/**
 * PermitGate — Modular component for state-specific travel permit requirements.
 * Covers Arunachal Pradesh, Nagaland, Mizoram, Manipur (ILP) and Sikkim (restricted areas).
 * Designed for easy extension: add new states by adding entries to PERMIT_DATA.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { guideForState, stateGuidePath } from "@/data/stateGuides";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ShieldAlert, ExternalLink, CheckCircle2, FileText, Clock, Info } from "lucide-react";

// ─── Permit registry (add new states here) ───────────────────────────────────
export interface PermitInfo {
  state: string;
  permitType: string;
  issuedBy: string;
  validFor: string;
  requirements: string[];
  officialLink: string;
  processingTime: string;
  cost: string;
  notes: string[];
}

// Checked against the official portals on 2026-11-08; the state guides
// (src/data/stateGuides.ts, /explore/state/:slug) carry the sources.
export const PERMIT_DATA: Record<string, PermitInfo> = {
  "Arunachal Pradesh": {
    state: "Arunachal Pradesh",
    permitType: "Inner Line Permit (Tourist eILP)",
    issuedBy: "Government of Arunachal Pradesh",
    validFor: "Up to 14 days (provisional eILP up to 30 days)",
    requirements: [
      "Recent colour photo (35 × 45 mm)",
      "ID scan: Aadhaar, passport, voter ID, driving licence or ration card",
      "Mobile number for registration",
    ],
    officialLink: "https://eilp.arunachal.gov.in/",
    processingTime: "Online",
    cost: "₹300 (up to 3 days) / ₹500 (4–14 days)",
    notes: [
      "Children under 14 don't need their own eILP but must travel with an adult.",
      "The fee isn't refunded once paid.",
      "Foreign nationals need a Protected Area Permit (PAP) through e-FRRO instead.",
      "Carry the permit with photo ID; it's checked at the entry gates.",
    ],
  },
  "Nagaland": {
    state: "Nagaland",
    permitType: "Inner Line Permit (ILP)",
    issuedBy: "Government of Nagaland",
    validFor: "30 days",
    requirements: ["Valid government-issued photo ID", "Recent photo", "Mobile number for registration"],
    officialLink: "https://ilp.nagaland.gov.in/",
    processingTime: "Online, often the same day",
    cost: "₹200 per person (domestic tourist)",
    notes: [
      "Also required in Dimapur, Chumoukedima and Niuland.",
      "Hornbill Festival week (1–10 December) brings a rush of applications. Apply early.",
      "Foreign tourists pay ₹500 and also need a Protected Area Permit.",
    ],
  },
  "Mizoram": {
    state: "Mizoram",
    permitType: "Inner Line Pass (Temporary ILP)",
    issuedBy: "Government of Mizoram",
    validFor: "Up to 15 days",
    requirements: ["Valid government-issued photo ID", "Recent photo"],
    officialLink: "https://ilp.mizoram.gov.in/",
    processingTime: "Online, or on arrival at Lengpui Airport",
    cost: "Shown when you apply",
    notes: [
      "Passes aren't issued at road check gates. Arriving by road via Vairengte or Bairabi, apply at the sub-divisional office or online first.",
      "Mizoram's Liaison Officers in Guwahati, Silchar, Shillong, Kolkata and New Delhi also issue it.",
    ],
  },
  "Manipur": {
    state: "Manipur",
    permitType: "Inner Line Permit (Temporary Permit)",
    issuedBy: "Government of Manipur",
    validFor: "Up to 30 days",
    requirements: ["Valid government-issued photo ID (Aadhaar gives the fastest approval)", "Mobile number for OTP"],
    officialLink: "https://manipurilponline.mn.gov.in/",
    processingTime: "Online",
    cost: "Shown when you apply",
    notes: [
      "The Temporary Permit can't be renewed.",
      "The UK government advises against all but essential travel to Manipur. Check the situation before you go.",
    ],
  },
  "Sikkim": {
    state: "Sikkim",
    permitType: "Protected-area permit (restricted areas only)",
    issuedBy: "Government of Sikkim, through registered tour operators",
    validFor: "Varies by area",
    requirements: ["Photo ID with your address", "Passport-size photos", "A Sikkim-registered tour operator to file it"],
    officialLink: "https://www.sikkimtourism.gov.in/",
    processingTime: "Apply at least a day ahead",
    cost: "Varies; changing in late 2026",
    notes: [
      "No permit is needed to enter Sikkim or for Gangtok, Pelling and most of the south and west.",
      "Tsomgo Lake, Nathu La, Zuluk and all of North Sikkim need a permit.",
      "Foreign nationals need a Restricted Area Permit (RAP) for Sikkim.",
    ],
  },
};

// ─── Helper: detect permit states from destination names ─────────────────────
export const detectPermitStates = (destinationNames: string[]): string[] => {
  const permitStates = Object.keys(PERMIT_DATA);
  const detected = new Set<string>();
  destinationNames.forEach((name) => {
    permitStates.forEach((state) => {
      if (name.toLowerCase().includes(state.toLowerCase())) {
        detected.add(state);
      }
    });
  });
  return Array.from(detected);
};

// ─── Component ────────────────────────────────────────────────────────────────
interface PermitGateProps {
  detectedStates: string[];
  compact?: boolean;
}

const PermitGate = ({ detectedStates, compact = false }: PermitGateProps) => {
  const [openState, setOpenState] = useState<string | null>(null);

  if (detectedStates.length === 0) return null;

  const currentPermit = openState ? PERMIT_DATA[openState] : null;

  return (
    <>
      {/* Permit Alert Banner */}
      <div className="rounded-xl border-2 border-permit-alert bg-permit-alert/10 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-permit-alert mt-0.5 flex-shrink-0 permit-pulse" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground mb-2">
              Permits needed on this route
            </p>
            <p className="text-xs text-muted-foreground mb-3">
              Your route enters states or areas that need a permit. Sort them out before you set off.
            </p>
            <div className="flex flex-wrap gap-2">
              {detectedStates.map((state) => (
                <button
                  key={state}
                  onClick={() => setOpenState(state)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-permit-alert text-permit-foreground hover:opacity-90 transition-opacity"
                >
                  <FileText className="h-3 w-3" />
                  {state} permit
                  <ExternalLink className="h-3 w-3" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Permit Detail Modal */}
      <Dialog open={!!openState} onOpenChange={() => setOpenState(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {currentPermit && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 mb-1">
                  <ShieldAlert className="h-5 w-5 text-permit-alert" />
                  <DialogTitle>{currentPermit.permitType}</DialogTitle>
                </div>
                <p className="text-sm text-muted-foreground">
                  Required for: <span className="font-medium text-foreground">{currentPermit.state}</span>
                </p>
              </DialogHeader>

              <div className="space-y-4 mt-2">
                {/* Quick stats */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-muted p-3 text-center">
                    <Clock className="h-4 w-4 mx-auto mb-1 text-river" />
                    <p className="text-xs text-muted-foreground">Processing</p>
                    <p className="text-xs font-semibold">{currentPermit.processingTime.split("(")[0].trim()}</p>
                  </div>
                  <div className="rounded-lg bg-muted p-3 text-center">
                    <CheckCircle2 className="h-4 w-4 mx-auto mb-1 text-safe" />
                    <p className="text-xs text-muted-foreground">Valid For</p>
                    <p className="text-xs font-semibold">{currentPermit.validFor}</p>
                  </div>
                  <div className="rounded-lg bg-muted p-3 text-center">
                    <FileText className="h-4 w-4 mx-auto mb-1 text-primary" />
                    <p className="text-xs text-muted-foreground">Fee</p>
                    <p className="text-xs font-semibold">{currentPermit.cost}</p>
                  </div>
                </div>

                {/* Requirements */}
                <div>
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-safe" />
                    Documents Required
                  </h4>
                  <ul className="space-y-1.5">
                    {currentPermit.requirements.map((req, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="w-5 h-5 rounded-full bg-safe/10 text-safe flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        {req}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Notes */}
                <div className="rounded-lg bg-river/5 border border-river/20 p-3">
                  <h4 className="text-xs font-semibold mb-2 flex items-center gap-1.5 text-river">
                    <Info className="h-3.5 w-3.5" />
                    Important Notes
                  </h4>
                  <ul className="space-y-1">
                    {currentPermit.notes.map((note, i) => (
                      <li key={i} className="text-xs text-muted-foreground">
                        • {note}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Issued by */}
                <p className="text-xs text-muted-foreground">
                  Issued by: <span className="font-medium">{currentPermit.issuedBy}</span>
                </p>

                {/* CTA */}
                <Button
                  className="w-full bg-forest text-forest-foreground hover:opacity-90"
                  asChild
                >
                  <a href={currentPermit.officialLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Official {currentPermit.state} permit site
                  </a>
                </Button>
                {guideForState(currentPermit.state) && (
                  <Link
                    to={`${stateGuidePath(guideForState(currentPermit.state)!)}#permits`}
                    className="block text-center text-sm font-medium text-primary hover:underline"
                  >
                    Full {currentPermit.state} guide, with sources
                  </Link>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PermitGate;
