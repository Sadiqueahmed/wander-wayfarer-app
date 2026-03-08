import Header from "@/components/Header";
import Hero from "@/components/Hero";
import BookingHub from "@/components/BookingHub";
import FeaturedDestinations from "@/components/FeaturedDestinations";
import Features from "@/components/Features";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <Hero />
      <BookingHub />
      <FeaturedDestinations />
      <Features />
      <Footer />
    </div>
  );
};

export default Index;
