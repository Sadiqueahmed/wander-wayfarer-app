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
import { forgetPush } from "@/lib/native/push";
import { useToast } from "@/hooks/use-toast";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { PRIMARY_NAV, isNavActive } from "@/config/navigation";
import NotificationsBell from "@/components/navigation/NotificationsBell";
import { useNotificationsLive } from "@/hooks/useNotifications";
import SearchDialog from "@/components/navigation/SearchDialog";
import SosButton from "@/components/road/SosButton";
import { ThemeMenu, ThemeSegmented } from "@/components/navigation/ThemeToggle";
import { Search } from "lucide-react";
import AppTopBar from "@/components/navigation/AppTopBar";
import { isNative } from "@/lib/native/platform";
import BrandMark from "@/components/brand/BrandMark";
import { feedbackHref } from "@/lib/feedback";

/** Map pages that use the full window (R1.62). */
const WIDE_ROUTES = ["/explore", "/cafes", "/plan"];

// Hover prefetch — warms the lazy chunk so route transitions feel instant.

const ROUTE_PREFETCH: Record<string, () => Promise<unknown>> = {
  "/explore": () => import("@/pages/Explore"),
  "/plan": () => import("@/pages/PlanTrip"),
  "/stays": () => import("@/pages/Stays"),
  "/community": () => import("@/pages/Community"),
  "/road": () => import("@/pages/Road"),
  "/me": () => import("@/pages/Profile"),
};
const prefetched = new Set<string>();
const prefetchRoute = (href: string) => {
  const fn = ROUTE_PREFETCH[href];
  if (!fn || prefetched.has(href)) return;
  prefetched.add(href);
  fn().catch(() => prefetched.delete(href));
};

