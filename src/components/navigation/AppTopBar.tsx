/**
 * The Android app's top bar (P11.7; v2 frame P11.8 A2a), in place of the website header.
 * Tab screens: a large Manrope title that settles into the bar on scroll, and only
 * that screen's buttons (Home/Explore: search + notifications; Ride: SOS + search;
 * Community: search + messages; Me: settings). Other screens: back, title, search.
 * No hamburger: everything the website menu and footer held lives in the settings
 * sheet behind the gear on Me (on Home for guests, who can't open Me).
 */
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BedDouble,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CloudDownload,
  FileCheck2,
  Info,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessageSquareText,
  Route,
  Search,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/hooks/useMyProfile";
import { forgetPush } from "@/lib/native/push";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useNotificationsLive } from "@/hooks/useNotifications";
import { useConversations } from "@/hooks/useDirectMessages";
import { appTitle, isAppTabRoot } from "@/config/navigation";
import { historyIndex, parentOf } from "@/lib/native/backButton";
import { LEGAL_LINKS } from "@/lib/legal";
import { feedbackHref } from "@/lib/feedback";
import NotificationsBell from "@/components/navigation/NotificationsBell";
import SearchDialog from "@/components/navigation/SearchDialog";
import SosButton from "@/components/road/SosButton";
import { ThemeSegmented } from "@/components/navigation/ThemeToggle";
import { toast } from "sonner";
import BrandMark from "@/components/brand/BrandMark";
import { cn } from "@/lib/utils";

/** True once the page has scrolled a little: the large title settles and the bar gets its line. */
function useScrolled(threshold = 8): boolean {
  const [scrolled, setScrolled] = useState(() => typeof window !== "undefined" && window.scrollY > threshold);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [threshold]);
  return scrolled;
}

/** Follows document.title, which each page sets through <SEO>. */
function useDocumentTitle(): string {
  const [title, setTitle] = useState(() => document.title);
  useEffect(() => {
    const update = () => setTitle(document.title);
    const obs = new MutationObserver(update);
    obs.observe(document.head, { subtree: true, childList: true, characterData: true });
    update();
    return () => obs.disconnect();
  }, []);
  return title;
}

const MORE: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/plan", label: "Plan a trip", icon: Route },
  { to: "/stays", label: "Stays", icon: BedDouble },
  { to: "/festivals", label: "Festivals", icon: CalendarDays },
  { to: "/permits", label: "Permits", icon: FileCheck2 },
  { to: "/stories", label: "Stories", icon: BookOpen },
  { to: "/offline", label: "Offline trips", icon: CloudDownload },
];

