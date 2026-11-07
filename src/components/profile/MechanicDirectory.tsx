/**
 * MechanicDirectory.tsx — Emergency mechanic & recovery contacts.
 *
 * The old list of 53 contacts was unverified placeholder data, so it was removed (P1.1).
 * Verified, crowd-added help points (mechanics, puncture shops, towing) arrive in P7.3.
 * Until then this shows the one number that always works: 112.
 */
import { ShieldAlert, Wrench } from "lucide-react";
import { EmptyState } from "@/components/design";

export const MechanicDirectory = () => (
  <div className="space-y-6">
    <div className="p-4 sm:p-5 rounded-2xl bg-brand/10 border border-brand/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-brand/20 flex items-center justify-center shrink-0">
          <Wrench className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-foreground">Emergency Recovery & Mechanics</h3>
          <p className="text-xs text-muted-foreground">In an emergency on the road, call 112 first.</p>
        </div>
      </div>

      <a
        href="tel:112"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-danger hover:bg-danger text-danger-foreground font-mono text-xs font-bold shrink-0 shadow-sm transition-all"
      >
        <ShieldAlert className="h-3.5 w-3.5" />
        Emergency Police / Ambulance: 112
      </a>
    </div>

    <EmptyState
      icon={Wrench}
      title="No verified mechanics listed yet"
      description="We only list mechanics, puncture shops and towing services whose numbers have been checked. Verified contacts from riders and locals are on the way."
    />
  </div>
);

export default MechanicDirectory;
