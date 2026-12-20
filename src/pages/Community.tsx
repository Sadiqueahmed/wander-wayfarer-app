/**
 * /community: one community home, feed first (redesign 2026-11-17, slice a).
 * Tabs: Feed · Rides · Clubs, kept in `?tab=` (feed has none) so each can be linked.
 * Phone: a compact title, the tabs, then the panel; the feed carries a Riding
 * soon strip under the composer (slice b). Desktop: three columns, with the
 * tabs, Stories, Saved and your clubs on the left, and Riding soon and
 * festivals coming up on the right.
 * Explorer Match is the small "Riders on your route" card (slice d): right
 * column on desktop, inside Rides on phones; it opens the full view in a sheet.
 * Old links: `?tab=match` opens Rides with that sheet open, `?tab=stories` goes to /stories.
 */
import { NermSlot } from "@/components/nerm/NermBanner";
import { useCallback, useRef, useState, type KeyboardEvent, type MutableRefObject } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Bookmark, BookOpen, Flag, Newspaper, Plus, Users } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import FabLabel from "@/components/FabLabel";
import HearthExpeditionFeed from "@/components/hearth/HearthExpeditionFeed";
import HearthRidesHub from "@/components/hearth/HearthRidesHub";
import CommunityClubs from "@/components/hearth/CommunityClubs";
import HearthScoutModal from "@/components/hearth/HearthScoutModal";
import CommunitySearch from "@/components/community/FindRiders";
import { FestivalsSoonCard, YourClubsCard } from "@/components/community/home/SideCards";
import { RidingSoonSide, RidingSoonStrip } from "@/components/community/home/RidingSoon";
import RidersOnRouteCard from "@/components/community/home/RidersOnRoute";
import { useAuth } from "@/hooks/useAuth";
import { useUpcomingConvoys } from "@/hooks/useConvoys";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  COMMUNITY_TABS,
  communityTabSearch,
  isLegacyMatchTab,
  legacyCommunityRedirect,
  readCommunityTab,
  type CommunityTab,
} from "@/lib/community/tabs";
import { cn } from "@/lib/utils";
import { isNative } from "@/lib/native/platform";
import { useAppChrome } from "@/lib/native/appChrome";
import { AppPostButton, AppRidingSoon } from "@/components/app/AppCommunity";
import { FindRidersSheet } from "@/components/community/FindRiders";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const ICONS: Record<CommunityTab, typeof Flag> = {
  feed: Newspaper,
  rides: Flag,
  clubs: Users,
};

/** Hello in a few of the region's languages: the warmth of the old Hearth banner, kept as one line. */
const GREETINGS = ["নমস্কাৰ", "Khublei", "Kene ase", "Chibai"];

interface TabsProps {
  tab: CommunityTab;
  vertical: boolean;
  ridesSoon: number;
  onSelect: (tab: CommunityTab, focus?: boolean) => void;
  refs: MutableRefObject<Record<string, HTMLButtonElement | null>>;
}

