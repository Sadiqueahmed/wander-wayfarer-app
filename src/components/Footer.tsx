import { useState } from "react";
import { Link } from "react-router-dom";
import { Globe, Facebook, Twitter, Instagram, Youtube, Mail, Phone, MapPin, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const Footer = () => {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const quickLinks = [
    { name: "Plan Trip", href: "/plan" },
    { name: "Destinations", href: "/destinations" },
    { name: "Northeast India", href: "/northeast" },
    { name: "Guides", href: "/guides" },
    { name: "Community", href: "/community" },
  ];

  const destinations = [
    { name: "Campendium", href: "/campendium" },
    { name: "AI Planner", href: "/ai-planner" },
    { name: "Write a Guide", href: "/guides/write" },
    { name: "Messages", href: "/messages" },
    { name: "Reputation", href: "/reputation" },
  ];

  const company = [
    { name: "About Us", href: "/about" },
    { name: "Profile", href: "/profile" },
    { name: "Vendor Dashboard", href: "/vendor-dashboard" },
  ];

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from("newsletter_subscribers" as any)
        .insert({ email: email.trim().toLowerCase() } as any);

      if (error) {
        if (error.code === "23505") {
          toast({ title: "Already subscribed!", description: "This email is already on our list." });
        } else {
          throw error;
        }
      } else {
        toast({ title: "Subscribed!", description: "Welcome to the TripWeave newsletter." });
      }
      setEmail("");
    } catch {
      toast({ title: "Something went wrong", description: "Please try again later.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <footer className="bg-secondary text-secondary-foreground">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-8">
          {/* Brand Section */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center space-x-2 mb-4">
              <Globe className="h-8 w-8 text-primary" />
              <span className="text-2xl font-bold text-white">TripWeave</span>
            </Link>
            <p className="text-white/80 mb-6 leading-relaxed">
              Discover the incredible beauty of Northeast India with AI-powered trip planning. 
              We make travel planning effortless.
            </p>
            
            {/* Contact Info — clickable */}
            <div className="space-y-3">
              <a href="mailto:sadiqueahmed40@gmail.com" className="flex items-center space-x-3 text-white/80 hover:text-primary transition-colors">
                <Mail className="h-5 w-5 text-primary shrink-0" />
                <span>sadiqueahmed40@gmail.com</span>
              </a>
              <a href="tel:+918472039629" className="flex items-center space-x-3 text-white/80 hover:text-primary transition-colors">
                <Phone className="h-5 w-5 text-primary shrink-0" />
                <span>+91 84720 39629</span>
              </a>
              <div className="flex items-center space-x-3">
                <MapPin className="h-5 w-5 text-primary shrink-0" />
                <span className="text-white/80">Guwahati, Assam, India</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Quick Links</h3>
            <ul className="space-y-3">
              {quickLinks.map((link) => (
                <li key={link.name}>
                  <Link to={link.href} className="text-white/70 hover:text-primary transition-colors duration-200">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Explore */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Explore</h3>
            <ul className="space-y-3">
              {destinations.map((item) => (
                <li key={item.name}>
                  <Link to={item.href} className="text-white/70 hover:text-primary transition-colors duration-200">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Company</h3>
            <ul className="space-y-3">
              {company.map((item) => (
                <li key={item.name}>
                  <Link to={item.href} className="text-white/70 hover:text-primary transition-colors duration-200">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Newsletter Signup */}
        <div className="bg-white/5 rounded-lg p-6 mb-8">
          <div className="text-center">
            <h3 className="text-xl font-semibold text-white mb-2">
              Get Travel Inspiration & Deals
            </h3>
            <p className="text-white/70 mb-4">
              Subscribe to our newsletter for the latest travel guides and exclusive offers.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="flex-1 px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {isLoading ? "Subscribing..." : "Subscribe"}
              </button>
            </form>
          </div>
        </div>

        {/* Social Links & Bottom */}
        <div className="border-t border-white/10 pt-8">
          <div className="flex flex-col items-center gap-4 md:flex-row md:justify-between">
            {/* Copyright */}
            <div className="text-white/70 text-sm text-center md:text-left">
              © {new Date().getFullYear()} TripWeave. All rights reserved. Made with ❤️ for Indian travelers.
            </div>

            {/* Social Links */}
            <div className="flex items-center space-x-3">
              {[
                { icon: Facebook, label: "Facebook" },
                { icon: Twitter, label: "Twitter" },
                { icon: Instagram, label: "Instagram" },
                { icon: Youtube, label: "YouTube" },
              ].map((social) => (
                <a
                  key={social.label}
                  href="#"
                  aria-label={social.label}
                  className="w-9 h-9 bg-white/10 rounded-full flex items-center justify-center hover:bg-primary/20 transition-colors"
                >
                  <social.icon className="h-4 w-4 text-white" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
