import { Link } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { Home, Route, Siren } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Section } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useActiveTrip, useFirstName } from "@/hooks/useHome";
import HomeHero from "@/components/home/HomeHero";
import TripTemplates from "@/components/home/TripTemplates";
import FeaturedPlaces from "@/components/home/FeaturedPlaces";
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
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{greeting()}</p>
            <h1 className="font-display text-3xl leading-tight text-foreground sm:text-4xl">
              {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
            </h1>
          </div>
          <nav aria-label="Quick links" className="flex flex-wrap gap-2">
            {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="space-y-8">
            <ActiveTripPanel trip={trip} isLoading={tripLoading} />
            {tripLoading ? <Skeleton className="h-32 rounded-2xl" /> : <RoadAlertsPanel trip={trip} />}
          </div>
          <div className="space-y-8">
            <NextFestivalPanel />
            <ClubActivityPanel userId={user.id} />
          </div>
        </div>
      </div>
      <TripTemplates />
    </>
  );
};

/* Guests: what TripWeave is, through real routes, festivals, places and hosts. */
const UpcomingFestivals = () => {
  const festivals = useUpcomingFestivals(4);
  if (festivals.length === 0) return null;
  return (
    <Section
      id="festivals"
      eyebrow="Festival calendar"
      title="Coming up in the Northeast"
      description="Plan the ride around a festival. Dates come from the organisers; we mark them when they aren't confirmed yet."
      link={{ to: "/cultures#cultural-map", label: "Festival map" }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {festivals.map((f) => (
          <FestivalRow key={f.id} festival={f} />
        ))}
      </div>
    </Section>
  );
};

const GuestHome = () => (
  <>
    <HomeHero />
    <TripTemplates />
    <FeaturedPlaces />
    <UpcomingFestivals />
    <FeaturedStays />
    <CommunityTeaser />
  </>
);

const Index = () => {
  const { user, loading } = useAuth();
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <SEO
        title="TripWeave — Northeast India by road"
        description="Plan road trips across Northeast India: real routes, permits, festivals, local homestays and a community of riders. Works offline on remote roads."
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "TripWeave",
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
