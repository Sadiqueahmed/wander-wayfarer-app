/**
 * /notifications (P6.3): everything the bell has, all of it. All or unread,
 * grouped by day, 20 at a time. Tapping one opens what it's about and marks it
 * read; each can be deleted.
 */
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, Bell, CheckCheck, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, FilterBar, PageHeader } from "@/components/design";
import NotificationItem from "@/components/notifications/NotificationItem";
import PushPromptCard from "@/components/notifications/PushPromptCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useNotificationActions,
  useNotificationFeed,
  useUnreadCount,
  type AppNotification,
} from "@/hooks/useNotifications";
import { groupByDay, unreadLabel } from "@/lib/notifications";

const Notifications = () => {
  const [params, setParams] = useSearchParams();
  const unreadOnly = params.get("show") === "unread";
  const unread = useUnreadCount();
  const feed = useNotificationFeed(unreadOnly);
  const { markRead, markAllRead, remove } = useNotificationActions();
  const items = feed.data ?? [];

  const setFilter = (v: string) => {
    const next = new URLSearchParams(params);
    if (v === "unread") next.set("show", "unread");
    else next.delete("show");
    setParams(next, { replace: true });
  };

  const onOpen = (n: AppNotification) => {
    if (!n.is_read) markRead.mutate(n.id);
  };

  const onDelete = (n: AppNotification) =>
    remove.mutate(n.id, { onError: () => toast.error("Couldn't delete that. Try again.") });

  const onMarkAll = () =>
    markAllRead.mutate(undefined, {
      onSuccess: () => toast.success("All caught up"),
      onError: () => toast.error("Couldn't mark them read. Try again."),
    });

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Notifications — Ridgeloom" description="Replies, friend requests, club news and host updates." />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="You"
          title="Notifications"
          description="Replies, friend requests, club news and updates on your listings."
          actions={
            unread > 0 && (
              <Button variant="outline" size="sm" onClick={onMarkAll} disabled={markAllRead.isPending}>
                <CheckCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Mark all read
              </Button>
            )
          }
          className="max-w-3xl"
        >
          <FilterBar
            label="Show"
            options={[
              { value: "all", label: "All" },
              { value: "unread", label: "Unread", count: unread },
            ]}
            value={unreadOnly ? "unread" : "all"}
            onChange={setFilter}
            trailing={<span className="text-sm text-muted-foreground">{unreadLabel(unread)}</span>}
          />
        </PageHeader>

        <div className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-6">
          <PushPromptCard className="mb-6" />
          {feed.isLoading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading notifications">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : feed.isError ? (
            <EmptyState
              icon={AlertTriangle}
              title="Your notifications couldn't load"
              description="Check your connection and try again."
              action={{ label: "Try again", onClick: () => feed.refetch() }}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title={unreadOnly ? "Nothing unread" : "No notifications yet"}
              description={
                unreadOnly
                  ? "You've seen everything. New replies and club news will show up here."
                  : "When someone replies to your post, sends a friend request or your club plans a ride, you'll see it here."
              }
              action={unreadOnly ? { label: "Show all", onClick: () => setFilter("all") } : { label: "Go to Community", to: "/community" }}
            />
          ) : (
            <div className="space-y-8">
              {groupByDay(items).map((group) => (
                <section key={group.label} aria-labelledby={`group-${group.label}`}>
                  <h2
                    id={`group-${group.label}`}
                    className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground"
                  >
                    {group.label}
                  </h2>
                  <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
                    {group.items.map((n) => (
                      <li key={n.id}>
                        <NotificationItem
                          n={n}
                          onOpen={onOpen}
                          actions={
                            <button
                              type="button"
                              onClick={() => onDelete(n)}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              aria-label={`Delete notification: ${n.title}`}
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {feed.hasNextPage && (
                <div className="text-center">
                  <Button variant="outline" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
                    {feed.isFetchingNextPage ? "Loading…" : "Show older"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Notifications;
