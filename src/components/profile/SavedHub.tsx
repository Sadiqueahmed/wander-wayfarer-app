/**
 * The Saved section on /me (P8.1): a short look at saved stays, saved posts
 * and trips saved to this device, each with a link to its full page
 * (/saved?tab=stays, /saved, /offline).
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck, ChevronRight, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { listPacks } from "@/lib/offline/store";
import { useSavedStays } from "@/hooks/useSaved";
import { listingPath, placeLine } from "@/lib/listings/stays";

const PREVIEW = 3;

interface SavedPostRow {
  id: string;
  content: string;
  location: string | null;
}

async function fetchSavedPosts(userId: string): Promise<{ total: number; posts: SavedPostRow[] }> {
  const { data: rows, count } = await (supabase as any)
    .from("post_bookmarks")
    .select("post_id", { count: "exact" })
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(PREVIEW);
  const ids: string[] = (rows ?? []).map((r: { post_id: string }) => r.post_id);
  if (!ids.length) return { total: count ?? 0, posts: [] };
  const { data: posts } = await supabase.from("community_posts").select("id, content, location").in("id", ids);
  const byId = new Map((posts ?? []).map((p) => [p.id, p]));
  return {
    total: count ?? ids.length,
    posts: ids.map((id) => byId.get(id)).filter(Boolean) as SavedPostRow[],
  };
}

function Block({
  title,
  icon: Icon,
  seeAll,
  total,
  children,
}: {
  title: string;
  icon: React.ElementType;
  seeAll: string;
  total?: number;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
          <Icon className="h-4 w-4 text-primary" />
          {title}
          {total ? <span className="text-xs font-normal text-muted-foreground tabular-nums">{total}</span> : null}
        </h3>
        <Link to={seeAll} className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">
          See all <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      {children}
    </section>
  );
}

const rowClass = "flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50";

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

const SavedHub = ({ userId }: { userId: string }) => {
  const posts = useQuery({ queryKey: ["me-saved-posts", userId], queryFn: () => fetchSavedPosts(userId) });
  const packs = useQuery({ queryKey: ["me-offline-packs"], networkMode: "always", queryFn: listPacks });
  const saved = useSavedStays();

  return (
    <div className="space-y-8">
      <Block title="Saved stays" icon={BookmarkCheck} seeAll="/saved?tab=stays" total={saved.stays.length}>
        {saved.isLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : !saved.stays.length ? (
          <Empty>Tap the bookmark on any stay to shortlist it for a ride.</Empty>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {saved.stays.slice(0, PREVIEW).map((s) => (
              <li key={s.id}>
                <Link to={listingPath(s)} className={rowClass}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{s.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{placeLine(s)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Saved posts" icon={Bookmark} seeAll="/saved" total={posts.data?.total}>
        {posts.isLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : !posts.data?.posts.length ? (
          <Empty>Tap the bookmark on any community post to keep it here.</Empty>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {posts.data.posts.map((p) => (
              <li key={p.id}>
                <Link to={`/community/post/${p.id}`} className={rowClass}>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-foreground">{p.content || "Photo post"}</span>
                    {p.location && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{p.location}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Offline on this device" icon={WifiOff} seeAll="/offline" total={packs.data?.length}>
        {packs.isLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : !packs.data?.length ? (
          <Empty>
            Plan a route, then tap <strong>Save offline</strong>. It will work here with no signal.
          </Empty>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {packs.data.slice(0, PREVIEW).map((p) => (
              <li key={p.id}>
                <Link to={`/offline?pack=${encodeURIComponent(p.id)}`} className={rowClass}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{p.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {p.from} → {p.to}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </div>
  );
};

export default SavedHub;
