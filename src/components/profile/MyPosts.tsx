/**
 * /me → Your posts (R1.18): your latest posts, each with Edit and Delete.
 * "See all" opens your public profile, where every post has the same menu.
 */
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, MessageSquare } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import OwnPostMenu from "@/components/community/OwnPostMenu";
import { wasEdited } from "@/hooks/useCommunityPosts";
import { shortAge } from "@/lib/community/roadUpdates";

const PREVIEW = 3;

interface MyPost {
  id: string;
  content: string;
  location: string | null;
  created_at: string;
  updated_at: string | null;
  images: { image_url: string }[];
}

async function fetchMyPosts(userId: string): Promise<{ total: number; posts: MyPost[] }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, count, error } = await (supabase as any)
    .from("community_posts")
    .select("id, content, location, created_at, updated_at, post_images(image_url)", { count: "exact" })
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(PREVIEW);
  if (error) throw error;
  return {
    total: count ?? 0,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    posts: (data ?? []).map((p: any) => ({ ...p, images: p.post_images ?? [] })),
  };
}

const MyPosts = ({ userId }: { userId: string }) => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["my-posts", userId], queryFn: () => fetchMyPosts(userId) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["my-posts", userId] });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" aria-hidden="true" />
          Your posts
          {data?.total ? <span className="text-sm font-normal text-muted-foreground tabular-nums">{data.total}</span> : null}
        </CardTitle>
        {!!data?.total && (
          <Link to={`/user/${userId}`} className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">
            See all <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : !data?.posts.length ? (
          <p className="text-sm text-muted-foreground">
            You haven't posted yet.{" "}
            <Link to="/community" className="font-medium text-primary hover:underline">
              Share a ride
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-border" aria-label="Your posts">
            {data.posts.map((p) => (
              <li key={p.id} className="flex items-start gap-2 py-2.5">
                <Link to={`/community/post/${p.id}`} className="group min-w-0 flex-1">
                  <span className="line-clamp-2 text-foreground group-hover:underline">{p.content || "Photo post"}</span>
                  <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                    {[
                      p.location,
                      shortAge(p.created_at),
                      p.images.length ? `${p.images.length} photo${p.images.length === 1 ? "" : "s"}` : null,
                      wasEdited(p.created_at, p.updated_at) ? "edited" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </Link>
                <OwnPostMenu post={p} onEdited={refresh} onDeleted={refresh} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export default MyPosts;
