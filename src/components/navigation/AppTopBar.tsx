/**
 * The Android app's top bar (P11.7; v2 frame P11.8 A2a), in place of the website header.
 * Tab screens: a large Manrope title that settles into the bar on scroll, and only
 * that screen's buttons (Home/Explore: search + notifications; Ride: search;
 * Community: search + messages; Me: settings). Other screens: back, title, search.
 * No hamburger: everything the website menu and footer held lives in the settings
 * sheet behind the gear on Me (on Home for guests, who can't open Me).
 */
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BedDouble,
  BellRing,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CloudDownload,
  FileCheck2,
  FileText,
  Info,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessageSquareText,
  Route,
  Search,
  Settings,
  Share2,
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
import { openGuide } from "@/lib/guide";
import SearchDialog from "@/components/navigation/SearchDialog";
import { toast } from "sonner";
import BrandMark from "@/components/brand/BrandMark";
import markCream from "@/assets/brand/mark-cream.svg";
import { ListGroup, ListRow } from "@/components/app/ListRow";
import { cn } from "@/lib/utils";
import { greeting } from "@/lib/homeTrip";
import { useAppChromeState } from "@/lib/native/appChrome";
import { useAppConfig } from "@/hooks/useAppConfig";
import type { Feature } from "@/lib/appConfig";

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
/**
 * The page's <title>, but only once the current screen has set it. While a new
 * screen loads, document.title still holds the last screen's, which the bar
 * used to show (R1.61b): until it changes, this returns "" and the bar falls
 * back to the tab's name.
 */
function useDocumentTitle(pathname: string): string {
  const path = useRef(pathname);
  path.current = pathname;
  const [seen, setSeen] = useState(() => ({ title: document.title, path: pathname }));
  useEffect(() => {
    let last = document.title;
    const update = () => {
      if (document.title === last) return;
      last = document.title;
      setSeen({ title: last, path: path.current });
    };
    const obs = new MutationObserver(update);
    obs.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => obs.disconnect();
  }, []);
  return seen.path === pathname ? seen.title : "";
}

const MORE: { to: string; label: string; icon: LucideIcon; feature?: Feature }[] = [
  { to: "/plan", label: "Plan a trip", icon: Route },
  { to: "/stays", label: "Stays", icon: BedDouble, feature: "stays" },
  { to: "/festivals", label: "Festivals", icon: CalendarDays },
  { to: "/permits", label: "Permits", icon: FileCheck2 },
  { to: "/stories", label: "Stories", icon: BookOpen, feature: "stories" },
  { to: "/offline", label: "Offline trips", icon: CloudDownload },
];

