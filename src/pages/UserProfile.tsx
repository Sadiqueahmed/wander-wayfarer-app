import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import {
  MapPin, Calendar, CheckCircle2, Route, Users, UserPlus, UserCheck, Bike, Star
} from "lucide-react";

interface PublicProfile {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  location: string | null;
  is_verified: boolean;
  completed_trips_count: number;
  eco_points: number | null;
  created_at: string;
}

const UserProfile = () => {
  const { userId } = useParams<{ userId: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [mutualCommunities, setMutualCommunities] = useState<{ id: string; name: string }[]>([]);
  const [badges, setBadges] = useState<{ name: string; icon: string; color: string }[]>([]);
  const [tripsCount, setTripsCount] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setCurrentUserId(data.session?.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!userId) return;
    fetchAll();
  }, [userId, currentUserId]);

  const fetchAll = async () => {
    setLoading(true);
    const [profileRes, followersRes, followingRes, badgesRes, tripsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId!).single(),
      supabase.from("user_follows").select("id", { count: "exact", head: true }).eq("following_id", userId!),
      supabase.from("user_follows").select("id", { count: "exact", head: true }).eq("follower_id", userId!),
      supabase.from("user_badges").select("*, biker_badges(name, icon, color)").eq("user_id", userId!),
      supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", userId!).eq("is_public", true),
    ]);

    if (profileRes.data) setProfile(profileRes.data as any);
    setFollowersCount(followersRes.count || 0);
    setFollowingCount(followingRes.count || 0);
    setTripsCount(tripsRes.count || 0);

    if (badgesRes.data) {
      setBadges((badgesRes.data as any[]).map((b: any) => ({
        name: b.biker_badges?.name || "Badge",
        icon: b.biker_badges?.icon || "shield",
        color: b.biker_badges?.color || "#FB923C",
      })));
    }

    // Check follow status
    if (currentUserId && userId && currentUserId !== userId) {
      const { data: followData } = await supabase
        .from("user_follows")
        .select("id")
        .eq("follower_id", currentUserId)
        .eq("following_id", userId)
        .maybeSingle();
      setIsFollowing(!!followData);
    }

    // Fetch mutual communities
    if (currentUserId && userId && currentUserId !== userId) {
      const [myComms, theirComms] = await Promise.all([
        supabase.from("community_members").select("community_id").eq("user_id", currentUserId),
        supabase.from("community_members").select("community_id").eq("user_id", userId),
      ]);
      const myIds = new Set((myComms.data || []).map((c) => c.community_id));
      const mutualIds = (theirComms.data || []).filter((c) => myIds.has(c.community_id)).map((c) => c.community_id);

      if (mutualIds.length > 0) {
        const { data: commData } = await supabase.from("communities").select("id, name").in("id", mutualIds);
        setMutualCommunities(commData || []);
      }
    }

    setLoading(false);
  };

  const handleFollow = async () => {
    if (!currentUserId || !userId) return;
    if (isFollowing) {
      await supabase.from("user_follows").delete().match({ follower_id: currentUserId, following_id: userId });
      setIsFollowing(false);
      setFollowersCount((c) => c - 1);
    } else {
      await supabase.from("user_follows").insert({ follower_id: currentUserId, following_id: userId });
      setIsFollowing(true);
      setFollowersCount((c) => c + 1);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex flex-col items-center justify-center h-96 text-muted-foreground">
          <Users className="h-12 w-12 mb-3 opacity-40" />
          <p>User not found.</p>
        </div>
        <Footer />
      </div>
    );
  }

  const displayName = profile.full_name || "Traveller";
  const isOwnProfile = currentUserId === userId;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Banner */}
      <div className="relative h-48 md:h-56 bg-gradient-to-br from-[hsl(var(--forest))] via-[hsl(var(--forest-light))] to-[hsl(var(--river))]">
        {profile.banner_url && (
          <img src={profile.banner_url} alt="Banner" className="absolute inset-0 w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-black/20" />
      </div>

      <main className="max-w-3xl mx-auto px-4 -mt-16 relative z-10 pb-12">
        {/* Profile Card */}
        <Card className="overflow-visible">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <Avatar className="h-24 w-24 border-4 border-background -mt-16 shadow-lg">
                <AvatarImage src={profile.avatar_url || undefined} />
                <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                  {displayName[0].toUpperCase()}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold">{displayName}</h1>
                  {profile.is_verified && (
                    <Badge className="bg-accent text-accent-foreground gap-1 text-xs">
                      <CheckCircle2 className="h-3 w-3" />Verified
                    </Badge>
                  )}
                </div>
                {profile.location && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3.5 w-3.5" />{profile.location}
                  </p>
                )}
                {profile.bio && (
                  <p className="text-sm text-muted-foreground mt-2 max-w-lg">{profile.bio}</p>
                )}

                {/* Stats */}
                <div className="flex gap-5 mt-3 text-sm">
                  <div>
                    <span className="font-bold">{followersCount}</span>{" "}
                    <span className="text-muted-foreground">Followers</span>
                  </div>
                  <div>
                    <span className="font-bold">{followingCount}</span>{" "}
                    <span className="text-muted-foreground">Following</span>
                  </div>
                  <div>
                    <span className="font-bold">{tripsCount}</span>{" "}
                    <span className="text-muted-foreground">Trips</span>
                  </div>
                </div>
              </div>

              {/* Follow Button */}
              {!isOwnProfile && currentUserId && (
                <Button
                  variant={isFollowing ? "outline" : "default"}
                  size="sm"
                  className="gap-1.5 mt-2 sm:mt-0"
                  onClick={handleFollow}
                >
                  {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  {isFollowing ? "Following" : "Follow"}
                </Button>
              )}
              {isOwnProfile && (
                <Button variant="outline" size="sm" asChild className="mt-2 sm:mt-0">
                  <Link to="/profile">Edit Profile</Link>
                </Button>
              )}
            </div>

            {/* Mutual Communities */}
            {mutualCommunities.length > 0 && (
              <>
                <Separator className="my-4" />
                <div className="flex items-center gap-2 flex-wrap">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Mutual communities:</span>
                  {mutualCommunities.map((c) => (
                    <Link key={c.id} to={`/community/${c.id}`}>
                      <Badge variant="secondary" className="text-xs hover:bg-primary hover:text-primary-foreground cursor-pointer">
                        {c.name}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </>
            )}

            {/* Badges */}
            {badges.length > 0 && (
              <>
                <Separator className="my-4" />
                <div>
                  <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                    <Star className="h-4 w-4 text-primary" />Badges
                  </h3>
                  <div className="flex gap-2 flex-wrap">
                    {badges.map((b, i) => (
                      <Badge key={i} variant="outline" className="text-xs gap-1" style={{ borderColor: b.color, color: b.color }}>
                        {b.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Member since */}
            <Separator className="my-4" />
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              Member since {new Date(profile.created_at).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </p>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
};

export default UserProfile;
