import Header from "@/components/Header";
import Hero from "@/components/Hero";
import HowItWorks from "@/components/HowItWorks";
import FeaturedDestinations from "@/components/FeaturedDestinations";
import BookingHub from "@/components/BookingHub";
import Features from "@/components/Features";
import Testimonials from "@/components/Testimonials";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Header />
      
      {/* 1. Hero - First impression with trip search */}
      <Hero />
      
      {/* 2. How It Works - Explain the process */}
      <HowItWorks />
      
      {/* 3. Featured Destinations - Inspire with places */}
      <FeaturedDestinations />
      
      {/* 4. Booking Hub - Take action on travel */}
      <BookingHub />
      
      {/* 5. Features - Platform capabilities */}
      <Features />
      
      {/* 6. Testimonials - Social proof */}
      <Testimonials />
      
      {/* 7. Footer */}
      <Footer />
    </div>
  );
};

export default Index;
