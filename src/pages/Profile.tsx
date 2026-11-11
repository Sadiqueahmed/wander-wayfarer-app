import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DeleteAccountCard from "@/components/profile/DeleteAccountCard";
import { supabase } from "@/integrations/supabase/client";
import {
  Compass,
  ShieldCheck,
  Bike,
  Settings,
  Route,
  ShieldAlert,
  FileText,
  Wrench,
  Users,
  Sparkles,
} from "lucide-react";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileSettings from "@/components/profile/ProfileSettings";
import BlockedPeople from "@/components/profile/BlockedPeople";
import TripTabs from "@/components/profile/TripTabs";
import DocumentVault from "@/components/profile/DocumentVault";
import PermitTracker from "@/components/permits/PermitTracker";
import MyGarage from "@/components/profile/MyGarage";
import MyRides from "@/components/profile/MyRides";
import FriendRequests from "@/components/profile/FriendRequests";
import InterestTagsEditor from "@/components/profile/InterestTagsEditor";
import ExplorerPassport from "@/components/profile/ExplorerPassport";
import HelpPoints from "@/components/road/HelpPoints";
import type { User as SupabaseUser } from "@supabase/supabase-js";

type PrimaryHub = "expeditions" | "glovebox" | "garage" | "settings";
type GloveboxSubTab = "permits" | "vault" | "recovery";
type GarageSubTab = "garage" | "rides";
type SettingsSubTab = "profile" | "match" | "friends" | "blocked";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

