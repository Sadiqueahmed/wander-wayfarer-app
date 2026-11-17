import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Section } from "@/components/design";
import { useLatestPosts } from "@/hooks/useHome";
import PostPreviewList from "./PostPreviewList";

/** Guest invitation to the community, with the latest real posts when there are any. */
const CommunityTeaser = () => {
  const { data: posts } = useLatestPosts(3);
  const hasPosts = !!posts && posts.length > 0;

  return (
    <Section id="community-teaser" tone="inverse">
      <div className={hasPosts ? "grid gap-10 lg:grid-cols-2 lg:items-center" : "max-w-2xl"}>
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">Community</p>
          <h2 id="community-teaser-title" className="font-display text-2xl leading-tight sm:text-4xl">
            Ride with people who know these roads.
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-paper/75 sm:mt-4 sm:text-base">
            Ask about a road before you leave, share what you found, join a riding club and find people for a group trip.
            Every place and stay here gets better because a traveller added to it.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 sm:mt-6">
            <Link
              to="/community"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Open the community
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/auth"
              className="inline-flex h-10 items-center rounded-lg border border-paper/30 px-4 text-sm font-medium text-paper transition-colors hover:bg-paper/10"
            >
              Create an account
            </Link>
          </div>
        </div>
        {hasPosts && (
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-paper/70">Latest from travellers</h3>
            <PostPreviewList posts={posts} inverse />
          </div>
        )}
      </div>
    </Section>
  );
};

export default CommunityTeaser;
