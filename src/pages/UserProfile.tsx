import { useState, useEffect } from "react";
import { EARTH } from "@/lib/palette";
import { useParams, Link, useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ProfileSkeleton } from "@/components/layout/RouteSkeletons";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { PUBLIC_PROFILE_COLUMNS } from "@/lib/profileColumns";
import {
  MapPin, Calendar, CheckCircle2, Users, UserPlus, UserCheck, Star,
  Heart, MessageSquare, ImageIcon, UserMinus, Clock, Send
} from "lucide-react";
import { useFriendRequests } from "@/hooks/useFriendRequests";
import { toast } from "sonner";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import ContributorCredit from "@/components/profile/ContributorCredit";
import { useBlockUser, useIsBlocked } from "@/hooks/useModeration";
import MomentRing from "@/components/community/moments/MomentRing";
import OwnPostMenu from "@/components/community/OwnPostMenu";
import { wasEdited } from "@/hooks/useCommunityPosts";
import StoryCard from "@/components/stories/StoryCard";
import { useUserStories } from "@/hooks/useTravelStories";
import { PROFILE_COVER_FALLBACK } from "@/components/profile/profileCover";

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

interface UserPost {
  id: string;
  content: string;
  location: string | null;
  tags: string[];
  created_at: string;
  updated_at: string | null;
  images: { id: string; image_url: string }[];
  likes_count: number;
  comments_count: number;
}