function Row({ to, label, icon: Icon, badge, onGo }: { to: string; label: string; icon?: LucideIcon; badge?: number; onGo: () => void }) {
  return (
    <Link to={to} onClick={onGo} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground active:bg-muted">
      {Icon && <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
      <span className="flex-1">{label}</span>
      {!!badge && (
        <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs font-semibold leading-5 text-primary-foreground">
          {badge > 99 ? "99+" : badge}
          <span className="sr-only"> unread</span>
        </span>
      )}
      <ChevronRight className="h-4 w-4 text-muted-foreground/60" aria-hidden="true" />
    </Link>
  );
}

const AppTopBar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, profile, initial } = useMyProfile();
  const { isAdmin } = useIsAdmin();
  useNotificationsLive();
  const docTitle = useDocumentTitle();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Unread count for the Messages row: loaded only while the sheet is open (it reads every message).
  const { totalUnread } = useConversations(menuOpen ? user?.id : null);

  const root = isAppTabRoot(pathname);
  const scrolled = useScrolled();
  const title = appTitle(pathname, docTitle);

  const goBack = () => (historyIndex() > 0 ? navigate(-1) : navigate(parentOf(pathname), { replace: true }));
  const close = () => setMenuOpen(false);

  const signOut = async () => {
    close();
    await forgetPush().catch(() => undefined);
    await supabase.auth.signOut();
    toast("Signed out");
    navigate("/", { replace: true });
  };

  const iconBtn = "flex h-11 w-11 items-center justify-center rounded-full text-foreground active:bg-muted";
  const searchBtn = (
    <button type="button" onClick={() => setSearchOpen(true)} className={iconBtn} aria-label="Search">
      <Search className="h-5 w-5" aria-hidden="true" />
    </button>
  );

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b bg-background transition-colors duration-200",
        scrolled ? "border-border/60" : "border-transparent",
      )}
      data-scrolled={scrolled || undefined}
    >
      <div className="flex h-14 items-center gap-1 px-2">
        {root ? (
          pathname === "/" ? (
            <span className="flex items-center gap-2 px-2" aria-label="Ridgeloom">
              <BrandMark className="h-8" />
              <span className="font-brand text-xl text-foreground" aria-hidden="true">
                ridgeloom
              </span>
            </span>
          ) : (
            // A large title that settles into the bar once the screen scrolls (v2 mockup).
            <h1
              className={cn(
                "origin-left truncate px-2 font-display leading-none tracking-tight text-foreground transition-[font-size] duration-200 ease-out",
                scrolled ? "text-xl" : "text-[1.75rem]",
              )}
            >
              {title}
            </h1>
          )
        ) : (
          <>
            <button type="button" onClick={goBack} className={cn(iconBtn, "shrink-0")} aria-label="Back">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <p className="min-w-0 truncate font-display text-lg text-foreground" aria-live="polite">
              {title}
            </p>
          </>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {/* SOS lives on the Ride screen and on a long press of the Ride tab (v2.1), not on every bar. */}
          {pathname === "/road" && <SosButton className="mr-1 px-3" />}
          {pathname !== "/me" && searchBtn}
          {pathname === "/community" && user && (
            <Link to="/messages" className={iconBtn} aria-label="Messages">
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
          {user && (pathname === "/" || pathname === "/explore") && <NotificationsBell className="text-foreground" />}
          {/* Me is for signed-in riders, so guests find settings, About and legal on Home. */}
          {(pathname === "/me" || (pathname === "/" && !user)) && (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className={iconBtn}
              aria-label="Settings and more"
              aria-expanded={menuOpen}
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="right" className="flex w-[85vw] max-w-sm flex-col overflow-y-auto bg-background p-4 pt-8">
          <SheetTitle className="sr-only">Settings and more</SheetTitle>
          <SheetDescription className="sr-only">Your profile, more of Ridgeloom, theme, and legal pages</SheetDescription>

          {user ? (
            <Link to="/me" onClick={close} className="flex items-center gap-3 rounded-2xl border bg-card p-3 active:bg-muted">
              <Avatar className="h-12 w-12">
                <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                <AvatarFallback className="bg-primary/15 font-semibold text-primary">{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">{profile?.full_name || "Your profile"}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          ) : (
            <div className="rounded-2xl border bg-card p-4">
              <p className="font-semibold text-foreground">Sign in to Ridgeloom</p>
              <p className="mt-1 text-sm text-muted-foreground">Save trips, ride together and send SOS to your group.</p>
              <Button asChild className="mt-3 w-full rounded-xl">
                <Link to={`/auth?redirect=${encodeURIComponent(pathname)}`} onClick={close}>
                  Sign in or create an account
                </Link>
              </Button>
            </div>
          )}

          <nav className="mt-4 space-y-0.5" aria-label="More">
            {MORE.map((m) => (
              <Row key={m.to} {...m} onGo={close} />
            ))}
            {user && (
              <>
                <Row to="/messages" label="Messages" icon={MessageCircle} badge={totalUnread} onGo={close} />
                <Row to="/me?tab=friends" label="Friends" icon={Users} onGo={close} />
                <Row to="/host" label="Host dashboard" icon={LayoutDashboard} onGo={close} />
              </>
            )}
            {isAdmin && <Row to="/admin" label="Review submissions" icon={ShieldCheck} onGo={close} />}
          </nav>

          <div className="mt-4 border-t pt-4">
            <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Theme</p>
            <ThemeSegmented />
          </div>

          <nav className="mt-4 space-y-0.5 border-t pt-4" aria-label="About and legal">
            <Row to={feedbackHref(pathname)} label="Send feedback" icon={MessageSquareText} onGo={close} />
            <Row to="/about" label="About Ridgeloom" icon={Info} onGo={close} />
            {LEGAL_LINKS.map((l) => (
              <Row key={l.href} to={l.href} label={l.name} onGo={close} />
            ))}
          </nav>

          {user && (
            <button
              type="button"
              onClick={signOut}
              className="mt-4 flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground active:bg-muted"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              Sign out
            </button>
          )}
        </SheetContent>
      </Sheet>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
};

export default AppTopBar;
