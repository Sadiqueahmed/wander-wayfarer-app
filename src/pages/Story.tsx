/**
 * /stories/:slug (P6.6): one story. Like, share, report; the author edits or
 * deletes it; admins can feature it. Drafts are visible only to their author.
 */
import { publicOrigin } from "@/lib/native/platform";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { BookOpen, CheckCircle2, Clock, Eye, Flag, Heart, Navigation, Pencil, Share2, Star, Trash2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { CardMedia, EmptyState } from "@/components/design";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import StoryBody from "@/components/stories/StoryBody";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { countStoryView, storyKeys, useDeleteStory, useStory, useToggleStoryLike } from "@/hooks/useTravelStories";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { categoryLabel } from "@/lib/stories";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

const Story = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { data, isLoading, isError } = useStory(slug);
  const like = useToggleStoryLike();
  const del = useDeleteStory();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [featuring, setFeaturing] = useState(false);
  const story = data?.story;
  const isAuthor = !!user && story?.author_id === user.id;

  useEffect(() => {
    if (story?.is_published) countStoryView(story.id);
  }, [story?.id, story?.is_published]);

  const share = async () => {
    if (!story) return;
    const url = `${publicOrigin()}/stories/${story.slug}`;
    try {
      if (navigator.share) await navigator.share({ title: story.title, text: story.excerpt ?? undefined, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied.");
      }
    } catch {
      // share sheet closed
    }
  };

  const toggleLike = () => {
    if (!story) return;
    if (!user) return navigate(`/auth?redirect=${encodeURIComponent(`/stories/${story.slug}`)}`);
    like.mutate({ id: story.id, liked: story.liked }, { onError: () => toast.error("Couldn't update your like.") });
  };

  const toggleFeature = async () => {
    if (!story) return;
    setFeaturing(true);
    const { error } = await supabase.from("guides").update({ is_featured: !story.is_featured }).eq("id", story.id);
    setFeaturing(false);
    if (error) return toast.error("Couldn't change featured.");
    toast.success(story.is_featured ? "No longer featured." : "Featured on Stories.");
    qc.invalidateQueries({ queryKey: storyKeys.all });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-3xl space-y-4 px-4 pt-28 sm:px-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
    );
  }

  if (isError || !story) {
    return (
      <div className="min-h-screen bg-background">
        <SEO title="Story not found" description="This story isn't available." />
        <Header />
        <div className="mx-auto max-w-xl px-4 pb-16 pt-28 sm:px-6">
          <h1 className="sr-only">Story not found</h1>
          <EmptyState
            icon={BookOpen}
            title="This story isn't here"
            description="It may have been removed, or it's a draft that only its author can see."
            action={{ label: "Read other stories", to: "/stories" }}
          />
        </div>
        <Footer />
      </div>
    );
  }

  const author = story.author?.full_name?.trim() || "Ridgeloom traveller";
  const eyebrow = [story.state, categoryLabel(story.category)].filter(Boolean).join(" · ");

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={story.title}
        description={story.excerpt ?? story.content.slice(0, 155)}
        image={story.cover_image ?? undefined}
        type="article"
        canonical={`${publicOrigin()}/stories/${story.slug}`}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: story.title,
          image: story.cover_image ?? undefined,
          datePublished: story.created_at,
          dateModified: story.updated_at,
          author: { "@type": "Person", name: author },
        }}
      />
      <Header />

      <article className="pb-16 pt-16 lg:pt-[4.5rem]">
        <header className="mx-auto w-full max-w-3xl space-y-5 px-4 pt-8 sm:px-6 sm:pt-12">
          <Link to="/stories" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            ← All stories
          </Link>
          {!story.is_published && (
            <p className="rounded-lg border border-dashed border-border bg-card px-3 py-2 text-sm text-muted-foreground" role="note">
              Draft: only you can see this. Edit it and choose Publish when it's ready.
            </p>
          )}
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            {story.is_featured && (
              <span className="mr-2 inline-flex items-center gap-1">
                <Star className="h-3 w-3" aria-hidden="true" /> Featured ·
              </span>
            )}
            {eyebrow}
          </p>
          <h1 className="font-display text-4xl leading-tight text-foreground text-balance sm:text-5xl">{story.title}</h1>
          {story.excerpt && <p className="text-lg leading-relaxed text-muted-foreground">{story.excerpt}</p>}
          {data.convoy && (
            <Link
              to={`/convoys/${data.convoy.id}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:border-foreground/30"
            >
              <Flag className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">
                From the convoy {data.convoy.title}
                {data.convoy.festival && <> to {data.convoy.festival.name}</>}
              </span>
            </Link>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link to={`/user/${story.author_id}`} className="shrink-0">
                <Avatar className="h-10 w-10">
                  {story.author?.avatar_url && <AvatarImage src={story.author.avatar_url} alt="" />}
                  <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">{author.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              </Link>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  <Link to={`/user/${story.author_id}`} className="truncate hover:underline">
                    {author}
                  </Link>
                  {story.author?.is_verified && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-label="Verified" />}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <time dateTime={story.created_at}>{fmtDate(story.created_at)}</time>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" /> {story.read_time_min ?? 1} min read
                  </span>
                  {!!story.views_count && (
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" aria-hidden="true" /> {story.views_count.toLocaleString("en-IN")}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {story.is_published && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={toggleLike}
                  disabled={like.isPending}
                  aria-pressed={story.liked}
                  className={story.liked ? "text-danger" : ""}
                >
                  <Heart className={`h-4 w-4 ${story.liked ? "fill-current" : ""}`} aria-hidden="true" />
                  <span className="ml-1 tabular-nums">{story.likes_count ?? 0}</span>
                  <span className="sr-only">{story.liked ? "Unlike" : "Like"}</span>
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={share} aria-label="Share this story">
                <Share2 className="h-4 w-4" />
              </Button>
              {story.is_published && !isAuthor && (
                <ModerationMenu targetType="story" targetId={story.id} ownerId={story.author_id} ownerName={author} />
              )}
            </div>
          </div>

          {(isAuthor || isAdmin) && (
            <div className="flex flex-wrap gap-2">
              {isAuthor && (
                <Button size="sm" variant="outline" asChild>
                  <Link to={`/stories/write?edit=${story.slug}`}>
                    <Pencil className="h-4 w-4" /> Edit
                  </Link>
                </Button>
              )}
              {isAdmin && story.is_published && (
                <Button size="sm" variant="outline" onClick={toggleFeature} disabled={featuring}>
                  <Star className="h-4 w-4" /> {story.is_featured ? "Unfeature" : "Feature"}
                </Button>
              )}
              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </div>
          )}
        </header>

        {story.cover_image && (
          <figure className="mx-auto mt-8 w-full max-w-5xl px-4 sm:px-6">
            <img src={story.cover_image} alt="" className="aspect-[16/9] w-full rounded-2xl bg-muted object-cover" decoding="async" />
          </figure>
        )}

        <div className="mx-auto mt-10 w-full max-w-3xl px-4 sm:px-6">
          <StoryBody content={story.content} />

          {(story.tags?.length ?? 0) > 0 && (
            <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
              {story.tags!.map((t) => (
                <li key={t} className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                  #{t}
                </li>
              ))}
            </ul>
          )}

          {story.destination_preload && (
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-foreground">
                Want to ride this? Start a plan to <strong>{story.destination_preload}</strong>.
              </p>
              <Button asChild>
                <Link to={`/plan?to=${encodeURIComponent(story.destination_preload)}`}>
                  <Navigation className="h-4 w-4" /> Plan this trip
                </Link>
              </Button>
            </div>
          )}
        </div>

        {data.related.length > 0 && (
          <section className="mx-auto mt-16 w-full max-w-5xl px-4 sm:px-6" aria-labelledby="related-h">
            <h2 id="related-h" className="mb-4 font-display text-2xl text-foreground">
              More stories{story.state ? ` from ${story.state}` : ""}
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {data.related.map((r) => (
                <Link key={r.id} to={`/stories/${r.slug}`} className="group overflow-hidden rounded-2xl border border-border bg-card">
                  <CardMedia image={r.cover_image ? { src: r.cover_image, alt: "" } : null} fallbackIcon={BookOpen} />
                  <div className="space-y-1 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">{r.state ?? categoryLabel(r.category)}</p>
                    <p className="font-display text-lg leading-snug text-foreground group-hover:underline">{r.title}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this story?</AlertDialogTitle>
            <AlertDialogDescription>It's removed for everyone, with its likes. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                del.mutate(story.id, {
                  onSuccess: () => {
                    toast.success("Story deleted.");
                    navigate("/stories");
                  },
                  onError: () => toast.error("Couldn't delete the story."),
                })
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Footer />
    </div>
  );
};

export default Story;
