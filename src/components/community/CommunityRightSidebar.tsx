import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Check, X, TrendingUp, Calendar, UserPlus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFriendRequests } from "@/hooks/useFriendRequests";
import { useOnlineFriends } from "@/hooks/useOnlineFriends";
import { useTrendingTags } from "@/hooks/useTrendingTags";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import PresenceDot from "./PresenceDot";
import { Link, useSearchParams } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

const CommunityRightSidebar = () => {
  const [userId, setUserId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [searchParams] = useSearchParams();
  const activeTag = searchParams.get("tag");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { incomingQuery, acceptRequest, rejectRequest } = useFriendRequests(userId);
  const { data: online = [], isLoading: onlineLoading } = useOnlineFriends();
  const { data: trending = [] } = useTrendingTags(8);

  // Suggestions = recent verified profiles you don't follow yet
  useEffect(() => {
    if (!userId) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url, location, is_verified")
        .neq("user_id", userId)
        .eq("is_verified", true)
        .order("created_at", { ascending: false })
        .limit(5);
      setSuggestions(data || []);
    })();
  }, [userId]);

  // Upcoming group trips in next 14 days
  useEffect(() => {
    (async () => {
      const in14 = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await (supabase as any)
        .from("group_trips")
        .select("id, title, start_date")
        .gte("start_date", new Date().toISOString())
        .lte("start_date", in14)
        .order("start_date", { ascending: true })
        .limit(4);
      setUpcoming(data || []);
    })();
  }, []);

  const pending = incomingQuery.data || [];

  return (
    <aside className="space-y-4">
      {/* Friend requests */}
      {pending.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm flex items-center gap-1.5">
              <UserPlus className="h-4 w-4" /> Friend Requests
            </h3>
            <Link to="/profile?tab=friends" className="text-xs text-primary hover:underline">See all</Link>
          </div>
          <div className="space-y-3">
            {pending.slice(0, 3).map((req) => (
              <div key={req.id} className="flex items-center gap-2.5">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={req.profile?.avatar_url || getDefaultAvatar({ name: req.profile?.full_name || "U" })} />
                  <AvatarFallback>{(req.profile?.full_name || "U").substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{req.profile?.full_name || "Someone"}</p>
                  <p className="text-xs text-muted-foreground truncate">{req.profile?.location || "Wants to connect"}</p>
                </div>
                <Button size="icon" variant="default" className="h-7 w-7" onClick={() => acceptRequest.mutate(req.id)}>
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => rejectRequest.mutate(req.id)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Online now */}
      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" /> Online Now
        </h3>
        {onlineLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-full" />)}
          </div>
        ) : online.length === 0 ? (
          <p className="text-xs text-muted-foreground">No friends online right now.</p>
        ) : (
          <div className="space-y-1">
            {online.slice(0, 8).map((f) => (
              <Link
                key={f.user_id}
                to={`/user/${f.user_id}`}
                className="flex items-center gap-2.5 px-1 py-1.5 rounded-md hover:bg-muted transition"
              >
                <div className="relative">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={f.avatar_url || getDefaultAvatar({ name: f.full_name || "U" })} />
                    <AvatarFallback className="text-xs">{(f.full_name || "U").substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <PresenceDot lastSeenAt={f.last_seen_at} className="absolute -bottom-0.5 -right-0.5" />
                </div>
                <span className="text-sm truncate">{f.full_name || "Friend"}</span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* People you may know */}
      {suggestions.length > 0 && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5">
            <Users className="h-4 w-4" /> People You May Know
          </h3>
          <div className="space-y-2">
            {suggestions.slice(0, 4).map((s) => (
              <Link
                key={s.user_id}
                to={`/user/${s.user_id}`}
                className="flex items-center gap-2.5 px-1 py-1 rounded-md hover:bg-muted transition"
              >
                <Avatar className="h-9 w-9">
                  <AvatarImage src={s.avatar_url || getDefaultAvatar({ name: s.full_name || "U" })} />
                  <AvatarFallback className="text-xs">{(s.full_name || "U").substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{s.full_name || "Traveller"}</p>
                  {s.location && <p className="text-xs text-muted-foreground truncate">{s.location}</p>}
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* Trending */}
      {trending.length > 0 && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4" /> Trending in Northeast
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {trending.map(({ tag, count }) => {
              const isActive = activeTag === tag;
              return (
                <Link
                  key={tag}
                  to={`/community?tag=${encodeURIComponent(tag)}#feed`}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-primary/10 hover:text-primary"
                  }`}
                >
                  #{tag}
                  <span className={`text-[10px] ${isActive ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{count}</span>
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {/* Upcoming events */}
      {upcoming.length > 0 && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-1.5">
            <Calendar className="h-4 w-4" /> Upcoming Trips
          </h3>
          <div className="space-y-2">
            {upcoming.map((t) => (
              <div key={t.id} className="rounded-md border p-2.5">
                <p className="text-sm font-medium truncate">{t.title}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(t.start_date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </aside>
  );
};

export default CommunityRightSidebar;