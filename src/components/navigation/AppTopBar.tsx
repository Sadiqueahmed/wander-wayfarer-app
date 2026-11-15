/**
 * The Android app's top bar (P11.7), in place of the website header.
 * Tab screens: the title, then SOS, search, notifications and your account.
 * Other screens: a back arrow and the title. No logo strip, hover effects or
 * hamburger; everything the website menu and footer held lives in the account sheet.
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
  Route,
  Search,
  ShieldCheck,
  UserCircle,
  type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { forgetPush } from "@/lib/native/push";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useNotificationsLive } from "@/hooks/useNotifications";
import { appTitle, isAppTabRoot } from "@/config/navigation";
import { historyIndex, parentOf } from "@/lib/native/backButton";
import { LEGAL_LINKS } from "@/lib/legal";
import NotificationsBell from "@/components/navigation/NotificationsBell";
import SearchDialog from "@/components/navigation/SearchDialog";
import SosButton from "@/components/road/SosButton";
import { ThemeSegmented } from "@/components/navigation/ThemeToggle";
import { toast } from "sonner";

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

function Row({ to, label, icon: Icon, onGo }: { to: string; label: string; icon?: LucideIcon; onGo: () => void }) {
  return (
    <Link to={to} onClick={onGo} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground active:bg-muted">
      {Icon && <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
      <span className="flex-1">{label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground/60" aria-hidden="true" />
    </Link>
  );
}

const AppTopBar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  useNotificationsLive();
  const docTitle = useDocumentTitle();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState<{ full_name?: string | null; avatar_url?: string | null } | null>(null);

  const root = isAppTabRoot(pathname);
  const title = appTitle(pathname, docTitle);

  useEffect(() => {
    if (!user) return setProfile(null);
    let cancelled = false;
    supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) setProfile(data);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const goBack = () => (historyIndex() > 0 ? navigate(-1) : navigate(parentOf(pathname), { replace: true }));
  const close = () => setMenuOpen(false);

  const signOut = async () => {
    close();
    await forgetPush().catch(() => undefined);
    await supabase.auth.signOut();
    toast("Signed out");
    navigate("/", { replace: true });
  };

  const initial = (profile?.full_name || user?.email || "?").charAt(0).toUpperCase();

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background">
      <div className="flex h-14 items-center gap-1 px-2">
        {root ? (
          pathname === "/" ? (
            <span className="flex items-center gap-2 px-2" aria-label="Ridgeloom">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-display text-base text-primary-foreground" aria-hidden="true">
                R
              </span>
              <span className="text-lg font-semibold tracking-tight text-foreground" aria-hidden="true">
                Ridgeloom
              </span>
            </span>
          ) : (
            <h1 className="truncate px-2 text-lg font-semibold tracking-tight text-foreground">{title}</h1>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={goBack}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground active:bg-muted"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <p className="min-w-0 truncate text-base font-semibold text-foreground" aria-live="polite">
              {title}
            </p>
          </>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <SosButton className="mr-1 px-2.5" />
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-full text-foreground active:bg-muted"
            aria-label="Search"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>
          {user && <NotificationsBell className="text-foreground" />}
          {root && (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-full active:bg-muted"
              aria-label="Account and more"
              aria-expanded={menuOpen}
            >
              {user ? (
                <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                  <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                  <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">{initial}</AvatarFallback>
                </Avatar>
              ) : (
                <UserCircle className="h-6 w-6 text-foreground" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="right" className="flex w-[85vw] max-w-sm flex-col overflow-y-auto bg-background p-4 pt-8">
          <SheetTitle className="sr-only">Account and more</SheetTitle>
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
            {user && <Row to="/host" label="Host dashboard" icon={LayoutDashboard} onGo={close} />}
            {isAdmin && <Row to="/admin" label="Review submissions" icon={ShieldCheck} onGo={close} />}
          </nav>

          <div className="mt-4 border-t pt-4">
            <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">Theme</p>
            <ThemeSegmented />
          </div>

          <nav className="mt-4 space-y-0.5 border-t pt-4" aria-label="About and legal">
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
