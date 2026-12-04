import { formatDistanceToNowStrict } from "date-fns";
import { MapPin } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { PostPreview } from "@/hooks/useHome";
import { cn } from "@/lib/utils";

interface PostPreviewListProps {
  posts: PostPreview[];
  /** Light text for the espresso band. */
  inverse?: boolean;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "T";

/**
 * Short quotes from community posts: the rider's face, the text, the club and the age, plus the post's first photo
 * when it has one. Only real images: a post without a photo stays text.
 */
const PostPreviewList = ({ posts, inverse = false }: PostPreviewListProps) => (
  <ul className="grid gap-3">
    {posts.map((p) => {
      const author = p.author ?? "A traveller";
      return (
        <li
          key={p.id}
          className={cn(
            "flex gap-3 rounded-xl border p-4",
            inverse ? "border-paper/15 bg-paper/5" : "border-border bg-card",
          )}
        >
          <div className="min-w-0 flex-1">
            <p className={cn("line-clamp-3 text-sm leading-relaxed", inverse ? "text-paper" : "text-foreground")}>
              {p.content}
            </p>
            <div
              className={cn(
                "mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs",
                inverse ? "text-paper/70" : "text-muted-foreground",
              )}
            >
              <Avatar className="h-5 w-5">
                {p.authorAvatar && <AvatarImage src={p.authorAvatar} alt="" loading="lazy" />}
                <AvatarFallback
                  className={cn("text-[9px] font-semibold", inverse ? "bg-paper/15 text-paper" : "bg-primary/10 text-primary")}
                >
                  {initials(author)}
                </AvatarFallback>
              </Avatar>
              <span className="font-medium">{author}</span>
              {p.community && (
                <span className="inline-flex items-center gap-1">
                  in
                  {p.communityCover && (
                    <img
                      src={p.communityCover}
                      alt=""
                      width={16}
                      height={16}
                      loading="lazy"
                      decoding="async"
                      className="h-4 w-4 rounded object-cover"
                    />
                  )}
                  {p.community}
                </span>
              )}
              {p.location && (
                <span className="inline-flex items-center gap-0.5">
                  · <MapPin className="h-3 w-3" aria-hidden="true" />
                  {p.location}
                </span>
              )}
              <span>· {formatDistanceToNowStrict(new Date(p.created_at), { addSuffix: true })}</span>
            </div>
          </div>
          {p.image && (
            <img
              src={p.image}
              alt=""
              width={72}
              height={72}
              loading="lazy"
              decoding="async"
              className="h-[72px] w-[72px] shrink-0 rounded-lg object-cover"
            />
          )}
        </li>
      );
    })}
  </ul>
);

export default PostPreviewList;