const WebHeader = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  useNotificationsLive();
  const { isAdmin } = useIsAdmin();
  const [profile, setProfile] = useState<{ full_name?: string | null; avatar_url?: string | null } | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { toast } = useToast();
  // Map pages run full width; the header follows so the logo lines up with the page (R1.62).
  const wide = WIDE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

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

  // ⌘K / Ctrl+K opens search from anywhere the header is shown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  const isActive = (href: string) => {
    const item = PRIMARY_NAV.find((n) => n.href === href);
    return item ? isNavActive(item, pathname) : pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    await forgetPush().catch(() => undefined);
    await supabase.auth.signOut();
    toast({ title: "Signed out", description: "You've been signed out successfully." });
    navigate('/');
  };

  const navigation = PRIMARY_NAV.map((n) => ({ name: n.label, href: n.href, icon: n.icon }));
  const moreLinks = [
    { name: "Stories", href: "/stories" },
    { name: "About", href: "/about" },
    { name: "Send feedback", href: feedbackHref(pathname) },
  ];

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,backdrop-filter,border-color] duration-500 ease-out border-b',
        // Solid when scrolled on every screen size, so page content doesn't show through the logo, links and SOS.
        scrolled ? 'bg-background shadow-glass border-border/40' : 'bg-transparent border-transparent'
      )}
    >
      <div className={wide ? "page-wrap-wide" : "page-wrap"}>
        <div
          className={cn(
            'flex items-center justify-between gap-2 transition-[height] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
            // Same 64px on phones scrolled or not: sticky bars sit at top-16 and a shrink left an 8px gap.
            scrolled ? 'h-16' : 'h-16 lg:h-[4.5rem]'
          )}
        >

          {/* Logo */}
          {/* With large system text on a narrow phone, the name wraps onto a hidden
              second line so SOS and the menu always fit; the mark stays. */}
          <Link to="/" className="flex h-10 desk:h-9 min-w-0 flex-wrap content-start items-center gap-x-2.5 overflow-hidden group lg:shrink-0" aria-label="Ridgeloom home">
            <BrandMark className="h-9 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5" />
            <span className="font-brand text-[1.4rem] leading-9 text-foreground transition-colors duration-300 group-hover:text-primary">
              ridgeloom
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
                  'group relative inline-flex min-h-10 items-center px-2.5 py-2 text-sm font-medium rounded-full transition-colors duration-300 desk:min-h-0 xl:px-3 2xl:px-4',
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    className="absolute inset-0 rounded-full bg-primary/[0.09] ring-1 ring-primary/15"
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
          <div className="hidden lg:flex items-center gap-2">
            <SosButton />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-sm transition-colors desk:h-9",
                "border-border bg-card/60 text-muted-foreground hover:text-foreground"
              )}
              aria-label="Search"
              aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Search</span>
              <kbd className="hidden rounded border border-current/30 px-1 text-xs 2xl:desk:inline">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            </button>
            <ThemeMenu />
            {user && <NotificationsBell />}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-border/60 hover:border-primary/30 transition-colors duration-300 bg-background/50 backdrop-blur-sm" aria-label="Account menu">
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
                  <DropdownMenuItem onClick={() => navigate('/me')}>Profile</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/me?tab=trips')}>My trips</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/saved')}>Saved</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/messages')}>Messages</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/me?tab=friends')}>Friends</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/host')}>Host dashboard</DropdownMenuItem>
                  {isAdmin && <DropdownMenuItem onClick={() => navigate('/admin')}>Review submissions</DropdownMenuItem>}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  to={`/auth?redirect=${encodeURIComponent(pathname)}`}
                  className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap text-sm font-medium transition-colors duration-200 px-3 py-2 text-muted-foreground hover:text-foreground desk:min-h-0"
                >
                  Sign in
                </Link>
                <Button size="sm" className="rounded-full px-6 font-medium" asChild>
                  <Link to={`/auth?redirect=${encodeURIComponent(pathname)}`}>Get started</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile: search, notifications, menu */}
          <div className="flex shrink-0 items-center gap-1 lg:hidden">
          <SosButton className="mr-0.5 px-2.5" />
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full transition-colors text-foreground hover:bg-muted"
            aria-label="Search"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          {user && <NotificationsBell className="text-foreground" />}
          <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <SheetTrigger asChild className="lg:hidden">
              <button
                className="flex h-10 min-w-10 items-center justify-center gap-2 px-3 rounded-xl border transition-all duration-300 border-border/60 hover:bg-primary/[0.04] hover:border-primary/20"
                aria-label="Open menu"
                aria-expanded={isMenuOpen}
              >
                <span className="text-sm font-medium hidden sm:block text-foreground">Menu</span>
                <span className="relative flex h-3.5 w-5 flex-col items-end justify-between" aria-hidden="true">
                  <span className="h-px bg-current transition-all duration-200 w-full" />
                  <span className="h-px bg-current transition-all duration-200 w-[65%]" />
                  <span className="h-px bg-current transition-all duration-200 w-[35%]" />
                </span>
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 bg-background" id="mobile-menu" aria-label="Main navigation">
              <div className="flex flex-col space-y-6 pt-6">
                <Link to="/" className="flex items-center gap-2.5" onClick={() => setIsMenuOpen(false)}>
                  <BrandMark className="h-8" />
                  <span className="font-brand text-xl text-foreground">ridgeloom</span>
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
                      <span className="flex items-center gap-3">
                        <item.icon className="h-4 w-4 opacity-70" aria-hidden="true" />
                        {item.name}
                      </span>
                    </Link>
                  ))}
                </nav>

                <nav className="flex flex-col space-y-1 border-t border-border/50 pt-4" aria-label="More">
                  {moreLinks.map((item) => (
                    <Link
                      key={item.name}
                      to={item.href}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                      className="rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      {item.name}
                    </Link>
                  ))}
                </nav>

                <div className="border-t border-border/50 pt-4">
                  <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Theme</p>
                  <ThemeSegmented />
                </div>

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
                      <Button variant="outline" className="w-full rounded-xl" onClick={() => { navigate('/me'); setIsMenuOpen(false); }}>
                        Profile
                      </Button>
                      <Button variant="outline" className="w-full rounded-xl" onClick={() => { navigate('/messages'); setIsMenuOpen(false); }}>
                        Messages
                      </Button>
                      <Button variant="outline" className="w-full rounded-xl" onClick={() => { navigate('/me?tab=friends'); setIsMenuOpen(false); }}>
                        Friends
                      </Button>
                      <Button variant="outline" className="w-full rounded-xl" onClick={() => { navigate('/host'); setIsMenuOpen(false); }}>
                        Host dashboard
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
                      <Button className="w-full rounded-xl" asChild>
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
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
};

/** The website header, or the app bar inside the Android app (P11.7). */
const Header = () => (isNative() ? <AppTopBar /> : <WebHeader />);

export default Header;