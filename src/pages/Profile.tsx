import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground text-sm">Loading your profile…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8 sm:py-12">
        <div className="max-w-4xl mx-auto">
          <ProfileHeader user={user!} profile={profile} trips={trips} diaryCount={diaryCount} onProfileUpdate={() => fetchProfile(user!.id)} />

          <Tabs defaultValue={defaultTab} className="space-y-6">
            <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
              <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-8 gap-0.5">
                <TabsTrigger value="trips" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <Route className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">My</span> Trips
                </TabsTrigger>
                <TabsTrigger value="friends" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Friends</span>
                </TabsTrigger>
                <TabsTrigger value="rides" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Rides</span>
                </TabsTrigger>
                <TabsTrigger value="garage" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <Bike className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Garage</span>
                </TabsTrigger>
                <TabsTrigger value="interests" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Match</span>
                </TabsTrigger>
                <TabsTrigger value="profile" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Settings</span>
                </TabsTrigger>
                <TabsTrigger value="permits" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline">Permits</span>
                </TabsTrigger>
                <TabsTrigger value="documents" className="gap-1 text-xs sm:text-sm px-2 sm:px-3">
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
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Profile;