const UserProfile = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [mutualCommunities, setMutualCommunities] = useState<{ id: string; name: string }[]>([]);
  const [badges, setBadges] = useState<{ name: string; icon: string; color: string }[]>([]);
  const [tripsCount, setTripsCount] = useState(0);
  const [posts, setPosts] = useState<UserPost[]>([]);
  const [showAddFriendDialog, setShowAddFriendDialog] = useState(false);
  const [friendMessage, setFriendMessage] = useState("");

  const friendHook = useFriendRequests(currentUserId);
  const friendshipQuery = friendHook.useFriendshipStatus(userId);
  const mutualFriendsQuery = friendHook.useMutualFriends(userId);
  const friendshipStatus = friendshipQuery.data;
  const mutualFriends = mutualFriendsQuery.data || [];
  const iBlocked = useIsBlocked(userId);
  const unblock = useBlockUser();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setCurrentUserId(data.session?.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!userId) return;
    fetchAll();
  }, [userId, currentUserId, iBlocked]);

  const fetchAll = async () => {
    setLoading(true);
    const [profileRes, followRes, badgesRes, tripsRes, postsRes] = await Promise.all([
      // Public columns only: this page works signed out.
      supabase.from("profiles").select(PUBLIC_PROFILE_COLUMNS).eq("user_id", userId!).single(),
      // Counts through a function: signed-out visitors can't read follows themselves.
      (supabase as any).rpc("follow_counts", { p_user: userId! }),
      supabase.from("user_badges").select("*, biker_badges(name, icon, color)").eq("user_id", userId!),
      supabase.rpc("shared_trip_count", { p_user: userId! }),
      (supabase as any).from("community_posts").select("*, post_images(id, image_url), post_likes(id), post_comments(id)").eq("user_id", userId!).order("created_at", { ascending: false }).limit(20),
    ]);

    if (profileRes.data) setProfile(profileRes.data as any);
    const counts = (followRes.data as { followers: number; following: number }[] | null)?.[0];
    setFollowersCount(counts?.followers ?? 0);
    setFollowingCount(counts?.following ?? 0);
    setTripsCount(typeof tripsRes.data === "number" ? tripsRes.data : 0);

    if (postsRes.data) {
      setPosts((postsRes.data as any[]).map((p: any) => ({
        id: p.id,
        content: p.content,
        location: p.location,
        tags: p.tags || [],
        created_at: p.created_at,
        updated_at: p.updated_at ?? null,
        images: p.post_images || [],
        likes_count: p.post_likes?.length || 0,
        comments_count: p.post_comments?.length || 0,
      })));
    }

    if (badgesRes.data) {
      setBadges((badgesRes.data as any[]).map((b: any) => ({
        name: b.biker_badges?.name || "Badge",
        icon: b.biker_badges?.icon || "shield",
        color: b.biker_badges?.color || EARTH.amber,
      })));
    }

    if (currentUserId && userId && currentUserId !== userId) {
      const { data: followData } = await supabase
        .from("user_follows").select("id")
        .eq("follower_id", currentUserId).eq("following_id", userId).maybeSingle();
      setIsFollowing(!!followData);
    }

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
        <ProfileSkeleton />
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

  const FriendButton = () => {
    if (isOwnProfile || !currentUserId || !friendshipStatus) return null;

    if (friendshipStatus.status === "friends") {
      return (
        <Button variant="outline" size="sm" className="gap-1.5 text-destructive border-destructive/30"
          onClick={() => friendHook.unfriend.mutate(friendshipStatus.id!)}>
          <UserMinus className="h-4 w-4" />Unfriend
        </Button>
      );
    }
    if (friendshipStatus.status === "sent") {
      return (
        <Button variant="outline" size="sm" className="gap-1.5" disabled>
          <Clock className="h-4 w-4" />Request Sent
        </Button>
      );
    }
    if (friendshipStatus.status === "received") {
      return (
        <Button size="sm" className="gap-1.5"
          onClick={() => friendHook.acceptRequest.mutate(friendshipStatus.id!)}>
          <CheckCircle2 className="h-4 w-4" />Accept Request
        </Button>
      );
    }
    return (
      <Button size="sm" className="gap-1.5" onClick={() => setShowAddFriendDialog(true)}>
        <Send className="h-4 w-4" />Add Friend
      </Button>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Banner: starts below the fixed header, so the nav never sits on the photo. */}
      <div className={`relative mt-16 h-48 md:h-56 lg:mt-[4.5rem] ${PROFILE_COVER_FALLBACK}`} data-testid="profile-cover">
        {profile.banner_url && (
          <img src={profile.banner_url} alt="Banner" className="absolute inset-0 w-full h-full object-cover" loading="lazy" decoding="async" />
        )}
        <div className="absolute inset-0 bg-espresso/20" />
      </div>

      <div className="max-w-3xl mx-auto px-4 -mt-16 relative z-10 pb-12">
        {/* Profile Card */}
        <Card className="overflow-visible">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="-mt-16 shrink-0 rounded-full bg-background shadow-lg">
              <MomentRing userId={userId} name={displayName} size="lg">
                <Avatar className="h-24 w-24 border-4 border-background">
                  <AvatarImage src={profile.avatar_url || undefined} />
                  <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                    {displayName[0].toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </MomentRing>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-3xl leading-tight [overflow-wrap:anywhere]">{displayName}</h1>
                  {profile.is_verified && (
                    <Badge className="bg-accent text-accent-foreground gap-1 text-xs">
                      <CheckCircle2 className="h-3 w-3" />Verified
                    </Badge>
                  )}
                  {friendshipStatus?.status === "friends" && (
                    <Badge variant="secondary" className="gap-1 text-xs">
                      <Users className="h-3 w-3" />Friends
                    </Badge>
                  )}
                </div>
                {profile.location && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{profile.location}</span>
                  </p>
                )}
                {profile.bio && (
                  <p className="text-sm text-muted-foreground mt-2 max-w-lg [overflow-wrap:anywhere]">{profile.bio}</p>
                )}

                {/* Stats */}
                <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-sm">
                  <div><span className="font-bold">{followersCount}</span> <span className="text-muted-foreground">Followers</span></div>
                  <div><span className="font-bold">{followingCount}</span> <span className="text-muted-foreground">Following</span></div>
                  <div><span className="font-bold">{tripsCount}</span> <span className="text-muted-foreground">Trips</span></div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 mt-2 sm:mt-0 flex-wrap items-center">
                {iBlocked && !isOwnProfile && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={unblock.isPending}
                    onClick={() =>
                      unblock.mutate(
                        { userId: userId!, block: false },
                        { onSuccess: () => toast.success(`${displayName} is unblocked.`) },
                      )
                    }
                  >
                    Unblock
                  </Button>
                )}
                {!iBlocked && !isOwnProfile && currentUserId && (
                  <Button variant={isFollowing ? "outline" : "default"} size="sm" className="gap-1.5" onClick={handleFollow}>
                    {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    {isFollowing ? "Following" : "Follow"}
                  </Button>
                )}
                {!iBlocked && <FriendButton />}
                {!iBlocked && !isOwnProfile && currentUserId && friendshipStatus?.status === "friends" && (
                  <Button variant="outline" size="sm" className="gap-1.5"
                    onClick={() => navigate(`/messages?with=${userId}`)}>
                    <MessageSquare className="h-4 w-4" />Message
                  </Button>
                )}
                {isOwnProfile && (
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/me">Edit Profile</Link>
                  </Button>
                )}
                {!isOwnProfile && (
                  <ModerationMenu
                    targetType="user"
                    targetId={userId!}
                    ownerId={userId}
                    ownerName={displayName}
                    label={`More options for ${displayName}`}
                  />
                )}
              </div>
            </div>

            {iBlocked && !isOwnProfile && (
              <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                You blocked {displayName}. You won't see each other's posts, comments or stories, and they can't message,
                follow or friend you.
              </p>
            )}

            {/* Mutual Friends */}
            {mutualFriends.length > 0 && (
              <>
                <Separator className="my-4" />
                <div className="flex items-center gap-2 flex-wrap">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">{mutualFriends.length} mutual friend{mutualFriends.length > 1 ? "s" : ""}</span>
                  <div className="flex -space-x-2 ml-1">
                    {mutualFriends.slice(0, 5).map((f: any) => (
                      <Link key={f.user_id} to={`/user/${f.user_id}`}>
                        <Avatar className="h-7 w-7 border-2 border-background">
                          <AvatarImage src={f.avatar_url || undefined} />
                          <AvatarFallback className="text-xs bg-muted">{(f.full_name || "U")[0]}</AvatarFallback>
                        </Avatar>
                      </Link>
                    ))}
                  </div>
                  {mutualFriends.length <= 3 && mutualFriends.map((f: any) => (
                    <Link key={f.user_id} to={`/user/${f.user_id}`} className="text-xs text-muted-foreground hover:underline">
                      {f.full_name}
                    </Link>
                  ))}
                </div>
              </>
            )}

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

            <Separator className="my-4" />
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              Member since {new Date(profile.created_at).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </p>
          </CardContent>
        </Card>

        <div className="mt-6">
          <ContributorCredit userId={profile.user_id} own={profile.user_id === currentUserId} />
        </div>

        <PersonStories userId={profile.user_id} name={displayName} />

        {/* Tabs: Posts */}
        <Tabs defaultValue="posts" className="mt-6">
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="posts" className="gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" />Posts ({posts.length})
            </TabsTrigger>
            <TabsTrigger value="photos" className="gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" />Photos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="posts" className="space-y-4 mt-4">
            {posts.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">No posts yet</CardContent></Card>
            ) : (
              posts.map((post) => (
                <Card key={post.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-2">
                      <Link to={`/community/post/${post.id}`} className="min-w-0 flex-1 text-sm whitespace-pre-wrap break-words hover:underline">
                        {post.content || "Photo post"}
                      </Link>
                      {isOwnProfile && (
                        <OwnPostMenu
                          post={post}
                          className="-mr-2 -mt-2"
                          onEdited={(next) => setPosts((all) => all.map((p) => (p.id === post.id ? { ...p, ...next } : p)))}
                          onDeleted={() => setPosts((all) => all.filter((p) => p.id !== post.id))}
                        />
                      )}
                    </div>
                    {post.images.length > 0 && (
                      <div className="flex gap-2 mt-3 overflow-x-auto">
                        {post.images.map((img) => (
                          <img key={img.id} src={img.image_url} alt="" className="h-32 w-32 object-cover rounded-lg flex-shrink-0" loading="lazy" decoding="async" />
                        ))}
                      </div>
                    )}
                    {post.tags.length > 0 && (
                      <div className="flex gap-1.5 mt-2 flex-wrap">
                        {post.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">#{tag}</Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                      {post.likes_count > 0 && <span className="flex items-center gap-1"><Heart className="h-3 w-3" />{post.likes_count}</span>}
                      {post.comments_count > 0 && <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{post.comments_count}</span>}
                      {post.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{post.location}</span>}
                      <span className="ml-auto">
                        {new Date(post.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                        {wasEdited(post.created_at, post.updated_at) && " · edited"}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="photos" className="mt-4">
            {(() => {
              const allPhotos = posts.flatMap((p) => p.images);
              if (allPhotos.length === 0) return (
                <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">No photos yet</CardContent></Card>
              );
              return (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {allPhotos.map((img) => (
                    <img key={img.id} src={img.image_url} alt="" className="aspect-square object-cover rounded-lg" loading="lazy" decoding="async" />
                  ))}
                </div>
              );
            })()}
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Friend Dialog */}
      <Dialog open={showAddFriendDialog} onOpenChange={setShowAddFriendDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Send Friend Request to {displayName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">Add a personal note to introduce yourself (optional)</p>
            <Textarea
              placeholder="Hey! I saw your travel posts and would love to connect..."
              value={friendMessage}
              onChange={(e) => setFriendMessage(e.target.value.slice(0, 500))}
              className="resize-none"
              rows={3}
            />
            <p className="text-xs text-muted-foreground text-right">{friendMessage.length}/500</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddFriendDialog(false); setFriendMessage(""); }}>
              Cancel
            </Button>
            <Button
              className="gap-1.5"
              onClick={() => {
                friendHook.sendRequest.mutate({ receiverId: userId!, message: friendMessage });
                setShowAddFriendDialog(false);
                setFriendMessage("");
              }}
            >
              <Send className="h-4 w-4" />Send Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

/** Their published stories, when they've written any. */
function PersonStories({ userId, name }: { userId: string; name: string }) {
  const { data = [] } = useUserStories(userId);
  if (data.length === 0) return null;
  return (
    <section aria-labelledby="person-stories-h" className="mt-8">
      <h2 id="person-stories-h" className="font-display text-2xl text-foreground">
        Stories by {name}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2" data-testid="person-stories">
        {data.map((s) => (
          <StoryCard key={s.id} story={s} />
        ))}
      </div>
    </section>
  );
}

export default UserProfile;
