/**
 * /road — "On the road". A first, honest hub for the safety tools that
 * already exist (P2.3), plus the pit-stop map from the old /northeast page (P3.1). P7.1 turns it into the full hub with SOS in two
 * taps, live conditions and help points. Always free.
 */
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CloudOff, FileCheck, Phone, ShieldAlert } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader, Section } from "@/components/design";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import MechanicDirectory from "@/components/profile/MechanicDirectory";
import PitStopLayer from "@/components/northeast/PitStopLayer";
import { Skeleton } from "@/components/ui/skeleton";

const RoadWatchDashboard = lazy(() => import("@/components/northeast/RoadWatchDashboard"));

const EMERGENCY = [
  { label: "All emergencies", number: "112" },
  { label: "Ambulance", number: "108" },
  { label: "Women's helpline", number: "1091" },
  { label: "Highway emergency (NHAI)", number: "1033" },
];

const LINKS = [
  {
    to: "/offline",
    icon: CloudOff,
    title: "Offline trips",
    description: "Save your itinerary for stretches with no signal.",
  },
  {
    to: "/permits#ilp-gates",
    icon: FileCheck,
    title: "Permit check gates",
    description: "Where Inner Line Permits are checked on the way in.",
  },
];

const Road = () => (
  <div className="min-h-screen bg-background">
    <SEO
      title="On the road — Northeast India road conditions and help"
      description="Road conditions, emergency numbers and incident reports for riders and road travellers in Northeast India. Always free."
    />
    <Header />
    <div className="pt-16 lg:pt-[4.5rem]">
      <PageHeader
        eyebrow="On the road"
        title="Ride safe in the Northeast"
        description="Road conditions, emergency numbers and a way to warn other travellers. Safety tools are always free."
      />

      <Section id="emergency" title="Emergency numbers" tone="muted">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {EMERGENCY.map(({ label, number }) => (
            <li key={number}>
              <a
                href={`tel:${number}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-[var(--shadow-md)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger/10 text-danger">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-lg font-semibold tabular-nums text-foreground">{number}</span>
                  <span className="block text-xs text-muted-foreground">{label}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="report"
        title="Report a problem on the road"
        description="Landslide, closed road, accident or a rider who needs help. Your report alerts travellers nearby."
      >
        <IncidentReporter buttonClassName="h-12 px-6" label="Report a road issue" />
      </Section>

      <Section id="conditions" title="Road conditions" tone="muted">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
          <RoadWatchDashboard />
        </Suspense>
      </Section>

      <Section id="help" title="Mechanics and recovery">
        <MechanicDirectory />
      </Section>

      {/* Moved from /northeast in P3.1. */}
      <div id="pit-stops">
        <PitStopLayer />
      </div>

      <Section id="tools" title="Before you ride" tone="muted">
        <div className="grid gap-3 sm:grid-cols-2">
          {LINKS.map(({ to, icon: Icon, title, description }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-[var(--shadow-md)]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">{title}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ))}
        </div>
        <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          In any emergency, call 112 first. It works on any network, even without a SIM.
        </p>
      </Section>
    </div>
    <Footer />
  </div>
);

export default Road;
