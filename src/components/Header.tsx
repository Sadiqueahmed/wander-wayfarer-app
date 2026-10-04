import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { User as SupabaseUser } from '@supabase/supabase-js';

// Hover prefetch — warms the lazy chunk so route transitions feel instant.
const ROUTE_PREFETCH: Record<string, () => Promise<unknown>> = {
  "/plan": () => import("@/pages/PlanTrip"),
  "/ai-planner": () => import("@/pages/AIPlanner"),
  "/destinations": () => import("@/pages/Destinations"),
  "/guides": () => import("@/pages/Guides"),
  "/community": () => import("@/pages/Community"),
  "/about": () => import("@/pages/About"),
  "/profile": () => import("@/pages/Profile"),
};
const prefetched = new Set<string>();
const prefetchRoute = (href: string) => {
  const fn = ROUTE_PREFETCH[href];
  if (!fn || prefetched.has(href)) return;
  prefetched.add(href);
  fn().catch(() => prefetched.delete(href));
};

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      else setProfile(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (data) setProfile(data);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Signed out", description: "You've been signed out successfully." });
    navigate('/');
  };

  const navigation = [
    { name: "Plan Trip", href: "/plan" },
    { name: "Destinations", href: "/destinations" },
    { name: "Northeast", href: "/northeast" },
    { name: "Guides", href: "/guides" },
    { name: "Community", href: "/community" },
    { name: "AI Planner", href: "/ai-planner" },
  ];

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ease-out ${
        scrolled
          ? 'glass shadow-glass'
          : 'bg-transparent'
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 lg:h-[4.5rem] items-center justify-between">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-display text-lg shadow-glow transition-shadow duration-300 group-hover:shadow-glow-lg">
              T
            </span>
            <span className="text-xl font-semibold tracking-tight text-foreground group-hover:text-gradient-warm transition-all duration-300">
              TripWeave
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5" aria-label="Primary">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                onMouseEnter={() => prefetchRoute(item.href)}
                onFocus={() => prefetchRoute(item.href)}
                className="group relative px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-300"
              >
                <span className="relative z-10">{item.name}</span>
                {/* Hover pill background */}
                <span className="absolute inset-0 rounded-lg bg-primary/[0.06] scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 transition-all duration-300" />
                {/* Active underline */}
                <span className="absolute inset-x-4 -bottom-px h-0.5 bg-gradient-to-r from-primary to-primary/50 scale-x-0 group-hover:scale-x-100 transition-transform duration-400 origin-left rounded-full" />
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-border/60 hover:border-primary/30 hover:shadow-glow transition-all duration-300 bg-background/50 backdrop-blur-sm" aria-label="Account menu">
                    <Avatar className="h-7 w-7 ring-2 ring-primary/20">
                      <AvatarImage src={profile?.avatar_url} alt={profile?.full_name || user.email} />
                      <AvatarFallback className="text-xs font-medium bg-gradient-to-br from-primary/20 to-accent/20 text-primary">
                        {profile?.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium text-foreground max-w-[100px] truncate">
                      {profile?.full_name || 'Account'}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 glass-card" align="end">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{profile?.full_name || 'User'}</p>
                      <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/profile')}>Profile</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/plan')}>My Trips</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/saved')}>Saved</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-200 px-3 py-2"
                >
                  Sign in
                </Link>
                <Button size="sm" className="rounded-full px-6 h-9 font-medium btn-shimmer bg-gradient-to-r from-primary to-primary/90 hover:shadow-glow transition-all duration-300" asChild>
                  <Link to="/auth">Get started</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile Menu */}
          <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <SheetTrigger asChild className="lg:hidden">
              <button
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border/60 hover:bg-primary/[0.04] hover:border-primary/20 transition-all duration-300"
                aria-label="Open menu"
                aria-expanded={isMenuOpen}
              >
                <span className="text-sm font-medium text-foreground hidden sm:block">Menu</span>
                <span className="relative flex h-3.5 w-5 flex-col items-end justify-between" aria-hidden="true">
                  <span className="h-px bg-current transition-all duration-200 w-full" />
                  <span className="h-px bg-current transition-all duration-200 w-[65%]" />
                  <span className="h-px bg-current transition-all duration-200 w-[35%]" />
                </span>
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 glass" id="mobile-menu" aria-label="Main navigation">
              <div className="flex flex-col space-y-6 pt-6">
                <Link to="/" className="flex items-center gap-2.5" onClick={() => setIsMenuOpen(false)}>
                  <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-display text-base shadow-glow">
                    T
                  </span>
                  <span className="text-lg font-semibold tracking-tight text-foreground">TripWeave</span>
                </Link>

                <nav className="flex flex-col space-y-1">
                  {navigation.map((item) => (
                    <Link
                      key={item.name}
                      to={item.href}
                      className="text-foreground hover:text-primary hover:bg-primary/[0.06] transition-all duration-300 font-medium py-2.5 px-3 rounded-xl"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      {item.name}
                    </Link>
                  ))}
                </nav>

                <div className="flex flex-col space-y-3 pt-6 border-t border-border/50">
                  {user ? (
                    <>
                      <div className="flex items-center space-x-3 px-3 py-3">
                        <Avatar className="h-10 w-10 ring-2 ring-primary/20">
                          <AvatarImage src={profile?.avatar_url} alt={profile?.full_name || user.email} />
                          <AvatarFallback className="bg-gradient-to-br from-primary/20 to-accent/20 text-primary font-medium">
                            {profile?.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col min-w-0">
                          <p className="text-sm font-medium truncate">{profile?.full_name || 'User'}</p>
                          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                        </div>
                      </div>
                      <Button variant="outline" className="w-full rounded-xl" onClick={() => { navigate('/profile'); setIsMenuOpen(false); }}>
                        Profile
                      </Button>
                      <Button variant="ghost" className="w-full text-muted-foreground rounded-xl" onClick={handleLogout}>
                        Sign out
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" className="w-full rounded-xl" asChild>
                        <Link to="/auth" onClick={() => setIsMenuOpen(false)}>Sign in</Link>
                      </Button>
                      <Button className="w-full rounded-xl btn-shimmer bg-gradient-to-r from-primary to-primary/90" asChild>
                        <Link to="/auth" onClick={() => setIsMenuOpen(false)}>Get started</Link>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

export default Header;