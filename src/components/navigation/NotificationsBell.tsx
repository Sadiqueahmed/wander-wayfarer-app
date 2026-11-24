/** Header bell: unread count and the latest notifications, with a link to the full centre at /notifications. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import NotificationItem from "@/components/notifications/NotificationItem";
import PushPromptCard from "@/components/notifications/PushPromptCard";
import {
  useLatestNotifications,
  useNotificationActions,
  useUnreadCount,
  type AppNotification,
} from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";

const NotificationsBell = ({ className }: { className?: string }) => {
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const { data: items = [], isLoading } = useLatestNotifications(8);
  const { markRead, markAllRead } = useNotificationActions();

  const onOpen = (n: AppNotification) => {
    if (!n.is_read) markRead.mutate(n.id);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "relative flex h-10 w-10 desk:h-9 desk:w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            className,
          )}
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold tabular-nums text-primary-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Notifications</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="text-xs font-medium text-primary hover:underline disabled:opacity-50"
            >
              Mark all read
            </button>
          )}
        </div>
        <PushPromptCard className="m-3 mb-0" />
        {isLoading ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Bell className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">You're all caught up</p>
            <p className="mt-1 text-xs text-muted-foreground">Replies, friend requests and club news show up here.</p>
          </div>
        ) : (
          <ul className="max-h-96 divide-y divide-border/60 overflow-y-auto">
            {items.map((n) => (
              <li key={n.id}>
                <NotificationItem n={n} onOpen={onOpen} compact />
              </li>
            ))}
          </ul>
        )}
        <Link
          to="/notifications"
          onClick={() => setOpen(false)}
          className="block border-t border-border px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-muted/60"
        >
          See all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationsBell;
