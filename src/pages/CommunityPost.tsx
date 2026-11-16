/**
 * /community/post/:id (P6.3): one post with its comments open. Where comment,
 * mention and new-post notifications land. A post in a private club only
 * shows to its members; anyone else gets "not found".
 */
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, MessageSquareOff } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState } from "@/components/design";
import PostCard from "@/components/community/PostCard";
import { Skeleton } from "@/components/ui/skeleton";
import { usePost } from "@/hooks/usePost";

const CommunityPost = () => {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, refetch } = usePost(id);
  const post = data?.[0];
  const author = post?.profiles?.full_name || "A rider";

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={post ? `${author} on Ridgeloom Community` : "Post — Ridgeloom"}
        description={post ? post.content.slice(0, 150) : "A post from the Ridgeloom community."}
        canonical={id ? `/community/post/${id}` : undefined}
      />
      <Header />
      <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-24 sm:px-6 lg:pt-28">
        <Link
          to="/community"
          className="-my-2 mb-2 inline-flex min-h-10 items-center gap-1.5 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Community
        </Link>
        <h1 className="sr-only">{post ? `Post by ${author}` : "Post"}</h1>
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading post">
            <Skeleton className="h-12 w-1/2" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        ) : isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="This post couldn't load"
            description="Check your connection and try again."
            action={{ label: "Try again", onClick: () => refetch() }}
          />
        ) : !post ? (
          <EmptyState
            icon={MessageSquareOff}
            title="Post not found"
            description="It may have been deleted, or it's in a private club you're not part of."
            action={{ label: "Back to the feed", to: "/community" }}
          />
        ) : (
          <PostCard post={post} defaultShowComments />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default CommunityPost;
