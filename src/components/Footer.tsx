import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Phone, MapPin, Loader2, ArrowUpRight, Sparkles } from "lucide-react";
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

  const explore = [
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

  const socials = [
    { name: "Twitter", url: "#" },
    { name: "Instagram", url: "#" },
    { name: "YouTube", url: "#" },
    { name: "Facebook", url: "#" },
  ];

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.from("newsletter_subscribers" as any).insert({ email: email.trim().toLowerCase() } as any);
      if (error) {
        if (error.code === "23505") toast({ title: "Already subscribed!" });
        else throw error;
      } else toast({ title: "Subscribed!", description: "Welcome to the TripWeave newsletter." });
      setEmail("");
    } catch { toast({ title: "Something went wrong", variant: "destructive" }); }
    finally { setIsLoading(false); }
  };

  return (
    <footer className="relative bg-foreground text-background/80 overflow-hidden">
      {/* Subtle gradient accent at top */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      {/* Ambient glow */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[300px] bg-gradient-to-b from-primary/[0.04] to-transparent rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 mb-14">
          {/* Brand */}
          <div className="lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5 mb-6 group">
              <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-display text-lg shadow-glow transition-shadow duration-300 group-hover:shadow-glow-lg">
                T
              </span>
              <span className="text-xl font-semibold tracking-tight text-white group-hover:text-primary transition-colors duration-300">
                TripWeave
              </span>
            </Link>

            <p className="text-white/40 text-sm leading-relaxed mb-7 max-w-xs">
              Discover the incredible beauty of Northeast India with AI-powered trip planning.
            </p>

            <div className="space-y-3 text-sm">
              <a href="mailto:sadiqueahmed40@gmail.com" className="flex items-center gap-3 text-white/35 hover:text-primary transition-colors duration-300">
                <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center"><Mail className="h-3.5 w-3.5 text-primary/70" /></div>
                sadiqueahmed40@gmail.com
              </a>
              <a href="tel:+918472039629" className="flex items-center gap-3 text-white/35 hover:text-primary transition-colors duration-300">
                <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center"><Phone className="h-3.5 w-3.5 text-primary/70" /></div>
                +91 84720 39629
              </a>
              <div className="flex items-center gap-3 text-white/35">
                <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center"><MapPin className="h-3.5 w-3.5 text-primary/70" /></div>
                Guwahati, Assam, India
              </div>
            </div>
          </div>

          {/* Link columns */}
          {[
            { title: "Quick Links", items: quickLinks },
            { title: "Explore", items: explore },
            { title: "Company", items: company },
          ].map((section) => (
            <div key={section.title} className="lg:col-span-2">
              <h4 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-white/25 mb-5">
                {section.title}
              </h4>
              <ul className="space-y-3">
                {section.items.map((link) => (
                  <li key={link.name}>
                    <Link
                      to={link.href}
                      className="text-sm text-white/40 hover:text-white transition-colors duration-300 inline-flex items-center gap-1 group"
                    >
                      {link.name}
                      <ArrowUpRight className="h-3 w-3 opacity-0 -translate-y-0.5 group-hover:opacity-50 group-hover:translate-y-0 transition-all duration-300" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Newsletter */}
          <div className="lg:col-span-2">
            <h4 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-white/25 mb-5">
              Newsletter
            </h4>
            <p className="text-sm text-white/30 mb-4 leading-relaxed">Weekly travel tips & exclusive deals.</p>
            <form onSubmit={handleNewsletterSubmit} className="space-y-2.5">
              <input
                type="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary/25 transition-all duration-300"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary/90 text-primary-foreground text-sm font-medium transition-all duration-300 disabled:opacity-50 hover:shadow-glow btn-shimmer"
              >
                {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isLoading ? "Subscribing..." : "Subscribe"}
              </button>
            </form>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-8 border-t border-white/[0.04]">
          <div className="flex flex-col md:flex-row items-center justify-between gap-5">
            <p className="text-xs text-white/20 text-center md:text-left flex items-center gap-1.5">
              © {new Date().getFullYear()} TripWeave. All rights reserved.
              <Sparkles className="h-3 w-3 text-primary/50" />
              Made for Indian travellers.
            </p>

            <div className="flex items-center gap-5">
              {socials.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  aria-label={social.name}
                  className="text-xs text-white/25 hover:text-white transition-colors duration-300 relative group"
                >
                  {social.name}
                  <span className="absolute inset-x-0 -bottom-0.5 h-px bg-primary scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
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
