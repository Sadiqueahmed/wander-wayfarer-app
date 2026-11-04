import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { useAuth } from "@/hooks/useAuth";

/* ─── Guest Discovery Portal ─── */
import GuestHero from "@/components/home/GuestHero";
import SeasonalShowcase from "@/components/home/SeasonalShowcase";
import TravelManifesto from "@/components/home/TravelManifesto";
import CommunityStories from "@/components/home/CommunityStories";
import Newsletter from "@/components/Newsletter";

/* ─── Signed-In Traveler Command Center ─── */
import FestivalSpotlight from "@/components/home/FestivalSpotlight";
import ExpeditionAnchor from "@/components/home/ExpeditionAnchor";
import TelemetryHub from "@/components/home/TelemetryHub";
import QuickActions from "@/components/home/QuickActions";
import SavedExpeditions from "@/components/home/SavedExpeditions";

/* ════════════════════════════════════════════════
   Signed-In Traveler Command Center
   ════════════════════════════════════════════════ */
const SignedInHome = () => {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="min-h-screen" style={{ background: "#FAF7F2" }}>
      <Header />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8 max-w-5xl">
        {/* 1. Festival Partner Spotlight (single clean banner) */}
        <FestivalSpotlight />

        {/* 2. Expedition Anchor — Welcome back + active trip */}
        <ExpeditionAnchor user={user} />

        {/* 3. Segmented Telemetry Hub (3-pill) */}
        <TelemetryHub />

        {/* 4. Quick Action Launchers */}
        <QuickActions />

        {/* 5. Recent Saved Expeditions Deck */}
        <SavedExpeditions userId={user.id} />
      </main>

      <Footer />
    </div>
  );
};

/* ════════════════════════════════════════════════
   Elevated Guest Discovery Portal
   ════════════════════════════════════════════════ */
const GuestHome = () => (
  <div className="min-h-screen" style={{ background: "#FAF7F2" }}>
    <Header />

    {/* 1. Adventure Biker Hero — Full-bleed Himalayan motorcycle photography */}
    <GuestHero />

    {/* 2. Northeast 8-State Circuit & Seasonal Wonders Showcase */}
    <SeasonalShowcase />

    {/* 3. Biker & Overland Travel Manifesto */}
    <TravelManifesto />

    {/* 4. Curated Trust & Community Stories */}
    <CommunityStories />

    {/* 5. Newsletter */}
    <Newsletter />

    <Footer />
  </div>
);

/* ════════════════════════════════════════════════
   Dual-State Index — reads auth state
   ════════════════════════════════════════════════ */
const Index = () => {
  const { isAuthenticated, loading } = useAuth();

  return (
    <>
      <SEO
        title="TripWeave — Northeast India Travel Planner"
        description="Plan, navigate, and survive your Northeast India road trip — even offline. AI itineraries, permits, weather, and survival PDFs for high-altitude regions."
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "TripWeave",
          url: typeof window !== "undefined" ? window.location.origin : "",
          description:
            "AI-powered Northeast India travel planner with offline survival mode, permits, and biker-friendly routes.",
          potentialAction: {
            "@type": "SearchAction",
            target: `${typeof window !== "undefined" ? window.location.origin : ""}/destinations?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        }}
      />

      {/* Render personal command center if signed in, guest portal if signed out */}
      {loading ? (
        <div
          className="min-h-screen flex items-center justify-center"
          style={{ background: "#FAF7F2" }}
        >
          <div className="flex flex-col items-center gap-3">
            <div
              className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "#D97706", borderTopColor: "transparent" }}
            />
            <p className="text-sm" style={{ color: "#14120F", opacity: 0.4 }}>
              Loading TripWeave…
            </p>
          </div>
        </div>
      ) : isAuthenticated ? (
        <SignedInHome />
      ) : (
        <GuestHome />
      )}
    </>
  );
};

export default Index;