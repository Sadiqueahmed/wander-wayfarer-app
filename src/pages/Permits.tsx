/**
 * /permits — interim home (P3.1) for the permit tools that lived on
 * /northeast: the inter-state checkpoint tracker and the ILP check-gate map.
 * P4.3 rebuilds this page as the ILP/RAP/PAP wizard.
 */
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader, Section } from "@/components/design";
import CheckpointTracker from "@/components/northeast/CheckpointTracker";
import { Skeleton } from "@/components/ui/skeleton";

const IlpCheckGateMap = lazy(() => import("@/components/northeast/IlpCheckGateMap"));

const Permits = () => (
  <div className="min-h-screen bg-background">
    <SEO
      title="Permits for Northeast India — ILP check gates and border checkpoints"
      description="Where Inner Line Permits are checked in Arunachal Pradesh and Nagaland, which offices issue them, and what to carry at inter-state checkpoints."
    />
    <Header />
    <div className="pt-16 lg:pt-[4.5rem]">
      <PageHeader
        eyebrow="Plan"
        title="Permits and check gates"
        description={
          <>
            Arunachal Pradesh, Nagaland, Mizoram and Manipur need an Inner Line Permit for Indian visitors. Find the gate on
            your route and what to carry. Planning a route? The <Link to="/plan" className="text-primary underline underline-offset-2">trip planner</Link> flags
            permit states as you add stops.
          </>
        }
      />

      <Section id="ilp-gates" title="ILP check gates" description="Every Inner Line Permit check gate in Arunachal Pradesh and Nagaland, the towns each gate opens up and the offices that issue permits." tone="muted">
        <Suspense fallback={<Skeleton className="h-[480px] w-full rounded-2xl" />}>
          <IlpCheckGateMap />
        </Suspense>
      </Section>

      <div id="checkpoints">
        <CheckpointTracker />
      </div>
    </div>
    <Footer />
  </div>
);

export default Permits;
