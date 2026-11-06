/**
 * HearthExpeditionFeed — Pillar 1: Expedition Feed
 * Real-time road drops, photo logs, slow-travel essays, and pre-seeded high-value stories.
 * Includes "Clone Route to Planner" CTA on ride logs.
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Compass,
  Camera,
  MapPin,
  Clock,
  Route,
  Star,
  MessageCircle,
  Heart,
  Share2,
  ChevronDown,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useCommunityPosts } from "@/hooks/useCommunityPosts";
import PostCard from "@/components/community/PostCard";
import RichComposerTrigger from "@/components/community/RichComposerTrigger";
import StoriesRing from "@/components/community/StoriesRing";
import NewPostsPill from "@/components/community/NewPostsPill";
import { useNewPostsListener } from "@/hooks/useNewPostsListener";
import { Skeleton } from "@/components/ui/skeleton";

const EASE: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94];

/* ─── Pre-seeded road stories for first-time visitors ─── */
interface SeededStory {
  id: string;
  author: string;
  avatar: string;
  title: string;
  excerpt: string;
  location: string;
  readTime: string;
  likes: number;
  comments: number;
  tag: string;
}

const SEEDED_STORIES: SeededStory[] = [
  {
    id: "seed-sela",
    author: "Ranjan Baruah",
    avatar: "",
    title: "Sela Pass Morning Chai & Black Ice Warning",
    excerpt:
      "Left Dirang at 5:30 AM to beat the army convoys. Hit black ice at the final hairpin — the RE Himalayan slid 3 feet before the tyres caught. At the top, a BRO canteen served the best chai of my life. The Sela Lake was frozen solid, reflecting pink dawn light.",
    location: "Sela Pass, Arunachal Pradesh",
    readTime: "4 min",
    likes: 247,
    comments: 38,
    tag: "road-intel",
  },
  {
    id: "seed-ziro",
    author: "Meghna Phukan",
    avatar: "",
    title: "Ziro Apatani Harvest Campfire",
    excerpt:
      "Camped by the paddy fields during the Myoko festival. The Apatani elders sang around a bonfire while we roasted fish wrapped in banana leaves. The cosmos flowers were in full bloom — carpets of pink and magenta as far as you could see.",
    location: "Ziro Valley, Arunachal Pradesh",
    readTime: "6 min",
    likes: 312,
    comments: 51,
    tag: "slow-travel",
  },
  {
    id: "seed-nongriat",
    author: "Dakshina Sonowal",
    avatar: "",
    title: "Double-Decker Root Bridge Descent — Cherrapunji",
    excerpt:
      "3,500 steps down. 3,500 steps back up. In between — the most surreal living architecture on the planet. Two bridges woven from Ficus elastica roots, alive and growing for 500+ years. The natural pool below is crystal-clear turquoise even in October.",
    location: "Nongriat, Meghalaya",
    readTime: "5 min",
    likes: 428,
    comments: 67,
    tag: "trek",
  },
  {
    id: "seed-majuli",
    author: "Bhaskar Kalita",
    avatar: "",
    title: "Majuli Island Pottery Ferry Crossing",
    excerpt:
      "Took the 6 AM ferry from Jorhat. The Brahmaputra was golden in the morning light. Spent the day at the Samaguri Satra watching monks shape traditional Mukha (masks) from clay and bamboo. Bought a terracotta horse for ₹200. The island shrinks every monsoon.",
    location: "Majuli Island, Assam",
    readTime: "4 min",
    likes: 189,
    comments: 29,
    tag: "culture",
  },
];

const TAG_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  "road-intel": { bg: "rgba(239, 68, 68, 0.1)", text: "#EF4444", label: "Road Intel" },
  "slow-travel": { bg: "rgba(16, 185, 129, 0.1)", text: "#10B981", label: "Slow Travel" },
  trek: { bg: "rgba(139, 92, 246, 0.1)", text: "#8B5CF6", label: "Trek" },
  culture: { bg: "rgba(245, 158, 11, 0.1)", text: "#F59E0B", label: "Culture" },
};

