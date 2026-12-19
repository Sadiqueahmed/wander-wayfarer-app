import { useState, useEffect } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ProfileSkeleton } from "@/components/layout/RouteSkeletons";
import DeleteAccountCard from "@/components/profile/DeleteAccountCard";
import YourDataCard from "@/components/profile/YourDataCard";
import { supabase } from "@/integrations/supabase/client";
import { Bookmark, Bike, Compass, FileText, Settings, type LucideIcon } from "lucide-react";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileSettings from "@/components/profile/ProfileSettings";
import BlockedPeople from "@/components/profile/BlockedPeople";
import TripTabs from "@/components/profile/TripTabs";
import DocumentVault from "@/components/profile/DocumentVault";
import PermitTracker from "@/components/permits/PermitTracker";
import MyGarage from "@/components/profile/MyGarage";
import MyConvoys from "@/components/profile/MyConvoys";
import MyStories from "@/components/profile/MyStories";
import MyPosts from "@/components/profile/MyPosts";
import FriendRequests from "@/components/profile/FriendRequests";
import RiderSearchPrivacy from "@/components/profile/RiderSearchPrivacy";
import InterestTagsEditor from "@/components/profile/InterestTagsEditor";
import ExplorerPassport from "@/components/profile/ExplorerPassport";
import ContributorCredit from "@/components/profile/ContributorCredit";
import SavedHub from "@/components/profile/SavedHub";
import AppMe from "@/components/app/AppMe";
import { useAuth } from "@/hooks/useAuth";
import { isNative } from "@/lib/native/platform";
import { meTabParam, resolveMeTab, type MeSection, type SettingsPane } from "@/lib/meTabs";
import NotificationSettings from "@/components/profile/NotificationSettings";
import type { User as SupabaseUser } from "@supabase/supabase-js";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const SECTIONS: { id: MeSection; label: string; icon: LucideIcon }[] = [
  { id: "trips", label: "Trips", icon: Compass },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "garage", label: "Garage", icon: Bike },
  { id: "saved", label: "Saved", icon: Bookmark },
  { id: "settings", label: "Settings", icon: Settings },
];

const PANES: { id: SettingsPane; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "notifications", label: "Notifications" },
  { id: "interests", label: "Interests" },
  { id: "friends", label: "Friends" },
  { id: "blocked", label: "Blocked" },
];

