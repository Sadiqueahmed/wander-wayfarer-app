import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { User, Route, ShieldAlert, FileText, Bike, MapPin, Users, Sparkles } from "lucide-react";
import ProfileHeader from "@/components/profile/ProfileHeader";
import ProfileSettings from "@/components/profile/ProfileSettings";
import TripTabs from "@/components/profile/TripTabs";
import DocumentVault from "@/components/profile/DocumentVault";
import PermitStatusTracker from "@/components/profile/PermitStatusTracker";
import MyGarage from "@/components/profile/MyGarage";
import MyRides from "@/components/profile/MyRides";
import FriendRequests from "@/components/profile/FriendRequests";
import InterestTagsEditor from "@/components/profile/InterestTagsEditor";
import type { User as SupabaseUser } from "@supabase/supabase-js";

const Profile = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "trips";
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

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: "#FAF7F2" }}>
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
              style={{ borderColor: "hsl(38, 75%, 48%)", borderTopColor: "transparent" }}
            />
            <p className="text-sm" style={{ color: "hsl(35, 15%, 55%)" }}>Loading your profile…</p>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "#FAF7F2" }}>
      <Header />

      <main className="container mx-auto px-4 py-8 sm:py-12">
        <motion.div
          className="max-w-4xl mx-auto"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <ProfileHeader user={user!} profile={profile} trips={trips} diaryCount={diaryCount} onProfileUpdate={() => fetchProfile(user!.id)} />

          <Tabs defaultValue={defaultTab} className="space-y-6">
            <div
              className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 sticky top-0 z-20 py-2"
              style={{
                background: "rgba(250, 247, 242, 0.88)",
                backdropFilter: "blur(14px) saturate(1.5)",
                WebkitBackdropFilter: "blur(14px) saturate(1.5)",
              }}
            >
              <TabsList
                className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-8 gap-0.5 p-1 rounded-xl"
                style={{
                  background: "hsl(35, 20%, 93%)",
                }}
              >
                <TabsTrigger value="trips" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Route className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">My</span> Trips
                </TabsTrigger>
                <TabsTrigger value="friends" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Friends</span>
                </TabsTrigger>
                <TabsTrigger value="rides" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Rides</span>
                </TabsTrigger>
                <TabsTrigger value="garage" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Bike className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Garage</span>
                </TabsTrigger>
                <TabsTrigger value="interests" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Match</span>
                </TabsTrigger>
                <TabsTrigger value="profile" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Settings</span>
                </TabsTrigger>
                <TabsTrigger value="permits" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Permits</span>
                </TabsTrigger>
                <TabsTrigger value="documents" className="gap-1 text-xs sm:text-sm px-2 sm:px-3 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Docs</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="trips">
              <TripTabs
                trips={trips}
                userId={user!.id}
                onTripsChange={() => {
                  fetchTrips(user!.id);
                  fetchDiaryCount(user!.id);
                }}
              />
            </TabsContent>

            <TabsContent value="friends">
              <FriendRequests userId={user!.id} />
            </TabsContent>

            <TabsContent value="rides">
              <MyRides userId={user!.id} />
            </TabsContent>

            <TabsContent value="garage">
              <MyGarage userId={user!.id} />
            </TabsContent>

            <TabsContent value="interests">
              <InterestTagsEditor
                userId={user!.id}
                initialTags={profile?.interest_tags || []}
                onUpdate={() => fetchProfile(user!.id)}
              />
            </TabsContent>

            <TabsContent value="profile">
              <ProfileSettings
                user={user!}
                profile={profile}
                onProfileUpdate={() => fetchProfile(user!.id)}
              />
            </TabsContent>

            <TabsContent value="permits">
              <PermitStatusTracker userId={user!.id} />
            </TabsContent>

            <TabsContent value="documents">
              <DocumentVault userId={user!.id} />
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>

      <Footer />
    </div>
  );
};

export default Profile;
