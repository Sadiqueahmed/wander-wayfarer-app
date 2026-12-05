/**
 * /permits (P4.3): which permits a trip needs, the rider's own permit
 * checklist, and the ILP check gates. Opens pre-filled from the planner
 * (`?states=arunachal-pradesh,nagaland`, plus `who=foreign`). Trip details
 * (`from`, `days`, `riders`) live in the URL too, so a shared link keeps them.
 */
import { lazy, Suspense, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LogIn } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader, Section } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import PermitWizard from "@/components/permits/PermitWizard";
import { TrackedPermitList } from "@/components/permits/PermitTracker";
import type { GateStateKey } from "@/components/northeast/IlpCheckGateMap";
import { readPermitStates, type Traveller } from "@/data/permits";
import { guideForState } from "@/data/stateGuides";
import { useAuth } from "@/hooks/useAuth";
import { usePermitTracker } from "@/hooks/usePermitTracker";
import { readTripDetails, type TripDetails } from "@/lib/permitFit";

const IlpCheckGateMap = lazy(() => import("@/components/northeast/IlpCheckGateMap"));

/** The states with check gates on the map, and the map's key for each. */
const GATE_KEY: Record<string, GateStateKey> = { "Arunachal Pradesh": "arunachal", Nagaland: "nagaland" };

const Permits = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const states = readPermitStates(params.get("states"));
  const traveller: Traveller = params.get("who") === "foreign" ? "foreign" : "indian";
  const trip = readTripDetails(params);
  const tracker = usePermitTracker(user?.id);
  // A card's "Where it's checked" wins over the picks until the picks change.
  const [gateFocus, setGateFocus] = useState<{ key: GateStateKey; picks: string } | null>(null);

  const pickedGate = states.map((s) => GATE_KEY[s]).find(Boolean);
  const picksKey = states.join(",");
  const gateState = gateFocus?.picks === picksKey ? gateFocus.key : pickedGate;
  // No map for a trip that crosses no check gate (Sikkim, Mizoram, Manipur only...).
  const showGates = states.length === 0 || !!pickedGate;

  // Permits for picked states live on their cards; the rest are listed below.
  const onCards = new Set(traveller === "indian" ? states : []);
  const otherTracked = tracker.permits.filter((p) => !onCards.has(p.state));

  const showGatesFor = (state: string) => {
    const key = GATE_KEY[state];
    if (key) setGateFocus({ key, picks: picksKey });
    document.getElementById("ilp-gates")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Keep the picks in the URL so the page can be shared or bookmarked.
  const update = (next: { states?: string[]; traveller?: Traveller; trip?: TripDetails }) => {
    const p = new URLSearchParams(params);
    const s = next.states ?? states;
    const t = next.traveller ?? traveller;
    const slugs = s.map((x) => guideForState(x)?.slug).filter(Boolean);
    if (slugs.length) p.set("states", slugs.join(","));
    else p.delete("states");
    if (t === "foreign") p.set("who", "foreign");
    else p.delete("who");
    if (next.trip) {
      for (const k of ["from", "days", "riders"] as const) {
        const v = next.trip[k];
        if (v === undefined || v === "") p.delete(k);
        else p.set(k, String(v));
      }
    }
    setParams(p, { replace: true, preventScrollReset: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Permits for Northeast India: which ILP, PAP or RAP your trip needs"
        description="Pick the states on your trip and see which permits you need, what they cost, what to have ready and where to apply, for Indian and foreign visitors."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Plan"
          title="Permits"
          description="Arunachal Pradesh, Nagaland, Mizoram and Manipur need an Inner Line Permit for Indian visitors, and parts of Sikkim need a permit too. Foreign nationals need more. Check what your trip needs, apply on the official portals, and keep track here."
        />

        <Section id="check" title="Which permits does my trip need?" width="narrow" className="scroll-mt-16 lg:scroll-mt-[4.5rem]">
          <PermitWizard
            states={states}
            traveller={traveller}
            trip={trip}
            onStatesChange={(s) => update({ states: s })}
            onTravellerChange={(t) => update({ traveller: t })}
            onTripChange={(t) => update({ trip: t })}
            userId={user?.id}
            tracker={tracker}
            onShowGates={showGatesFor}
          />
        </Section>

        {!user ? (
          <Section id="mine" title="My permits" tone="muted" width="narrow">
            <EmptyState
              compact
              icon={LogIn}
              title="Sign in to keep a checklist"
              description="Tick your permits off as you apply, and get a nudge before your trip."
              action={{ label: "Sign in", to: "/auth?redirect=%2Fpermits" }}
            />
          </Section>
        ) : (
          otherTracked.length > 0 && (
            <Section
              id="mine"
              title={onCards.size ? "Other permits you're tracking" : "Permits you're tracking"}
              description="We flag any that aren't sorted in the week before your trip, and any about to run out."
              tone="muted"
              width="narrow"
            >
              <TrackedPermitList permits={otherTracked} tracker={tracker} />
            </Section>
          )
        )}

        {showGates && (
          <Section
            id="ilp-gates"
            title="ILP check gates"
            description="Every Inner Line Permit check gate in Arunachal Pradesh and Nagaland, the towns each gate opens up and the offices that issue permits."
          >
            <Suspense fallback={<Skeleton className="h-[480px] w-full rounded-2xl" />}>
              <IlpCheckGateMap initialState={gateState} />
            </Suspense>
          </Section>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Permits;
