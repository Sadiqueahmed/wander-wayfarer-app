import { formatDistanceToNowStrict } from "date-fns";
import { MapPin } from "lucide-react";
import type { PostPreview } from "@/hooks/useHome";
import { cn } from "@/lib/utils";

interface PostPreviewListProps {
  posts: PostPreview[];
  /** Light text for the espresso band. */
  inverse?: boolean;
}

/** Short quotes from community posts: text, author, place and age. */
const PostPreviewList = ({ posts, inverse = false }: PostPreviewListProps) => (
  <ul className="grid gap-3">
    {posts.map((p) => (
      <li
        key={p.id}
        className={cn("rounded-xl border p-4", inverse ? "border-paper/15 bg-paper/5" : "border-border bg-card")}
      >
        <p className={cn("line-clamp-3 text-sm leading-relaxed", inverse ? "text-paper" : "text-foreground")}>{p.content}</p>
        <p className={cn("mt-2 flex flex-wrap items-center gap-x-1.5 text-xs", inverse ? "text-paper/70" : "text-muted-foreground")}>
          <span className="font-medium">{p.author ?? "A traveller"}</span>
          {p.community && <span>in {p.community}</span>}
          {p.location && (
            <span className="inline-flex items-center gap-0.5">
              · <MapPin className="h-3 w-3" aria-hidden="true" />
              {p.location}
            </span>
          )}
          <span>· {formatDistanceToNowStrict(new Date(p.created_at), { addSuffix: true })}</span>
        </p>
      </li>
    ))}
  </ul>
);

export default PostPreviewList;
