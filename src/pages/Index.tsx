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

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Header />
      
      {/* 1. Hero - First impression with trip search */}
      <Hero />
      
      {/* 2. Trust Banner - Quick social proof */}
      <TrustBanner className="my-[15px]" />
      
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