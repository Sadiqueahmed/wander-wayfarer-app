/** One notification row: icon, title, body, time. Opens its link and marks it read. Used by the bell and /notifications. */
import type { ElementType, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AtSign,
  Bell,
  CalendarDays,
  Home,
  MessageCircle,
  Newspaper,
  Route,
  Star,
  UserPlus,
  Users, ShieldCheck } from "lucide-react";
import type { AppNotification } from "@/hooks/useNotifications";
import { notificationKind, notificationLink, notificationTitle, timeAgo, type NotificationKind } from "@/lib/notifications";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationKind, ElementType> = {
  comment: MessageCircle,
  mention: AtSign,
  post: Newspaper,
  friend: UserPlus,
  trip: Route,
  club: Users,
  event: CalendarDays,
  host: Home,
  review: Star,
  safety: ShieldCheck,
  other: Bell,
};

interface Props {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
  /** Extra controls on the right (the page's delete button). */
  actions?: ReactNode;
  /** Buttons under the text, e.g. Confirm / Delete on a friend request (R1.61d). */
  footer?: ReactNode;
  compact?: boolean;
}

const NotificationItem = ({ n, onOpen, actions, footer, compact }: Props) => {
  const Icon = ICONS[notificationKind(n.type)];
  const to = notificationLink(n);

  const content = (
    <>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-full",
          compact ? "h-8 w-8" : "h-10 w-10",
          n.is_read ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
        )}
        aria-hidden="true"
      >
        <Icon className={compact ? "h-4 w-4" : "h-[18px] w-[18px]"} />
        {!n.is_read && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm text-foreground", !n.is_read && "font-medium")}>
          {!n.is_read && <span className="sr-only">Unread: </span>}
          {notificationTitle(n.title)}
        </span>
        {n.body && (
          <span className={cn("block text-muted-foreground", compact ? "line-clamp-2 text-xs" : "line-clamp-3 text-sm")}>
            {n.body}
          </span>
        )}
        <span className="mt-0.5 block text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
      </span>
    </>
  );

  const rowClass = cn(
    "flex min-w-0 flex-1 gap-3 text-left",
    compact ? "px-4 py-2.5" : "px-4 py-3 sm:px-5",
  );

  return (
    <div className={cn("transition-colors", !n.is_read && "bg-primary/[0.04]")}>
    <div className={cn("group flex items-start", to && "hover:bg-muted/60")}>
      {to ? (
        <Link to={to} onClick={() => onOpen(n)} className={cn(rowClass, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}>
          {content}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => onOpen(n)}
          className={cn(rowClass, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}
        >
          {content}
        </button>
      )}
      {actions && <div className="flex shrink-0 items-center self-center pr-2 sm:pr-3">{actions}</div>}
    </div>
    {/* Under the text: the icon column is 40px + 12px gap past the row's 16px padding. */}
    {footer && <div className={cn("flex gap-2 pb-3", compact ? "pl-[60px] pr-4" : "pl-[68px] pr-4 sm:pl-[72px]")}>{footer}</div>}
    </div>
  );
};

export default NotificationItem;
