import { isNative, publicOrigin } from "@/lib/native/platform";
import { Link } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { ArrowRight, Home, Route, Siren } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { ScrollItem, ScrollRow, Section } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useActiveTrip, useFirstName } from "@/hooks/useHome";
import HomeHero from "@/components/home/HomeHero";
import { NermSlot } from "@/components/nerm/NermBanner";
import TripTemplates from "@/components/home/TripTemplates";
import FeaturedPlaces from "@/components/home/FeaturedPlaces";
import ForYouRow from "@/components/home/ForYouRow";
import CafeRidesRow from "@/components/home/CafeRidesRow";
import FeaturedStays from "@/components/home/FeaturedStays";
import CommunityTeaser from "@/components/home/CommunityTeaser";
import { FestivalRow } from "@/components/home/Festivals";
import { useUpcomingFestivals } from "@/hooks/useNortheastEvents";
import { ActiveTripPanel, ClubActivityPanel, NextFestivalPanel, RoadAlertsPanel } from "@/components/home/SignedInCards";

const greeting = () => {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const QUICK_LINKS = [
  { to: "/plan", label: "Plan a trip", icon: Route },
  { to: "/road", label: "Road & SOS", icon: Siren },
  { to: "/stays", label: "Find a stay", icon: Home },
];

/* Signed in: what matters for the next ride. */
const SignedInHome = ({ user }: { user: User }) => {
  const { data: firstName } = useFirstName(user.id);
  const { data: trip, isLoading: tripLoading } = useActiveTrip(user.id);

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-24 sm:px-6 lg:pt-28">
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{greeting()}</p>
            <h1 className="font-display text-2xl leading-tight text-foreground sm:text-4xl">
              {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
            </h1>
          </div>
          {/* Phones: three equal tiles (icon over label) so no link wraps onto a line of its own. */}
          <nav aria-label="Quick links" className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
            {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="flex h-16 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card px-1 text-center text-sm font-medium text-foreground transition-colors hover:bg-muted sm:inline-flex sm:h-10 sm:flex-row sm:gap-1.5 sm:px-3"
              >
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <NermSlot className="mb-6 sm:mb-8" />
        <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="space-y-6 sm:space-y-8">
            <ActiveTripPanel trip={trip} isLoading={tripLoading} />
            {tripLoading ? <Skeleton className="h-32 rounded-2xl" /> : <RoadAlertsPanel trip={trip} />}
          </div>
          <div className="space-y-6 sm:space-y-8">
            <NextFestivalPanel />
            <ClubActivityPanel userId={user.id} />
          </div>
        </div>
      </div>
      <ForYouRow />
      <CafeRidesRow />
      <TripTemplates />
    </>
  );
};

/* Guests: what Ridgeloom is, through real routes, festivals, places and hosts. */
const UpcomingFestivals = () => {
  const festivals = useUpcomingFestivals(4);
  if (festivals.length === 0) return null;
  return (
    <Section
      id="festivals"
      eyebrow="Festival calendar"
      title="Coming up in the Northeast"
      description="Plan the ride around a festival. Dates come from the organisers; we mark them when they aren't confirmed yet."
      link={{ to: "/festivals", label: "Full calendar" }}
      compactHeader
    >
      <ScrollRow label="Upcoming festivals" className="sm:grid-cols-2">
        {festivals.map((f) => (
          <ScrollItem key={f.id}>
            <FestivalRow festival={f} />
          </ScrollItem>
        ))}
      </ScrollRow>
    </Section>
  );
};

/* In the app (P11.7), guests get a short intro instead of the website's marketing hero. */
const AppGuestIntro = () => (
  <div className="mx-auto w-full max-w-6xl px-4 pb-2 pt-[4.5rem]">
    <p className="text-sm text-muted-foreground">{greeting()}</p>
    <h1 className="font-display text-2xl leading-tight text-foreground">Ride the Northeast</h1>
    <nav aria-label="Quick links" className="mt-3 grid grid-cols-3 gap-2">
      {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-h-[4.5rem] flex-col items-start justify-between gap-2 rounded-2xl border border-border bg-card p-3 text-sm font-semibold text-foreground active:bg-muted"
        >
          <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
    <Link
      to="/auth?redirect=%2F"
      className="mt-3 flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3 text-secondary-foreground active:opacity-90"
    >
      <span className="flex-1">
        <span className="block font-semibold">Sign in to ride together</span>
        <span className="block text-sm opacity-80">Save trips, share your ride and send SOS to your group.</span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
    </Link>
  </div>
);

const GuestHome = () => (
  <>
    {isNative() ? <AppGuestIntro /> : <HomeHero />}
    <NermSlot className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10" />
    <TripTemplates />
    {/* "Good in {Month}" when enough places are in season; the featured places otherwise. */}
    <ForYouRow tone="muted" fallback={<FeaturedPlaces />} />
    <CafeRidesRow />
    <UpcomingFestivals />
    <FeaturedStays />
    <CommunityTeaser />
  </>
);

const Index = () => {
  const { user, loading } = useAuth();
  const origin = publicOrigin();

  return (
    <>
      <SEO
        title="Ridgeloom — Northeast India by road"
        description="Plan road trips across Northeast India: real routes, permits, festivals, local homestays and a community of riders. Works offline on remote roads."
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Ridgeloom",
          url: origin,
          description: "Road-trip planner and community for Northeast India: routes, permits, festivals and local homestays.",
        }}
      />
      <div className="min-h-screen bg-background">
        <Header />
        {loading ? (
          <div className="mx-auto max-w-6xl space-y-4 px-4 pt-28 sm:px-6" aria-busy="true" aria-label="Loading">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        ) : user ? (
          <SignedInHome user={user} />
        ) : (
          <GuestHome />
        )}
        <Footer />
      </div>
    </>
  );
};

export default Index;
