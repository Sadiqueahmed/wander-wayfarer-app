import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Mail, CheckCircle, Sparkles, Loader2, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const Newsletter = () => {
  const [email, setEmail] = useState("");
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.from("newsletter_subscribers" as any).insert({ email: email.trim().toLowerCase() } as any);
      if (error) {
        if (error.code === "23505") { toast({ title: "You're already subscribed!" }); setIsSubscribed(true); }
        else throw error;
      } else { setIsSubscribed(true); toast({ title: "Subscribed!", description: "Welcome to the TripWeave newsletter." }); }
      setEmail("");
    } catch (err) {
      console.error("Newsletter subscribe error:", err);
      toast({ title: "Something went wrong", description: "Please try again later.", variant: "destructive" });
    } finally { setIsLoading(false); }
  };

  return (
    <section className="py-28 md:py-36 relative overflow-hidden">
      {/* Background image */}
      <div className="absolute inset-0">
        <img
          src="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&q=80&w=2000"
          alt="Mountain landscape"
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-foreground/93 via-foreground/85 to-foreground/75" />
        {/* Warm aurora wash */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-violet-500/10 to-accent/10 mix-blend-overlay" />
      </div>

      {/* Animated decorative rings */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-white/[0.03] rounded-full animate-pulse-glow" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] border border-white/[0.05] rounded-full" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] border border-white/[0.07] rounded-full" />
      </div>

      {/* Floating particles */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[25%] left-[20%] w-1.5 h-1.5 rounded-full bg-primary/40 animate-float" />
        <div className="absolute top-[35%] right-[25%] w-1 h-1 rounded-full bg-accent/40 animate-float" style={{ animationDelay: '3s' }} />
        <div className="absolute bottom-[30%] left-[60%] w-2 h-2 rounded-full bg-violet-400/30 animate-float-slow" />
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl mx-auto text-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/[0.12] text-white/80 text-xs font-semibold tracking-[0.15em] uppercase mb-8"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Stay Updated
          </motion.div>

          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-white mb-5 leading-[1.05]">
            Get travel tips &<br />
            <span className="text-gradient-warm" style={{ WebkitTextFillColor: 'transparent' }}>exclusive deals</span>
          </h2>
          <p className="text-white/55 mb-10 text-lg leading-relaxed">
            Join 25,000+ travellers receiving weekly insights on Northeast India,
            permit updates, and hidden gem recommendations.
          </p>

          {isSubscribed ? (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex items-center justify-center gap-3 text-white glass-card rounded-3xl p-8 bg-white/[0.06]"
            >
              <CheckCircle className="h-6 w-6 text-emerald-400" />
              <span className="text-lg font-medium">You're subscribed! Check your inbox for a welcome gift.</span>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
              <div className="relative flex-1">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
                <Input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-11 h-14 bg-white border-0 text-foreground placeholder:text-muted-foreground/50 rounded-2xl shadow-xl"
                  required
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-14 px-8 bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground font-semibold rounded-2xl shadow-xl shadow-primary/25 hover:shadow-glow-lg transition-all duration-400 btn-shimmer"
                disabled={isLoading}
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {isLoading ? "Subscribing..." : "Subscribe"}
                {!isLoading && <ArrowRight className="h-4 w-4 ml-1" />}
              </Button>
            </form>
          )}

          <p className="text-white/30 text-sm mt-7">No spam, unsubscribe anytime. We respect your privacy.</p>
        </motion.div>
      </div>
    </section>
  );
};

export default Newsletter;
