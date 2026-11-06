import { useState, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { motion, LayoutGroup } from "framer-motion";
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
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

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

/** Pages whose hero is dark right under the header; text goes light until the header turns solid on scroll. */
const DARK_HERO_ROUTES = new Set(["/stays"]);

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const [profile, setProfile] = useState<{ full_name?: string | null; avatar_url?: string | null } | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    supabase
      .from('profiles')
      .select('full_name, avatar_url')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) setProfile(data);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const onDark = !scrolled && DARK_HERO_ROUTES.has(pathname);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Signed out", description: "You've been signed out successfully." });
    navigate('/');
  };

  const navigation = [
    { name: "Plan Trip", href: "/plan" },
    { name: "Destinations", href: "/destinations" },
    { name: "Northeast", href: "/northeast" },
    { name: "Stays", href: "/stays" },
    { name: "Guides", href: "/guides" },
    { name: "Community", href: "/community" },
    { name: "AI Planner", href: "/ai-planner" },
  ];

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,backdrop-filter,border-color] duration-500 ease-out border-b',
        scrolled ? 'glass shadow-glass border-border/40' : 'bg-transparent border-transparent'
      )}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={cn(
            'flex items-center justify-between transition-[height] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
            scrolled ? 'h-14 lg:h-16' : 'h-16 lg:h-[4.5rem]'
          )}
        >

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group" aria-label="TripWeave home">
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-[hsl(var(--aurora-2))] text-primary-foreground font-display text-lg shadow-glow transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:shadow-glow-lg group-hover:rotate-[-8deg] group-hover:scale-105">
              T
            </span>
            <span className={cn("text-xl font-semibold tracking-tight transition-all duration-300", onDark ? "text-white" : "text-foreground group-hover:text-gradient-warm")}>
              TripWeave
            </span>
          </Link>

          {/* Desktop Navigation */}
          <LayoutGroup id="primary-nav">
          <nav className="hidden lg:flex items-center gap-0.5 rounded-full p-1" aria-label="Primary">
            {navigation.map((item) => {
              const active = isActive(item.href);
              return (
              <Link
                key={item.name}
                to={item.href}
                aria-current={active ? 'page' : undefined}
                onMouseEnter={() => prefetchRoute(item.href)}
                onFocus={() => prefetchRoute(item.href)}
                className={cn(
                  'group relative px-4 py-2 text-sm font-medium rounded-full transition-colors duration-300',
                  onDark
                    ? (active ? 'text-white' : 'text-white/70 hover:text-white')
                    : (active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    className={cn("absolute inset-0 rounded-full", onDark ? "bg-white/10 ring-1 ring-white/20" : "bg-primary/[0.09] ring-1 ring-primary/15")}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{item.name}</span>
                {/* Hover pill background */}
                {!active && (
                  <span className="absolute inset-0 rounded-full bg-foreground/[0.04] scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 transition-all duration-300" />
                )}
              </Link>
              );
            })}
          </nav>
          </LayoutGroup>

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
                  {isAdmin && <DropdownMenuItem onClick={() => navigate('/admin')}>Review submissions</DropdownMenuItem>}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  to={`/auth?redirect=${encodeURIComponent(pathname)}`}
                  className={cn("text-sm font-medium transition-colors duration-200 px-3 py-2", onDark ? "text-white/80 hover:text-white" : "text-muted-foreground hover:text-foreground")}
                >
                  Sign in
                </Link>
                <Button size="sm" className="rounded-full px-6 h-9 font-medium btn-shimmer bg-gradient-to-r from-primary to-primary/90 hover:shadow-glow transition-all duration-300" asChild>
                  <Link to={`/auth?redirect=${encodeURIComponent(pathname)}`}>Get started</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile Menu */}
          <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <SheetTrigger asChild className="lg:hidden">
              <button
                className={cn("flex items-center gap-2 px-3 py-2 rounded-xl border transition-all duration-300", onDark ? "border-white/25 text-white hover:bg-white/10" : "border-border/60 hover:bg-primary/[0.04] hover:border-primary/20")}
                aria-label="Open menu"
                aria-expanded={isMenuOpen}
              >
                <span className={cn("text-sm font-medium hidden sm:block", onDark ? "text-white" : "text-foreground")}>Menu</span>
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
                  {navigation.map((item, i) => (
                    <Link
                      key={item.name}
                      to={item.href}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                      style={{ animationDelay: `${80 + i * 40}ms` }}
                      className={cn(
                        'animate-in fade-in-0 slide-in-from-right-4 fill-mode-both duration-500 font-medium py-2.5 px-3 rounded-xl transition-all duration-300',
                        isActive(item.href)
                          ? 'bg-primary/[0.09] text-primary'
                          : 'text-foreground hover:text-primary hover:bg-primary/[0.06] hover:translate-x-1'
                      )}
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
                      {isAdmin && (
                        <Button variant="outline" className="w-full rounded-xl" onClick={() => { navigate('/admin'); setIsMenuOpen(false); }}>
                          Review submissions
                        </Button>
                      )}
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
                        <Link to={`/auth?redirect=${encodeURIComponent(pathname)}`} onClick={() => setIsMenuOpen(false)}>Sign in</Link>
                      </Button>
                      <Button className="w-full rounded-xl btn-shimmer bg-gradient-to-r from-primary to-primary/90" asChild>
                        <Link to={`/auth?redirect=${encodeURIComponent(pathname)}`} onClick={() => setIsMenuOpen(false)}>Get started</Link>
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