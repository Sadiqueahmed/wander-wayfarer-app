/**
 * "Back to your trip" (Plan never forgets, 2026-12-21): shown on a page the
 * rider opened from Plan, so the way back is one tap and lands on the same
 * trip, as it was. Nothing shows when the page was opened any other way.
 */
import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { historyIndex } from "@/lib/native/backButton";
import { backToTripOf } from "@/lib/planner/backToTrip";

/** `inline`: inside a section that has its own page padding (Permits' checker, where the permit link lands). */
const BackToTripBar = ({ inline = false }: { inline?: boolean }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const backTo = backToTripOf(location.state);
  if (!backTo) return null;

  // Back in history when Plan is the page before (keeps history tidy); else open it.
  const goBack = () => (historyIndex() > 0 ? navigate(-1) : navigate(backTo, { replace: true }));

  return (
    <div className={inline ? "pb-3" : "mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6"} data-testid="back-to-trip">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card pl-3 pr-4 text-sm font-semibold text-foreground hover:border-foreground/30 active:bg-muted"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to your trip
      </button>
    </div>
  );
};

export default BackToTripBar;
