/**
 * /community (P6.1): Feed · Rides & Trips · Explorer Match (P6.4) · Clubs · Stories.
 * The tab lives in `?tab=` (feed has none) so each tab can be linked and survives a refresh.
 */
import { useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { BookOpen, Bike, Compass, Plus, Sparkles, Users } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/design";
import HearthExpeditionFeed from "@/components/hearth/HearthExpeditionFeed";
import HearthRidesHub from "@/components/hearth/HearthRidesHub";
import CommunityClubs from "@/components/hearth/CommunityClubs";
import CommunityStories from "@/components/hearth/CommunityStories";
import ExplorerMatch from "@/components/hearth/ExplorerMatch";
import HearthScoutModal from "@/components/hearth/HearthScoutModal";
import { COMMUNITY_TABS, communityTabSearch, readCommunityTab, type CommunityTab } from "@/lib/community/tabs";
import { cn } from "@/lib/utils";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const ICONS: Record<CommunityTab, typeof Compass> = {
  feed: Compass,
  rides: Bike,
  match: Sparkles,
  clubs: Users,
  stories: BookOpen,
};

/** Hello in the region's languages: the warmth of the old Hearth banner, kept as one line. */
const GREETINGS = ["নমস্কাৰ", "Khublei", "ꯈꯨꯔꯨꯃꯖꯔꯤ", "བཀྲ་ཤིས་བདེ་ལེགས", "Kene ase", "Chibai"];

const PANELS: Record<CommunityTab, () => JSX.Element> = {
  feed: HearthExpeditionFeed,
  rides: HearthRidesHub,
  match: ExplorerMatch,
  clubs: CommunityClubs,
  stories: CommunityStories,
};

const Community = () => {
  const [params, setParams] = useSearchParams();
  const tab = readCommunityTab(params.get("tab"));
  const [scoutOpen, setScoutOpen] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (next: CommunityTab, focus = false) => {
    setParams(communityTabSearch(next, params), { replace: true, preventScrollReset: true });
    if (focus) tabRefs.current[next]?.focus();
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = COMMUNITY_TABS.findIndex((t) => t.key === tab);
    const last = COMMUNITY_TABS.length - 1;
    const to =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (to === null) return;
    e.preventDefault();
    select(COMMUNITY_TABS[to].key, true);
  };

  const Panel = PANELS[tab];

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Community: rides, clubs and road stories from Northeast India"
        description="Share road notes, join group rides and trips, find biker clubs and read travellers' stories from all 8 Northeast states."
      />
      <Header />

      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Community"
          title="You're never a stranger in the Northeast"
          description="Share road notes, ride together, find a club and read stories from the people who travel these roads."
          className="max-w-5xl"
        >
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-primary" aria-label="Hello in the languages of the Northeast">
            {GREETINGS.map((g) => (
              <span key={g}>{g}</span>
            ))}
          </p>
        </PageHeader>

        <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-16 sm:px-6">
          <div
            role="tablist"
            aria-label="Community sections"
            onKeyDown={onKeyDown}
            className="sticky top-16 z-20 -mx-4 flex gap-1 overflow-x-auto border-b border-border bg-background/95 px-4 backdrop-blur scrollbar-hide sm:mx-0 sm:px-0 lg:top-[4.5rem]"
          >
            {COMMUNITY_TABS.map(({ key, label }) => {
              const Icon = ICONS[key];
              const active = key === tab;
              return (
                <button
                  key={key}
                  ref={(el) => (tabRefs.current[key] = el)}
                  id={`community-tab-${key}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls="community-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => select(key)}
                  className={cn(
                    "-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-sm font-medium transition-colors sm:px-4",
                    active
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="hidden h-4 w-4 sm:block" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>

          <motion.div
            key={tab}
            id="community-panel"
            role="tabpanel"
            aria-labelledby={`community-tab-${tab}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <Panel />
          </motion.div>
        </div>
      </div>

      {/* Share a tip about a place (Northeast Scout). */}
      <motion.button
        type="button"
        onClick={() => setScoutOpen(true)}
        aria-label="Share a tip"
        className="fixed fab-offset-2 right-4 z-40 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-primary-foreground shadow-lg transition-shadow hover:shadow-xl sm:px-5 md:right-6"
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.5, ease: EASE }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span className="hidden text-sm font-medium sm:inline">Share a tip</span>
      </motion.button>

      <HearthScoutModal isOpen={scoutOpen} onClose={() => setScoutOpen(false)} />

      <Footer />
    </div>
  );
};

export default Community;