const HearthExpeditionFeed = () => {
  const navigate = useNavigate();
  const [feedType, setFeedType] = useState<"discover" | "following">("discover");
  const [composerText, setComposerText] = useState("");
  const { postsQuery } = useCommunityPosts(feedType, null);
  const newPosts = useNewPostsListener();
  const allPosts = postsQuery.data?.pages.flat() || [];

  const handleCloneRoute = (destination: string) => {
    navigate(`/plan?destination=${encodeURIComponent(destination)}`);
  };

  return (
    <div className="space-y-5">
      <NewPostsPill
        count={newPosts.count}
        onClick={() => {
          newPosts.reset();
          postsQuery.refetch();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      <StoriesRing />

      <RichComposerTrigger
        composerInitialText={composerText}
        onComposerClear={() => setComposerText("")}
      />

      {/* Discover / Following Switcher */}
      <div
        className="inline-flex items-center rounded-xl p-1 gap-1"
        style={{ background: "rgba(20, 18, 15, 0.06)" }}
      >
        {([
          { key: "discover" as const, icon: Sparkles, label: "Discover" },
          { key: "following" as const, icon: UserCheck, label: "Following" },
        ]).map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setFeedType(key)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
            style={{
              background: feedType === key ? "#FFFFFF" : "transparent",
              color: feedType === key ? "#14120F" : "rgba(20, 18, 15, 0.5)",
              boxShadow:
                feedType === key
                  ? "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)"
                  : "none",
            }}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Live Supabase Posts */}
      {postsQuery.isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-5 space-y-4"
              style={{
                background: "#FFFFFF",
                border: "1px solid rgba(20, 18, 15, 0.06)",
              }}
            >
              <div className="flex gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : allPosts.length === 0 ? (
        /* Pre-seeded stories shown when Supabase feed is empty */
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Compass className="h-4 w-4" style={{ color: "#D97706" }} />
            <span
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: "rgba(20, 18, 15, 0.4)" }}
            >
              Stories from the Road
            </span>
          </div>

          {SEEDED_STORIES.map((story, idx) => {
            const tagStyle = TAG_STYLES[story.tag] || TAG_STYLES["road-intel"];
            return (
              <motion.article
                key={story.id}
                className="rounded-xl overflow-hidden"
                style={{
                  background: "#FFFFFF",
                  border: "1px solid rgba(20, 18, 15, 0.06)",
                }}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08, duration: 0.4, ease: EASE }}
              >
                <div className="p-5">
                  {/* Author Row */}
                  <div className="flex items-center gap-3 mb-4">
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center text-sm font-semibold"
                      style={{
                        background: "rgba(217, 119, 6, 0.1)",
                        color: "#D97706",
                      }}
                    >
                      {story.author
                        .split(" ")
                        .map((w) => w[0])
                        .join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-sm font-semibold truncate"
                        style={{ color: "#14120F" }}
                      >
                        {story.author}
                      </p>
                      <div className="flex items-center gap-2 text-xs" style={{ color: "rgba(20, 18, 15, 0.45)" }}>
                        <MapPin className="h-3 w-3" />
                        <span className="truncate">{story.location}</span>
                        <span>·</span>
                        <Clock className="h-3 w-3" />
                        <span>{story.readTime}</span>
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-full text-[11px] font-medium"
                      style={{
                        background: tagStyle.bg,
                        color: tagStyle.text,
                      }}
                    >
                      {tagStyle.label}
                    </span>
                  </div>

                  {/* Content */}
                  <h3
                    className="text-base font-semibold mb-2 leading-snug"
                    style={{ color: "#14120F" }}
                  >
                    {story.title}
                  </h3>
                  <p
                    className="text-sm leading-relaxed mb-4"
                    style={{ color: "rgba(20, 18, 15, 0.65)" }}
                  >
                    {story.excerpt}
                  </p>

                  {/* Actions Row */}
                  <div className="flex items-center justify-between pt-3" style={{ borderTop: "1px solid rgba(20, 18, 15, 0.06)" }}>
                    <div className="flex items-center gap-4">
                      <button className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <Heart className="h-4 w-4" />
                        <span className="font-mono tabular-nums">{story.likes}</span>
                      </button>
                      <button className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <MessageCircle className="h-4 w-4" />
                        <span className="font-mono tabular-nums">{story.comments}</span>
                      </button>
                      <button className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: "rgba(20, 18, 15, 0.5)" }}>
                        <Share2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Clone Route to Planner CTA */}
                    <button
                      onClick={() => handleCloneRoute(story.location)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 hover:opacity-80"
                      style={{
                        background: "rgba(217, 119, 6, 0.1)",
                        color: "#D97706",
                        border: "1px solid rgba(217, 119, 6, 0.15)",
                      }}
                    >
                      <Route className="h-3.5 w-3.5" />
                      Clone Route to Planner
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        /* Live posts from Supabase */
        <div className="space-y-4">
          {allPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
          {postsQuery.hasNextPage && (
            <div className="text-center pt-2">
              <button
                onClick={() => postsQuery.fetchNextPage()}
                disabled={postsQuery.isFetchingNextPage}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200"
                style={{
                  background: "rgba(20, 18, 15, 0.04)",
                  color: "rgba(20, 18, 15, 0.6)",
                  border: "1px solid rgba(20, 18, 15, 0.08)",
                }}
              >
                <ChevronDown className="h-4 w-4" />
                {postsQuery.isFetchingNextPage ? "Loading…" : "Load More"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HearthExpeditionFeed;
