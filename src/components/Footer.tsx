import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mail, MapPin, Loader2, ArrowUpRight, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { LEGAL_CONTACT_EMAIL, LEGAL_LINKS } from "@/lib/legal";
import { isNative } from "@/lib/native/platform";
import BrandMark from "@/components/brand/BrandMark";
import { feedbackHref } from "@/lib/feedback";
import { useFabFooterLift } from "@/hooks/useFabFooterLift";
import { useFooterFloor } from "@/hooks/useFooterFloor";

const WebFooter = () => {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { pathname } = useLocation();
  const footerRef = useRef<HTMLElement>(null);
  useFabFooterLift(footerRef);
  const floorRef = useRef<HTMLDivElement>(null);
  useFooterFloor(floorRef);

  const quickLinks = [
    { name: "Explore", href: "/explore" },
    { name: "Plan a trip", href: "/plan" },
    { name: "Stays", href: "/stays" },
    { name: "Community", href: "/community" },
    { name: "On the road", href: "/road" },
  ];

  const explore = [
    { name: "Festival calendar", href: "/festivals" },
    { name: "Tribes & cultures", href: "/cultures" },
    { name: "Permits by state", href: "/permits#by-state" },
    { name: "Stories", href: "/stories" },
    { name: "Write a story", href: "/stories/write" },
    { name: "Offline trips", href: "/offline" },
  ];

  const company = [
    { name: "About us", href: "/about" },
    { name: "Send feedback", href: feedbackHref(pathname) },
    { name: "For hosts", href: "/host" },
    { name: "Profile", href: "/me" },
  ];

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.from("newsletter_subscribers" as any).insert({ email: email.trim().toLowerCase() } as any);
      if (error) {
        if (error.code === "23505") toast({ title: "You're already on the list" });
        else throw error;
      } else toast({ title: "You're on the list", description: "We'll email you when there's something worth riding for." });
      setEmail("");
    } catch { toast({ title: "Couldn't add you", description: "Please try again.", variant: "destructive" }); }
    finally { setIsLoading(false); }
  };

  return (
    <>
    <div ref={floorRef} aria-hidden="true" data-footer-floor />
    <footer ref={footerRef} className="relative bg-espresso text-paper/80 overflow-hidden">
      {/* Subtle gradient accent at top */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      {/* Ambient glow */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[300px] bg-gradient-to-b from-primary/[0.04] to-transparent rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-10 relative z-10">
        {/* Phones: the link columns sit two-up, so the footer isn't a long single column. */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-6 gap-y-8 sm:gap-10 lg:gap-8 mb-10 sm:mb-14">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1 lg:col-span-4">
            <Link to="/" className="inline-flex min-h-10 items-center gap-2.5 mb-6 group">
              <BrandMark className="h-10" />
              <span className="font-brand text-[1.4rem] text-white group-hover:text-primary transition-colors duration-300">
                ridgeloom
              </span>
            </Link>

            <p className="text-white/70 text-sm leading-relaxed mb-5 sm:mb-7 max-w-xs">
              A riding companion for Northeast India: plan the route, find a homestay, and ride with your group.
            </p>

            <div className="space-y-3 text-sm">
              <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="flex min-h-10 items-center gap-3 text-white/70 hover:text-primary transition-colors duration-300">
                <div className="w-8 h-8 rounded-lg bg-white/[0.05] flex items-center justify-center"><Mail className="h-3.5 w-3.5 text-primary/70" /></div>
                {LEGAL_CONTACT_EMAIL}
              </a>
              <div className="flex items-center gap-3 text-white/70">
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
              <h4 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-white/60 mb-3 sm:mb-5">
                {section.title}
              </h4>
              <ul className="space-y-0 desk:space-y-3">
                {section.items.map((link) => (
                  <li key={link.name}>
                    <Link
                      to={link.href}
                      className="text-sm text-white/70 hover:text-white transition-colors duration-300 inline-flex min-h-10 items-center gap-1 group desk:min-h-0"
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
          <div className="col-span-2 md:col-span-1 lg:col-span-2">
            <h4 className="text-[11px] font-semibold tracking-[0.2em] uppercase text-white/60 mb-5">
              Newsletter
            </h4>
            <p className="text-sm text-white/70 mb-4 leading-relaxed">New routes, stays and festival dates in the Northeast, now and then. No spam.</p>
            <form onSubmit={handleNewsletterSubmit} className="space-y-2.5">
              <input
                type="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white text-base desk:text-sm placeholder-white/20 focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary/25 transition-all duration-300"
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
            <p className="text-xs text-white/60 text-center md:text-left flex items-center gap-1.5">
              © {new Date().getFullYear()} Ridgeloom. All rights reserved.
              <Sparkles className="h-3 w-3 text-primary/50" />
              Made for Indian travellers.
            </p>
            <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-5 gap-y-0 text-xs desk:gap-y-2">
              {LEGAL_LINKS.map((l) => (
                <Link key={l.href} to={l.href} className="inline-flex min-h-10 min-w-10 items-center justify-center text-white/60 hover:text-white transition-colors desk:min-h-0 desk:min-w-0">
                  {l.name}
                </Link>
              ))}
            </nav>

          </div>
        </div>
      </div>
    </footer>
    </>
  );
};

/**
 * The website footer. The Android app has none (P11.7): its links and the
 * legal pages live in the account sheet of the app bar.
 */
const Footer = () => (isNative() ? null : <WebFooter />);

export default Footer;