const Profile = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { tab: pathTab } = useParams();
  const queryTab = searchParams.get("tab");
  const { section, pane } = resolveMeTab(queryTab ?? pathTab);
  // The app (P11.8 B7, 18-me): /me is a hub of rows, and each section is its own
  // screen at /me/<section> with a back button. The website keeps its tab strip.
  const app = isNative();
  const { user: authUser } = useAuth();

  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [trips, setTrips] = useState<any[]>([]);
  const [diaryCount, setDiaryCount] = useState(0);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    setUser(session.user);
    await Promise.all([
      fetchProfile(session.user.id),
      fetchTrips(session.user.id),
      fetchDiaryCount(session.user.id),
    ]);
    setLoading(false);
  };

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).single();
    if (data) setProfile(data);
  };

  const fetchTrips = async (userId: string) => {
    const { data } = await supabase
      .from("trips")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (data) setTrips(data);
  };

  const fetchDiaryCount = async (userId: string) => {
    const { count } = await (supabase as any)
      .from("trip_diary_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
    setDiaryCount(count || 0);
  };

  const go = (next: MeSection, nextPane: SettingsPane = "profile") =>
    app
      ? navigate(`/me/${meTabParam({ section: next, pane: nextPane })}`, { replace: true })
      : setSearchParams({ tab: meTabParam({ section: next, pane: nextPane }) }, { replace: true });

  // Old app links (`/me?tab=friends`, from notifications and the settings sheet) open that screen.
  if (app && queryTab) {
    const rest = new URLSearchParams(searchParams);
    rest.delete("tab");
    const qs = rest.toString();
    return <Navigate to={`/me/${meTabParam(resolveMeTab(queryTab))}${qs ? `?${qs}` : ""}`} replace />;
  }

  if (app && !pathTab && authUser) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <AppMe user={authUser} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <ProfileSkeleton />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Clears the fixed header (h-16, lg 4.5rem) with room to breathe. */}
      <div className={app ? "px-4 pt-[4.5rem] pb-8" : "container mx-auto px-4 pt-20 pb-8 sm:pb-12 lg:pt-24"}>
        <motion.div
          className="max-w-5xl mx-auto space-y-6"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          {/* In the app the header lives on the hub; Profile and account keeps it, to change your photos.
              Its own sub-screens (Notifications, Friends …) open straight to their content (N1). */}
          {(!app || (section === "settings" && pane === "profile")) && (
            <ProfileHeader
              user={user!}
              profile={profile}
              trips={trips}
              diaryCount={diaryCount}
              onProfileUpdate={() => fetchProfile(user!.id)}
            />
          )}

          {/* Section switcher: scrolls sideways on phones, five equal columns from sm up.
              Sticks just under the fixed header (64px when scrolled, phones included), not behind it. */}
          {!app && (
          <div
            className="sticky top-16 z-20 py-2 -mx-4 px-4 sm:mx-0 sm:px-0 bg-[hsl(var(--background)/0.9)] backdrop-blur-[14px] backdrop-saturate-150"
            data-testid="me-sections"
          >
            <div
              role="tablist"
              aria-label="Your profile"
              className="flex sm:grid sm:grid-cols-5 gap-1 p-1 rounded-2xl border border-foreground/[0.08] bg-muted overflow-x-auto no-scrollbar"
            >
              {SECTIONS.map(({ id, label, icon: Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => go(id)}
                    className={`flex shrink-0 items-center justify-center gap-2 min-h-11 px-4 sm:px-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                      active ? "bg-card text-foreground shadow-[var(--shadow-sm)]" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-primary" : ""}`} />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          )}

          <motion.div
            key={section}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="space-y-8"
            role="tabpanel"
          >
            {section === "trips" && (
              <>
                <TripTabs
                  trips={trips}
                  userId={user!.id}
                  onTripsChange={() => {
                    fetchTrips(user!.id);
                    fetchDiaryCount(user!.id);
                  }}
                />
                <MyConvoys userId={user!.id} />
                <MyPosts userId={user!.id} />
                <MyStories />
                <ExplorerPassport trips={trips} />
                <ContributorCredit userId={user!.id} own />
              </>
            )}

            {section === "documents" && (
              <>
                <PermitTracker userId={user!.id} />
                <DocumentVault userId={user!.id} />
              </>
            )}

            {section === "garage" && <MyGarage userId={user!.id} />}

            {section === "saved" && <SavedHub userId={user!.id} />}

            {section === "settings" && (
              <div className="space-y-6">
                {(!app || pane === "profile") && (
                <div className="flex max-w-full w-fit items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl bg-muted/60">
                  {PANES.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => go("settings", id)}
                      aria-pressed={pane === id}
                      className={`shrink-0 whitespace-nowrap min-h-10 px-3 desk:min-h-9 rounded-lg text-sm font-semibold transition-all ${
                        pane === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                )}

                {pane === "profile" && (
                  <div className="space-y-6">
                    <ProfileSettings user={user!} profile={profile} onProfileUpdate={() => fetchProfile(user!.id)} />
                    <YourDataCard userId={user!.id} email={user!.email} />
                    <DeleteAccountCard userId={user!.id} email={user!.email} />
                  </div>
                )}

                {pane === "notifications" && <NotificationSettings userId={user!.id} />}

                {pane === "interests" && (
                  <InterestTagsEditor
                    userId={user!.id}
                    initialTags={profile?.interest_tags || []}
                    onUpdate={() => fetchProfile(user!.id)}
                  />
                )}

                {pane === "friends" && (
                  <div className="space-y-6">
                    <FriendRequests userId={user!.id} />
                    <RiderSearchPrivacy userId={user!.id} />
                  </div>
                )}

                {pane === "blocked" && <BlockedPeople />}
              </div>
            )}
          </motion.div>
        </motion.div>
      </div>

      <Footer />
    </div>
  );
};

export default Profile;
