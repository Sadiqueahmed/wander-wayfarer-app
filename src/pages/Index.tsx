import Header from "@/components/Header";
import Hero from "@/components/Hero";
import TrustBanner from "@/components/TrustBanner";
import HowItWorks from "@/components/HowItWorks";
import FeaturedDestinations from "@/components/FeaturedDestinations";
import BookingHub from "@/components/BookingHub";
import Features from "@/components/Features";
import Testimonials from "@/components/Testimonials";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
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
      {/* Navigation */}
      <Header />
      
      {/* 1. Hero - First impression with trip search */}
      <Hero />
      
      {/* 2. Trust Banner - Quick social proof */}
      <TrustBanner className="my-0" />
      
      {/* 3. How It Works - Explain the process */}
      <HowItWorks />
      
      {/* 4. Featured Destinations - Inspire with places */}
      <FeaturedDestinations />
      
      {/* 5. Booking Hub - Take action on travel */}
      <BookingHub />
      
      {/* 6. Features - Platform capabilities */}
      <Features />
      
      {/* 7. Testimonials - Social proof stories */}
      <Testimonials />
      
      {/* 8. Newsletter - Email capture */}
      <Newsletter />
      
      {/* 9. Footer */}
      <Footer />
    </div>);

};

export default Index;