const AppTopBar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, profile, initial } = useMyProfile();
  const { isAdmin } = useIsAdmin();
  useNotificationsLive();
  const { paused } = useAppConfig().config;
  const docTitle = useDocumentTitle(pathname);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Unread count for the Messages row: loaded only while the sheet is open (it reads every message).
  const { totalUnread } = useConversations(menuOpen ? user?.id : null);

  const root = isAppTabRoot(pathname);
  const scrolled = useScrolled();
  // Screens with a photo header (Home, place and stay pages; P11.8 B2/B3): the bar
  // floats clear over the photo until you scroll past it.
  const chrome = useAppChromeState();
  const pastPhoto = useScrolled(chrome.photoHeader?.solidAfter ?? 8);
  const overPhoto = !!chrome.photoHeader && !pastPhoto;
  const title = chrome.title ?? appTitle(pathname, docTitle);
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];


  const goBack = () => (historyIndex() > 0 ? navigate(-1) : navigate(parentOf(pathname), { replace: true }));
  const close = () => setMenuOpen(false);

  const signOut = async () => {
    close();
    await forgetPush().catch(() => undefined);
    await supabase.auth.signOut();
    toast("Signed out");
    navigate("/", { replace: true });
  };

  const iconBtn = cn(
    "flex h-11 w-11 items-center justify-center rounded-full transition-colors",
    overPhoto ? "bg-black/35 text-white backdrop-blur-md active:bg-black/50" : "bg-transparent text-foreground active:bg-muted",
  );
  const searchBtn = (
    <button type="button" onClick={chrome.onSearch ?? (() => setSearchOpen(true))} className={iconBtn} aria-label={chrome.onSearch ? "Find riders" : "Search"}>
      <Search className="h-5 w-5" aria-hidden="true" />
    </button>
  );

  if (chrome.hideBar) return null;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200",
        overPhoto ? "bg-transparent" : "bg-background",
        scrolled ? "border-border/60" : "border-transparent",
      )}
      data-scrolled={scrolled || undefined}
      data-over-photo={overPhoto || undefined}
    >
      <div className="flex h-14 items-center gap-1 px-2">
        {root ? (
          pathname === "/" ? (
            user ? (
              // 02-home: the greeting and your first name, where the title would be.
              <p className={cn("min-w-0 px-3 leading-tight", overPhoto ? "text-white" : "text-foreground")} data-testid="home-greeting">
                <span className={cn("block text-[0.8125rem]", overPhoto ? "text-white/80" : "text-muted-foreground")}>{greeting()}</span>
                <span className="block truncate font-display text-[1.375rem] leading-tight">{firstName || "Rider"}</span>
              </p>
            ) : (
              <span className="flex items-center gap-2 px-2" aria-label="Ridgeloom">
                {overPhoto ? (
                  <img src={markCream} alt="" aria-hidden="true" width={40} height={31} className="h-[25px] w-8" />
                ) : (
                  <BrandMark className="h-8" />
                )}
                <span className={cn("font-brand text-xl", overPhoto ? "text-white" : "text-foreground")} aria-hidden="true">
                  ridgeloom
                </span>
              </span>
            )
          ) : (
            // A large title that settles into the bar once the screen scrolls (v2 mockup).
            <h1
              className={cn(
                "origin-left truncate px-2 font-display leading-none tracking-tight text-foreground transition-[font-size] duration-200 ease-out",
                scrolled ? "text-xl" : "text-[1.75rem]",
                // Me (18-me) opens on your cover photo: the title comes in once the bar is solid.
                overPhoto && "opacity-0",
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
            {/* Over a photo the screen's own big title shows; the bar's title comes in once it's solid. */}
            <p className={cn("min-w-0 truncate font-display text-lg text-foreground transition-opacity", (overPhoto || (chrome.largeTitle && !scrolled)) && "opacity-0")} aria-live="polite">
              {title}
            </p>
          </>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {/* SOS is the big Get help now on the Ride tab (R1.58) and a long press of the Ride tab, not on any bar. */}
          {/* 03-home-guest: a Sign in pill on Home. */}
          {pathname === "/" && !user && (
            <Link
              to="/auth?redirect=%2F"
              className={cn(
                "mr-1 inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold",
                overPhoto ? "bg-black/45 text-white backdrop-blur-md" : "bg-muted text-foreground",
              )}
            >
              Sign in
            </Link>
          )}
          {chrome.barAction?.(iconBtn)}
          {chrome.onShare ? (
            <button type="button" onClick={chrome.onShare} className={iconBtn} aria-label="Share">
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            pathname !== "/me" && !(pathname === "/" && !user) && searchBtn
          )}
          {pathname === "/community" && user && !paused.includes("messages") && (
            <Link to="/messages" className={iconBtn} aria-label="Messages">
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
          {user && (pathname === "/" || pathname === "/explore") && (
            <NotificationsBell className={overPhoto ? "h-11 w-11 bg-black/35 text-white backdrop-blur-md hover:bg-black/50 hover:text-white" : "text-foreground"} />
          )}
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

          {/* Grouped rows, as on the 18-me mockup (P11.8 A2b). */}
          <nav className="mt-5" aria-label="More">
            <ListGroup title="Ride and plan">
              {MORE.filter((m) => !m.feature || !paused.includes(m.feature)).map((m) => (
                <ListRow key={m.to} to={m.to} label={m.label} icon={m.icon} onClick={close} />
              ))}
            </ListGroup>
            {user && (
              <ListGroup title="You" className="mt-5">
                {!paused.includes("messages") && <ListRow to="/messages" label="Messages" icon={MessageCircle} badge={totalUnread} onClick={close} />}
                <ListRow to="/me/friends" label="Friends" icon={Users} onClick={close} />
                <ListRow to="/me/notifications" label="Notification settings" hint="What buzzes your phone, quiet hours" icon={BellRing} onClick={close} />
                {!paused.includes("stays") && <ListRow to="/host" label="Host dashboard" icon={LayoutDashboard} onClick={close} />}
                {isAdmin && <ListRow to="/admin" label="Review submissions" icon={ShieldCheck} onClick={close} />}
              </ListGroup>
            )}
          </nav>


          <nav className="mt-5" aria-label="About and legal">
            <ListGroup title="About">
              {/* The guide lives here in the app, off every screen (owner, R1.61a). */}
              <ListRow
                label="Ask the guide"
                hint="Questions about the app, permits or the roads"
                icon={BookOpen}
                onClick={() => {
                  close();
                  openGuide();
                }}
              />
              <ListRow to={feedbackHref(pathname)} label="Send feedback" icon={MessageSquareText} onClick={close} />
              <ListRow to="/about" label="About Ridgeloom" icon={Info} onClick={close} />
              {LEGAL_LINKS.map((l) => (
                <ListRow key={l.href} to={l.href} label={l.name} icon={FileText} onClick={close} />
              ))}
            </ListGroup>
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
