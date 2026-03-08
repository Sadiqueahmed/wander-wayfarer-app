/**
 * PermitGate — Modular component for state-specific travel permit requirements.
 * Currently supports: Arunachal Pradesh (ILP), Nagaland (ILP), Mizoram (ILP).
 * Designed for easy extension: add new states by adding entries to PERMIT_DATA.
 */
import { useState } from "react";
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

export const PERMIT_DATA: Record<string, PermitInfo> = {
  "Arunachal Pradesh": {
    state: "Arunachal Pradesh",
    permitType: "Inner Line Permit (ILP)",
    issuedBy: "Government of Arunachal Pradesh",
    validFor: "15 days (extendable)",
    requirements: [
      "Valid Indian passport or Aadhaar card",
      "2 passport-size photographs",
      "Completed ILP application form",
      "Address proof (voter ID, driving license)",
      "Purpose of visit declaration",
    ],
    officialLink: "https://arunachal.nic.in/ilp/",
    processingTime: "1–3 working days (online), same day (in-person)",
    cost: "₹100 for online / ₹50 in-person",
    notes: [
      "Foreign nationals require a Protected Area Permit (PAP) in addition to ILP.",
      "Permit must be carried at all times and shown at checkpoints.",
      "Sela Pass, Tawang & Ziro Valley require valid ILP.",
    ],
  },
  "Nagaland": {
    state: "Nagaland",
    permitType: "Inner Line Permit (ILP)",
    issuedBy: "Government of Nagaland",
    validFor: "30 days (extendable up to 6 months)",
    requirements: [
      "Valid government-issued photo ID",
      "2 passport-size photographs",
      "Completed ILP application form",
      "Residential proof",
    ],
    officialLink: "https://nagaland.gov.in/ilp",
    processingTime: "Same day (online), immediate (in-person at border)",
    cost: "₹50 per person",
    notes: [
      "Hornbill Festival season (Dec 1–10) sees high ILP demand — apply in advance.",
      "ILP is required for all non-Nagaland Indian residents.",
      "Available at Nagaland House offices in major cities.",
    ],
  },
  "Mizoram": {
    state: "Mizoram",
    permitType: "Inner Line Permit (ILP)",
    issuedBy: "Government of Mizoram",
    validFor: "15 days (extendable)",
    requirements: [
      "Valid government-issued photo ID",
      "1 passport-size photograph",
      "Completed ILP application form",
    ],
    officialLink: "https://dcaizawl.nic.in/ilp",
    processingTime: "1–2 working days",
    cost: "₹40 per person",
    notes: [
      "ILP can be obtained at Silchar, Guwahati, or Aizawl airport.",
      "Required for all visits including Aizawl city.",
    ],
  },
  "Manipur": {
    state: "Manipur",
    permitType: "Inner Line Permit (ILP)",
    issuedBy: "Government of Manipur",
    validFor: "15 days (extendable)",
    requirements: [
      "Valid government-issued photo ID (Aadhaar / Voter ID)",
      "2 passport-size photographs",
      "Completed ILP application form",
      "Purpose of visit declaration",
    ],
    officialLink: "https://manipur.gov.in/ilp",
    processingTime: "1–2 working days (online), same day (in-person at Imphal airport)",
    cost: "₹50 per person",
    notes: [
      "ILP is mandatory for all non-Manipuri Indian nationals since January 2020.",
      "Available at Manipur Bhawan offices in Delhi, Kolkata, and Guwahati.",
      "Sangai Festival season (Nov) sees high demand — apply in advance.",
    ],
  },
  "Sikkim": {
    state: "Sikkim",
    permitType: "Inner Line Permit / Protected Area Permit",
    issuedBy: "Government of Sikkim",
    validFor: "15 days (extendable up to 60 days)",
    requirements: [
      "Valid government-issued photo ID",
      "2 passport-size photographs",
      "Completed permit application form",
      "Hotel booking confirmation (for restricted areas)",
    ],
    officialLink: "https://www.sikkimtourism.gov.in/Public/TravellerServices/permit",
    processingTime: "Same day (at Rangpo / Melli checkpoints or online)",
    cost: "Free for basic ILP / ₹200 for restricted areas",
    notes: [
      "Basic ILP is available free at Rangpo, Melli, and Jorethang checkpoints.",
      "North Sikkim (Gurudongmar, Yumthang) and Nathula Pass require a separate Protected Area Permit via registered tour operator.",
      "Foreign nationals need a Restricted Area Permit (RAP) for most of Sikkim.",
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
              ⚠️ Inner Line Permit (ILP) Required
            </p>
            <p className="text-xs text-muted-foreground mb-3">
              Your route passes through restricted states. Indian nationals require an ILP before entering.
            </p>
            <div className="flex flex-wrap gap-2">
              {detectedStates.map((state) => (
                <button
                  key={state}
                  onClick={() => setOpenState(state)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-permit-alert text-permit-foreground hover:opacity-90 transition-opacity"
                >
                  <FileText className="h-3 w-3" />
                  {state} ILP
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
                    Apply for {currentPermit.state} ILP Online
                  </a>
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PermitGate;
