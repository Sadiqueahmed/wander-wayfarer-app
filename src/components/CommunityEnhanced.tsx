import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CommunityFeed from "./community/CommunityFeed";
import GroupTripsList from "./community/GroupTripsList";
import PhotoGallery from "./community/PhotoGallery";
import CommunitiesTab from "./community/CommunitiesTab";
import ReachLeaderboard from "./community/ReachLeaderboard";
import BikerhoodTab from "./community/bikerhood/BikerhoodTab";
import BadgeShowcase from "./community/BadgeShowcase";
import MatchTab from "./community/MatchTab";
import CommunityLeftRail, { CommunitySection } from "./community/CommunityLeftRail";
import CommunityRightSidebar from "./community/CommunityRightSidebar";
import { usePresence } from "@/hooks/usePresence";

const travelChallenges = [
  { title: "Northeast Explorer", description: "Visit all 8 Northeast states", progress: 60, reward: "₹5,000 voucher" },
  { title: "Wildlife Enthusiast", description: "Spot 10 different wildlife species", progress: 80, reward: "Safari gear" },
  { title: "Cultural Ambassador", description: "Visit 5 tribal festivals", progress: 40, reward: "Cultural tour discount" },
  { title: "Photo Contest Winner", description: "Get 500+ likes on a photo", progress: 75, reward: "Professional photography workshop" },
];

const SECTION_TITLES: Record<CommunitySection, string> = {
  feed: "Feed",
  match: "Match",
  communities: "Groups",
  bikerhood: "Bikerhood",
  trips: "Group Trips",
  photos: "Photos",
  badges: "Badges",
  challenges: "Challenges",
  leaderboard: "Rankings",
};

const isSection = (v: string): v is CommunitySection =>
  ["feed","match","communities","bikerhood","trips","photos","badges","challenges","leaderboard"].includes(v);

const CommunityEnhanced = () => {
  const [composerText, setComposerText] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const tagFilter = searchParams.get("tag");
  const [section, setSection] = useState<CommunitySection>(() => {
    if (typeof window === "undefined") return "feed";
    const hash = window.location.hash.replace("#", "");
    return isSection(hash) ? hash : "feed";
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  usePresence();

  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (isSection(hash)) setSection(hash);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // When a tag filter is set via URL, ensure the Feed section is shown.
  useEffect(() => {
    if (tagFilter && section !== "feed") {
      setSection("feed");
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#feed`);
      }
    }
  }, [tagFilter, section]);

  const clearTag = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("tag");
    setSearchParams(next, { replace: true });
  };

  const changeSection = (s: CommunitySection) => {
    setSection(s);
    setMobileNavOpen(false);
    if (typeof window !== "undefined") {
      const search = window.location.search;
      window.history.replaceState(null, "", `${window.location.pathname}${search}#${s}`);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderSection = () => {
    switch (section) {
      case "feed":
        return (
          <CommunityFeed
            composerInitialText={composerText}
            onComposerClear={() => setComposerText("")}
            tagFilter={tagFilter}
            onClearTag={clearTag}
          />
        );
      case "match": return <MatchTab />;
      case "communities": return <CommunitiesTab />;
      case "bikerhood": return <BikerhoodTab />;
      case "trips": return <GroupTripsList />;
      case "photos": return <PhotoGallery />;
      case "badges": return <BadgeShowcase />;
      case "leaderboard": return <ReachLeaderboard />;
      case "challenges":
        return (
          <div className="grid md:grid-cols-2 gap-6">
            {travelChallenges.map((challenge, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{challenge.title}</CardTitle>
                    <Badge variant="outline">{challenge.progress}% Complete</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">{challenge.description}</p>
                  <div className="space-y-3">
                    <div className="w-full bg-muted rounded-full h-3">
                      <div
                        className="bg-gradient-to-r from-primary to-accent h-3 rounded-full transition-all duration-500"
                        style={{ width: `${challenge.progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Reward:</span>
                      <span className="font-medium text-primary">{challenge.reward}</span>
                    </div>
                    <Button variant="outline" className="w-full">View Details</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Mobile section header */}
      <div className="md:hidden border-b bg-card sticky top-16 z-30">
        <div className="container mx-auto px-4 py-2 flex items-center gap-2">
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[80vw] max-w-xs overflow-y-auto">
              <div className="pt-4">
                <CommunityLeftRail active={section} onChange={changeSection} />
              </div>
            </SheetContent>
          </Sheet>
          <h1 className="font-semibold">{SECTION_TITLES[section]}</h1>
        </div>
      </div>

      <div className="container mx-auto px-4 py-4 sm:py-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[200px_minmax(0,1fr)] md:gap-5 lg:grid-cols-[260px_minmax(0,1fr)_300px] lg:gap-6 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
          {/* Left rail */}
          <div className="hidden md:block">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1">
              <CommunityLeftRail active={section} onChange={changeSection} />
            </div>
          </div>

          {/* Center */}
          <main className="min-w-0">{renderSection()}</main>

          {/* Right sidebar */}
          <div className="hidden lg:block">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1">
              <CommunityRightSidebar />
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default CommunityEnhanced;
