import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import BikerBadges from "@/components/community/BikerBadges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Users, Lock, Globe, ArrowLeft, Calendar, MapPin, Plus, Crown, CheckCircle2, Building2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { CommunityPost } from "@/hooks/useCommunityPosts";

const CommunityDetail = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [eventOpen, setEventOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDesc, setEventDesc] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventLocation, setEventLocation] = useState("");

  // Fetch community details
  const { data: community, isLoading } = useQuery({
    queryKey: ["community-detail", id],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await (supabase as any)
        .from("communities")
        .select("*, community_members(user_id, role)")
        .eq("id", id)
        .single();
      if (error) throw error;

      const { data: creator } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url")
        .eq("user_id", data.creator_id)
        .single();

      return {
        ...data,
        creator,
        is_member: user ? data.community_members?.some((m: any) => m.user_id === user.id) : false,
        is_admin: user ? data.community_members?.some((m: any) => m.user_id === user.id && m.role === "admin") : false,
        members_list: data.community_members || [],
      };
    },
    enabled: !!id,
  });

  // Fetch community posts (posts with community_id = this community)
  const { data: posts, isLoading: postsLoading } = useQuery({
    queryKey: ["community-posts", id],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await (supabase as any)
        .from("community_posts")
        .select("*, post_images(id, image_url, display_order), post_likes(user_id), post_comments(id)")
        .eq("community_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const userIds = [...new Set((data || []).map((p: any) => p.user_id))] as string[];
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", userIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return (data || []).map((post: any) => ({
        ...post,
        tags: post.tags || [],
        profiles: profileMap.get(post.user_id) || null,
        images: post.post_images || [],
        likes_count: post.post_likes?.length || 0,
        comments_count: post.post_comments?.length || 0,
        user_has_liked: user ? post.post_likes?.some((l: any) => l.user_id === user.id) : false,
        user_has_bookmarked: false,
      })) as CommunityPost[];
    },
    enabled: !!id,
  });

  // Fetch members with profiles
  const { data: members } = useQuery({
    queryKey: ["community-members", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("community_members")
        .select("user_id, role, joined_at")
        .eq("community_id", id);
      if (error) throw error;

      const userIds = (data || []).map((m: any) => m.user_id);
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_url, is_verified").in("user_id", userIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));

      return (data || []).map((m: any) => ({
        ...m,
        profile: profileMap.get(m.user_id) || null,
      }));
    },
    enabled: !!id,
  });

  // Fetch events
  const { data: events } = useQuery({
    queryKey: ["community-events", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("community_events")
        .select("*")
        .eq("community_id", id)
        .order("event_date", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!id,
  });

  // Join / Leave
  const joinMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      await (supabase as any).from("community_members").insert({ community_id: id, user_id: user.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["community-members", id] });
      toast({ title: "Joined!" });
    },
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      await (supabase as any).from("community_members").delete().match({ community_id: id, user_id: user.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["community-members", id] });
      toast({ title: "Left community" });
    },
  });

  // Create event
  const createEvent = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any).from("community_events").insert({
        community_id: id,
        creator_id: user.id,
        title: eventTitle,
        description: eventDesc || null,
        event_date: eventDate || null,
        location: eventLocation || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-events", id] });
      setEventOpen(false);
      setEventTitle("");
      setEventDesc("");
      setEventDate("");
      setEventLocation("");
      toast({ title: "Event created!" });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-12">
          <Skeleton className="h-48 w-full rounded-xl mb-6" />
          <Skeleton className="h-8 w-64 mb-4" />
          <Skeleton className="h-4 w-96" />
        </div>
      </div>
    );
  }

  if (!community) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-12 text-center">
          <p className="text-xl text-muted-foreground">Community not found</p>
          <Button asChild className="mt-4">
            <Link to="/community">Back to Community</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Cover / Header */}
      <div className="relative h-48 md:h-64 bg-gradient-to-br from-primary/20 to-accent/20">
        {community.cover_image_url && (
          <img src={community.cover_image_url} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
      </div>

      <div className="container mx-auto px-4 -mt-16 relative z-10">
        <div className="flex flex-col md:flex-row items-start md:items-end gap-4 mb-8">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold">{community.name}</h1>
              <Badge variant="outline" className="gap-1">
                {community.is_private ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                {community.is_private ? "Private" : "Public"}
              </Badge>
              <Badge>{community.category}</Badge>
            </div>
            {community.description && (
              <p className="text-muted-foreground max-w-xl">{community.description}</p>
            )}
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {members?.length || 0} members</span>
              {community.city && (
                <span className="flex items-center gap-1"><Building2 className="h-4 w-4" /> {community.city}</span>
              )}
              {community.formation_year && (
                <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> Est. {community.formation_year}</span>
              )}
              {community.admin_name && (
                <span>Admin: <strong>{community.admin_name}</strong></span>
              )}
              <span>Created by {community.creator?.full_name || "Unknown"}</span>
            </div>
          </div>
          <div>
            {community.is_member ? (
              <Button variant="outline" onClick={() => leaveMutation.mutate()}>Leave Community</Button>
            ) : (
              <Button onClick={() => joinMutation.mutate()}>
                {community.is_private ? "Request to Join" : "Join Community"}
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="feed" className="mb-12">
          <TabsList className="flex w-full max-w-md scroll-x justify-start sm:grid sm:grid-cols-3">
            <TabsTrigger value="feed">Feed</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
            <TabsTrigger value="events">Events</TabsTrigger>
          </TabsList>

          <TabsContent value="feed" className="mt-6">
            <div className="max-w-2xl space-y-6">
              {community.is_member && <PostComposer communityId={id} />}
              {postsLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="space-y-4 p-6 border rounded-lg">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ))
              ) : !posts?.length ? (
                <div className="text-center py-16 text-muted-foreground">
                  <p className="text-lg font-medium">No posts in this community yet</p>
                  {community.is_member && <p className="text-sm">Be the first to share!</p>}
                </div>
              ) : (
                posts.map((post) => <PostCard key={post.id} post={post} />)
              )}
            </div>
          </TabsContent>

          <TabsContent value="members" className="mt-6">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl">
              {(members || []).map((m: any) => (
                <Card key={m.user_id} className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={m.profile?.avatar_url || "/placeholder.svg"} />
                      <AvatarFallback>{(m.profile?.full_name || "?").substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate flex items-center gap-1">
                        {m.profile?.full_name || "Anonymous"}
                        {m.profile?.is_verified && <CheckCircle2 className="h-3.5 w-3.5 text-primary fill-primary/20" />}
                      </p>
                      <BikerBadges userId={m.user_id} compact />
                      <div className="flex items-center gap-2">
                        {m.role === "admin" && (
                          <Badge variant="outline" className="text-[10px] gap-0.5">
                            <Crown className="h-2.5 w-2.5" /> Admin
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          Joined {new Date(m.joined_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="events" className="mt-6">
            <div className="max-w-2xl space-y-4">
              {community.is_member && (
                <Dialog open={eventOpen} onOpenChange={setEventOpen}>
                  <DialogTrigger asChild>
                    <Button className="gap-2"><Plus className="h-4 w-4" /> Create Event</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Create an Event</DialogTitle></DialogHeader>
                    <div className="space-y-3">
                      <div><Label>Title</Label><Input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} /></div>
                      <div><Label>Description</Label><Textarea value={eventDesc} onChange={(e) => setEventDesc(e.target.value)} /></div>
                      <div><Label>Date & Time</Label><Input type="datetime-local" value={eventDate} onChange={(e) => setEventDate(e.target.value)} /></div>
                      <div><Label>Location</Label><Input value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="e.g., Shillong Peak" /></div>
                      <Button onClick={() => createEvent.mutate()} disabled={!eventTitle.trim() || createEvent.isPending} className="w-full">
                        {createEvent.isPending ? "Creating..." : "Create Event"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}

              {!events?.length ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Calendar className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p>No events scheduled yet</p>
                </div>
              ) : (
                events.map((ev: any) => (
                  <Card key={ev.id} className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="h-12 w-12 rounded-lg bg-primary/10 flex flex-col items-center justify-center shrink-0">
                        <Calendar className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{ev.title}</h3>
                        {ev.description && <p className="text-sm text-muted-foreground mt-1">{ev.description}</p>}
                        <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                          {ev.event_date && (
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(ev.event_date).toLocaleDateString()}
                            </span>
                          )}
                          {ev.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {ev.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Footer />
    </div>
  );
};

export default CommunityDetail;