const Profile = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "expeditions";

  // Map legacy tabs to 4 primary hubs
  const resolveInitialHub = (tab: string): PrimaryHub => {
    if (tab === "trips" || tab === "expeditions") return "expeditions";
    if (tab === "permits" || tab === "documents" || tab === "glovebox") return "glovebox";
    if (tab === "garage" || tab === "rides") return "garage";
    if (tab === "profile" || tab === "friends" || tab === "interests" || tab === "settings" || tab === "blocked") return "settings";
    return "expeditions";
  };

  const [activeHub, setActiveHub] = useState<PrimaryHub>(() => resolveInitialHub(rawTab));
  const [gloveboxSubTab, setGloveboxSubTab] = useState<GloveboxSubTab>(() => {
    if (rawTab === "permits") return "permits";
    if (rawTab === "documents") return "vault";
    return "permits";
  });
  const [garageSubTab, setGarageSubTab] = useState<GarageSubTab>(() => {
    if (rawTab === "rides") return "rides";
    return "garage";
  });
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>(() => {
    if (rawTab === "friends") return "friends";
    if (rawTab === "interests") return "match";
    if (rawTab === "blocked") return "blocked";
    return "profile";
  });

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

  const handleHubChange = (hub: PrimaryHub) => {
    setActiveHub(hub);
    setSearchParams({ tab: hub });
  };

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
        <Header />
        <div className="flex items-center justify-center h-96">
          <motion.div
            className="flex flex-col items-center gap-4"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
          >
            <div
              className="h-10 w-10 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "hsl(var(--brand))", borderTopColor: "transparent" }}
            />
            <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
              Loading your explorer credentials…
            </p>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <Header />

      <div className="container mx-auto px-4 py-8 sm:py-12">
        <motion.div
          className="max-w-5xl mx-auto space-y-6"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          {/* 1. Explorer Header Banner */}
          <ProfileHeader
            user={user!}
            profile={profile}
            trips={trips}
            diaryCount={diaryCount}
            onProfileUpdate={() => fetchProfile(user!.id)}
          />

          {/* 2. Clean & Tidy 4-Hub Segmented Switcher */}
          <div
            className="sticky top-0 z-20 py-2 -mx-4 px-4 sm:mx-0 sm:px-0"
            style={{
              background: "hsl(var(--paper) / 0.9)",
              backdropFilter: "blur(14px) saturate(1.5)",
              WebkitBackdropFilter: "blur(14px) saturate(1.5)",
            }}
          >
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl border"
              style={{
                background: "hsl(var(--muted))",
                borderColor: "hsl(var(--foreground) / 0.08)",
              }}
            >
              {/* Hub 1: My Expeditions */}
              <button
                onClick={() => handleHubChange("expeditions")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all"
                style={{
                  background: activeHub === "expeditions" ? "hsl(var(--card))" : "transparent",
                  color: activeHub === "expeditions" ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  boxShadow:
                    activeHub === "expeditions" ? "var(--shadow-sm)" : "none",
                }}
              >
                <Compass className="h-4 w-4 shrink-0 text-primary" />
                <span>My trips</span>
              </button>

              {/* Hub 2: Digital Glovebox & Permits */}
              <button
                onClick={() => handleHubChange("glovebox")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all"
                style={{
                  background: activeHub === "glovebox" ? "hsl(var(--card))" : "transparent",
                  color: activeHub === "glovebox" ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  boxShadow:
                    activeHub === "glovebox" ? "var(--shadow-sm)" : "none",
                }}
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-safe" />
                <span>Documents & permits</span>
              </button>

              {/* Hub 3: Garage & Gear */}
              <button
                onClick={() => handleHubChange("garage")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all"
                style={{
                  background: activeHub === "garage" ? "hsl(var(--card))" : "transparent",
                  color: activeHub === "garage" ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  boxShadow:
                    activeHub === "garage" ? "var(--shadow-sm)" : "none",
                }}
              >
                <Bike className="h-4 w-4 shrink-0 text-river" />
                <span>Garage & Gear</span>
              </button>

              {/* Hub 4: Hearth & Settings */}
              <button
                onClick={() => handleHubChange("settings")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all"
                style={{
                  background: activeHub === "settings" ? "hsl(var(--card))" : "transparent",
                  color: activeHub === "settings" ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  boxShadow:
                    activeHub === "settings" ? "var(--shadow-sm)" : "none",
                }}
              >
                <Settings className="h-4 w-4 shrink-0 text-river" />
                <span>Settings</span>
              </button>
            </div>
          </div>

          {/* ─── Hub 1: My Expeditions & Passport ─── */}
          {activeHub === "expeditions" && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="space-y-8"
            >
              {/* Northeast 8-State Explorer Passport Stamp Book */}
              <ExplorerPassport onPlanRoute={() => navigate("/plan")} />

              {/* Saved & Active Trip Management */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Route className="h-4 w-4 text-primary" />
                    Trip Records & Day-by-Day Itineraries
                  </h3>
                </div>
                <TripTabs
                  trips={trips}
                  userId={user!.id}
                  onTripsChange={() => {
                    fetchTrips(user!.id);
                    fetchDiaryCount(user!.id);
                  }}
                />
              </div>
            </motion.div>
          )}

          {/* ─── Hub 2: Digital Glovebox & Permits ─── */}
          {activeHub === "glovebox" && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="space-y-6"
            >
              {/* Sub-tab Navigation Bar for Glovebox */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 overflow-x-auto scrollbar-hide">
                <button
                  onClick={() => setGloveboxSubTab("permits")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    gloveboxSubTab === "permits"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  e-ILP Permit Tracker
                </button>
                <button
                  onClick={() => setGloveboxSubTab("vault")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    gloveboxSubTab === "vault"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Document Vault (Aadhaar/RC/DL)
                </button>
                <button
                  onClick={() => setGloveboxSubTab("recovery")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    gloveboxSubTab === "recovery"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Emergency Mechanics
                </button>
              </div>

              {/* Sub-tab Content */}
              {gloveboxSubTab === "permits" && (
                <div className="space-y-4">
                  <PermitTracker userId={user!.id} />
                </div>
              )}

              {gloveboxSubTab === "vault" && (
                <div className="space-y-4">
                  <DocumentVault userId={user!.id} />
                </div>
              )}

              {gloveboxSubTab === "recovery" && <HelpPoints />}
            </motion.div>
          )}

          {/* ─── Hub 3: Garage & Gear ─── */}
          {activeHub === "garage" && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="space-y-6"
            >
              {/* Sub-tab switcher */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-muted/60 w-fit">
                <button
                  onClick={() => setGarageSubTab("garage")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    garageSubTab === "garage"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  My Garage (Vehicles & Specs)
                </button>
                <button
                  onClick={() => setGarageSubTab("rides")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    garageSubTab === "rides"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  My Group Rides & Convoys
                </button>
              </div>

              {garageSubTab === "garage" && <MyGarage userId={user!.id} />}
              {garageSubTab === "rides" && <MyRides userId={user!.id} />}
            </motion.div>
          )}

          {/* ─── Hub 4: Hearth & Settings ─── */}
          {activeHub === "settings" && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="space-y-6"
            >
              {/* Sub-tab switcher */}
              <div className="flex max-w-full items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-xl bg-muted/60 w-fit">
                <button
                  onClick={() => setSettingsSubTab("profile")}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    settingsSubTab === "profile"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Profile & Credentials
                </button>
                <button
                  onClick={() => setSettingsSubTab("match")}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    settingsSubTab === "match"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Explorer Match Tags
                </button>
                <button
                  onClick={() => setSettingsSubTab("friends")}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    settingsSubTab === "friends"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Rider Friend Requests
                </button>
                <button
                  onClick={() => setSettingsSubTab("blocked")}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    settingsSubTab === "blocked"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Blocked
                </button>
              </div>

              {settingsSubTab === "profile" && (
                <div className="space-y-6">
                  <ProfileSettings
                    user={user!}
                    profile={profile}
                    onProfileUpdate={() => fetchProfile(user!.id)}
                  />
                  <DeleteAccountCard userId={user!.id} email={user!.email} />
                </div>
              )}

              {settingsSubTab === "match" && (
                <InterestTagsEditor
                  userId={user!.id}
                  initialTags={profile?.interest_tags || []}
                  onUpdate={() => fetchProfile(user!.id)}
                />
              )}

              {settingsSubTab === "friends" && <FriendRequests userId={user!.id} />}

              {settingsSubTab === "blocked" && <BlockedPeople />}
            </motion.div>
          )}
        </motion.div>
      </div>

      <Footer />
    </div>
  );
};

export default Profile;
