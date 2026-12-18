/**
 * /road — "On the road" (P7.1), the riders' safety hub. Always free.
 *
 * SOS is reachable in two taps from anywhere: the header's SOS button opens
 * the same panel this page shows first. Then: riders who need help right now,
 * reporting a road problem, road conditions (P7.2: live rider reports, official
 * notices, typical conditions), mechanics, pit stops and pre-ride tools.
 * Help points (P7.3) are rider-added mechanics, fuel, ATMs and hospitals.
 * Fuel, cash and signal (P7.4): the nearest fuel and ATMs, and carrier coverage.
 * Ride Mode (P7.5) is linked from the top: /road/ride.
 */
import { NermSlot } from "@/components/nerm/NermBanner";
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CloudOff, FileCheck, Gauge, ShieldAlert } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader, Section } from "@/components/design";
import SosPanel from "@/components/road/SosPanel";
import HelpNearby from "@/components/road/HelpNearby";
import IncidentReporter from "@/components/northeast/IncidentReporter";
import HelpPoints from "@/components/road/HelpPoints";
import PitStopLayer from "@/components/northeast/PitStopLayer";
import { Skeleton } from "@/components/ui/skeleton";
import { isNative } from "@/lib/native/platform";

const RoadConditions = lazy(() => import("@/components/road/RoadConditions"));
const FuelCashSignal = lazy(() => import("@/components/road/FuelCashSignal"));

/** In-page shortcuts, in page order. */
// No "SOS" chip: the red SOS button sits in the header on every page, and
// "Get help now" is the first section anyway (R1.31d).
const JUMPS = [
  { id: "help-nearby", label: "Riders who need help" },
  { id: "report", label: "Report a problem" },
  { id: "conditions", label: "Road conditions" },
  { id: "fuel-cash", label: "Fuel, cash & signal" },
  { id: "help", label: "Mechanics, fuel & ATMs" },
  { id: "pit-stops", label: "Pit stops" },
  { id: "tools", label: "Before you ride" },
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
      title="On the road — SOS, road conditions and help in Northeast India"
      description="Send an SOS to riders nearby, call emergency numbers, report road problems and check conditions across Northeast India. Always free."
    />
    <Header />
    {/* ride-size: 48 px controls on phones, used on a moving bike (docs/sizing.md) */}
    <div className="ride-size pt-16 lg:pt-[4.5rem]">
      <NermSlot compact className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6" />
      <PageHeader
        eyebrow="On the road"
        title="Ride safe in the Northeast"
        description="Get help fast, help other riders, and warn travellers about the road ahead. Safety tools are always free."
      >
        {/* One row that scrolls sideways on phones; the right edge fades so riders see there's more (R1.31d). */}
        <nav
          aria-label="On this page"
          className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4 pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] sm:mx-0 sm:px-0 sm:[mask-image:none]"
        >
          <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {JUMPS.map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-flex min-h-12 items-center whitespace-nowrap rounded-full desk:min-h-9 border border-border bg-card px-3.5 text-sm text-foreground hover:border-primary/40"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          to="/road/ride"
          className="mt-4 flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 transition-colors hover:border-primary/60"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Gauge className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">Start Ride Mode</span>
            <span className="block text-sm text-muted-foreground">
              Big buttons for the handlebar: next fuel, ATM and signal ahead, with SOS one tap away. Works offline for saved trips.
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        </Link>
      </PageHeader>

      <Section
        id="sos"
        title="Get help now"
        description={`Alert riders nearby with your exact location, call emergency services, or text someone where you are. ${
          isNative() ? "From any screen, press and hold the Ride tab to open this." : "You can also open this from the red SOS button at the top of any page."
        }`}
        tone="muted"
        width="narrow"
      >
        <div className="rounded-2xl border border-border bg-background p-4 sm:p-6">
          <SosPanel />
        </div>
      </Section>

      <Section
        id="help-nearby"
        title="Riders who need help"
        description="Live SOS alerts from other riders. If you're close, you can respond and chat with them."
      >
        <HelpNearby />
      </Section>

      <Section
        id="report"
        title="Report a problem on the road"
        description="Landslide, closed road, thick fog or road work. Your report shows under Road conditions for every rider, until it expires or riders mark it cleared."
        tone="muted"
      >
        <IncidentReporter buttonClassName="h-12 px-6" label="Report a road issue" />
      </Section>

      <Section
        id="conditions"
        title="Road conditions"
        description="Live reports from riders first, then official notices, then what the main highways are usually like."
      >
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
          <RoadConditions />
        </Suspense>
      </Section>

      <Section
        id="fuel-cash"
        title="Fuel, cash and signal"
        description="The nearest fuel stations and ATMs, whether riders found fuel or cash there today, and which network works where."
        tone="muted"
      >
        <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
          <FuelCashSignal />
        </Suspense>
      </Section>

      <Section
        id="help"
        title="Mechanics, fuel, ATMs and hospitals"
        description="Help points riders have used and added, plus hospitals and repair shops from OpenStreetMap near you."
      >
        <HelpPoints />
      </Section>

      {/* Moved from /northeast in P3.1. */}
      <Section
        id="pit-stops"
        title="Chai & Maggi pit stops"
        description="The best part of a Northeast ride is the roadside stalls. Pin your favourites and check how busy they are right now."
      >
        <PitStopLayer />
      </Section>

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
