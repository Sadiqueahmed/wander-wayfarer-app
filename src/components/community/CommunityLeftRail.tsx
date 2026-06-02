import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Home, Users, Bookmark, Calendar, Sparkles, Bike, Route, Image as ImageIcon,
  Award, Trophy, Target, ChevronDown, ChevronUp,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export type CommunitySection =
  | "feed" | "match" | "communities" | "bikerhood" | "trips"
  | "photos" | "badges" | "challenges" | "leaderboard";

interface Props {
  active: CommunitySection;
  onChange: (s: CommunitySection) => void;
}

const NAV: { key: CommunitySection; label: string; icon: any }[] = [
  { key: "feed", label: "Feed", icon: Home },
  { key: "match", label: "Match", icon: Sparkles },
  { key: "communities", label: "Groups", icon: Users },
  { key: "bikerhood", label: "Bikerhood", icon: Bike },
  { key: "trips", label: "Group Trips", icon: Route },
  { key: "photos", label: "Photos", icon: ImageIcon },
  { key: "badges", label: "Badges", icon: Award },
  { key: "challenges", label: "Challenges", icon: Target },
  { key: "leaderboard", label: "Rankings", icon: Trophy },
];

const CommunityLeftRail = ({ active, onChange }: Props) => {
  const [me, setMe] = useState<{ id: string; name: string; avatar: string | null } | null>(null);
  const [myCommunities, setMyCommunities] = useState<{ id: string; name: string; cover_image_url: string | null }[]>([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
      setMe({
        id: user.id,
        name: profile?.full_name || user.email?.split("@")[0] || "You",
        avatar: profile?.avatar_url || null,
      });

      const { data: memberships } = await (supabase as any)
        .from("community_members")
        .select("community_id")
        .eq("user_id", user.id);
      const ids = (memberships || []).map((m: any) => m.community_id);
      if (ids.length) {
        const { data: comms } = await (supabase as any)
          .from("communities")
          .select("id, name, cover_image_url")
          .in("id", ids)
          .limit(15);
        setMyCommunities(comms || []);
      }
    })();
  }, []);

  const visible = showAll ? NAV : NAV.slice(0, 7);

  return (
    <aside className="space-y-2">
      {me && (
        <Link
          to={`/user/${me.id}`}
          className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-muted transition"
        >
          <Avatar className="h-9 w-9">
            <AvatarImage src={me.avatar || getDefaultAvatar({ name: me.name })} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs">
              {me.name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium text-sm truncate">{me.name}</span>
        </Link>
      )}

      <nav className="space-y-0.5">
        {visible.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => onChange(key)}
            className={cn(
              "w-full flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition",
              active === key
                ? "bg-primary/10 text-primary font-semibold"
                : "hover:bg-muted text-foreground"
            )}
          >
            <Icon className="h-5 w-5 flex-shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
        <Link
          to="/profile?tab=saved"
          className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition hover:bg-muted text-foreground"
        >
          <Bookmark className="h-5 w-5" />
          Saved
        </Link>
        <Link
          to="/destinations"
          className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition hover:bg-muted text-foreground"
        >
          <Calendar className="h-5 w-5" />
          Events
        </Link>
        {NAV.length > 7 && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 px-2 text-muted-foreground"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {showAll ? "See less" : "See more"}
          </Button>
        )}
      </nav>

      {myCommunities.length > 0 && (
        <Card className="p-3 mt-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 px-1">
            Your Communities
          </p>
          <div className="space-y-0.5">
            {myCommunities.slice(0, 6).map((c) => (
              <Link
                key={c.id}
                to={`/community/${c.id}`}
                className="flex items-center gap-2.5 px-1.5 py-1.5 rounded-md hover:bg-muted transition text-sm"
              >
                {c.cover_image_url ? (
                  <img src={c.cover_image_url} alt="" className="h-7 w-7 rounded-md object-cover flex-shrink-0" loading="lazy" decoding="async" />
                ) : (
                  <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Users className="h-3.5 w-3.5 text-primary" />
                  </div>
                )}
                <span className="truncate">{c.name}</span>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </aside>
  );
};

export default CommunityLeftRail;