/** WAI-ARIA tabs: a row on phones, a list in the left column on desktop. */
const CommunityTabs = ({ tab, vertical, ridesSoon, onSelect, refs }: TabsProps) => {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = COMMUNITY_TABS.findIndex((t) => t.key === tab);
    const last = COMMUNITY_TABS.length - 1;
    const to =
      e.key === (vertical ? "ArrowDown" : "ArrowRight") ? (i === last ? 0 : i + 1)
      : e.key === (vertical ? "ArrowUp" : "ArrowLeft") ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (to === null) return;
    e.preventDefault();
    onSelect(COMMUNITY_TABS[to].key, true);
  };

  return (
    <div
      role="tablist"
      aria-label="Community sections"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      onKeyDown={onKeyDown}
      className={vertical ? "flex flex-col gap-1" : "flex gap-6"}
    >
      {COMMUNITY_TABS.map(({ key, label }) => {
        const Icon = ICONS[key];
        const active = key === tab;
        const badge = key === "rides" && ridesSoon > 0 ? ridesSoon : null;
        return (
          <button
            key={key}
            ref={(el) => (refs.current[key] = el)}
            id={`community-tab-${key}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls="community-panel"
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(key)}
            className={cn(
              "inline-flex items-center gap-2 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              vertical
                ? cn("min-h-10 w-full rounded-lg px-3 py-2", active ? "bg-muted text-foreground" : "text-foreground/80 hover:bg-muted/70")
                : cn(
                    "-mb-px min-h-11 border-b-2 py-3",
                    active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  ),
            )}
          >
            {vertical && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span className={vertical ? "flex-1 text-left" : undefined}>{label}</span>
            {badge !== null &&
              (vertical ? (
                <span className="text-sm font-normal text-muted-foreground">{badge} soon</span>
              ) : (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  {badge}
                  <span className="sr-only"> riding soon</span>
                </span>
              ))}
          </button>
        );
      })}
    </div>
  );
};

const Community = () => {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get("tab");
  const tab = readCommunityTab(rawTab);
  const desktop = useMediaQuery("(min-width: 1024px)");
  // Phones: "Share a tip" sits in the title row, not floating over posts (R1.31c).
  const phone = useIsMobile();
  const { user } = useAuth();
  const { data: convoys = [] } = useUpcomingConvoys();
  const [scoutOpen, setScoutOpen] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  // The app (P11.8 B6a): the bar's search finds riders and clubs.
  const app = isNative();
  const [findOpen, setFindOpen] = useState(false);
  const openFind = useCallback(() => setFindOpen(true), []);
  useAppChrome(app ? { onSearch: openFind } : null);

  const legacy = legacyCommunityRedirect(rawTab);
  if (legacy) return <Navigate to={legacy} replace />;

  const select = (next: CommunityTab, focus = false) => {
    setParams(communityTabSearch(next, params), { replace: true, preventScrollReset: true });
    if (focus) tabRefs.current[next]?.focus();
  };

  const toMatch = isLegacyMatchTab(rawTab);
  const tabs = <CommunityTabs tab={tab} vertical={desktop} ridesSoon={convoys.length} onSelect={select} refs={tabRefs} />;

  const title = (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl leading-tight text-foreground lg:text-4xl">Community</h1>
        {phone && (
          <button
            type="button"
            onClick={() => setScoutOpen(true)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Plus className="h-4 w-4 text-primary" aria-hidden="true" /> Share a tip
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-primary" aria-label="Hello in the languages of the Northeast">
        {GREETINGS.join(" · ")}
      </p>
    </div>
  );

  const panel = (
    <motion.div
      key={tab}
      id="community-panel"
      role="tabpanel"
      aria-labelledby={`community-tab-${tab}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="min-w-0"
    >
      {tab === "feed" ? (
        app ? (
          <HearthExpeditionFeed app afterComposer={<AppRidingSoon />} />
        ) : (
          <HearthExpeditionFeed afterComposer={desktop ? undefined : <RidingSoonStrip />} />
        )
      ) : tab === "rides" ? (
        <HearthRidesHub afterConvoys={desktop ? undefined : <RidersOnRouteCard autoOpen={toMatch} />} />
      ) : (
        <CommunityClubs />
      )}
    </motion.div>
  );

  const navLink = "flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-base font-medium text-foreground/80 hover:bg-muted/70";

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Community: rides, clubs and road stories from Northeast India"
        description="Share road notes, join group rides and trips, find biker clubs and read travellers' stories from all 8 Northeast states."
      />
      <Header />

      <main className={app ? "pt-14" : "pt-16 lg:pt-[4.5rem]"}>
        {app ? (
          // 15-community: the bar holds the title, search and messages; the tabs sit right under it.
          <div className="pb-24">
            <div className="sticky top-14 z-20 border-b border-border bg-background px-4">{tabs}</div>
            <div className="px-4 pt-4">{panel}</div>
          </div>
        ) : desktop ? (
          <div className="page-wrap grid grid-cols-[15rem_minmax(0,1fr)_18rem] gap-8 pb-16 pt-8 xl:grid-cols-[16rem_minmax(0,1fr)_20rem]">
            <aside aria-label="Community menu and your clubs" className="sticky top-[6.5rem] space-y-5 self-start">
              {title}
              <nav aria-label="Community" className="space-y-1 rounded-2xl border border-border bg-card p-2">
                {tabs}
                <Link to="/stories" className={navLink}>
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /> Stories
                </Link>
                {user && (
                  <Link to="/saved" className={navLink}>
                    <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" /> Saved
                  </Link>
                )}
              </nav>
              <YourClubsCard />
            </aside>
            <div className="mx-auto w-full min-w-0 max-w-[46rem] space-y-5">
              {/* R1.13: find riders and clubs. Above NERM, which is seasonal, so it never moves. */}
              <CommunitySearch desktop />
              <NermSlot compact />
              {panel}
            </div>
            <aside aria-label="Riding soon, riders on your route and festivals" className="space-y-5">
              <RidingSoonSide />
              <RidersOnRouteCard autoOpen={toMatch} />
              <FestivalsSoonCard />
            </aside>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-6">
            <div className="pb-2 pt-5 sm:pt-8">{title}</div>
            <CommunitySearch desktop={false} className="mb-4" />
            <NermSlot compact className="mb-4" />
            <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-border bg-background px-4 sm:-mx-6 sm:px-6">
              {tabs}
            </div>
            {panel}
          </div>
        )}
      </main>

      {app && <AppPostButton />}
      {app && <FindRidersSheet open={findOpen} onOpenChange={setFindOpen} />}

      {/* Share a tip about a place (Northeast Scout). Phones get it in the title row instead. */}
      {!phone && !app && (
        <motion.button
          type="button"
          onClick={() => setScoutOpen(true)}
          aria-label="Share a tip"
          className="group fixed fab-offset-2 right-4 z-40 flex h-12 min-w-12 items-center justify-center rounded-full bg-primary px-4 text-primary-foreground shadow-lg transition-shadow hover:shadow-xl md:right-6"
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.5, ease: EASE }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <FabLabel className="pl-2 pr-1">Share a tip</FabLabel>
        </motion.button>
      )}

      <HearthScoutModal isOpen={scoutOpen} onClose={() => setScoutOpen(false)} />

      <Footer />
    </div>
  );
};

export default Community;
