import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, HandCoins, CheckCheck, Users, UserPlus, UserCheck, AtSign, MessageSquare, Sparkles } from "lucide-react";
import { useNotifications, type Notification } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";

const NotificationBell = () => {
  const { notifications, unreadCount, loading, markAsRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  const handleClick = (n: Notification) => {
    if (!n.is_read) markAsRead(n.id);
    if (n.type === "friend-request") {
      navigate("/profile?tab=friends");
    } else if (n.type === "friend-accepted" && n.actor_id) {
      navigate(`/user/${n.actor_id}`);
    } else if (n.type === "trip-join-request" && n.post_id) {
      navigate(`/community#post-${n.post_id}`);
    } else if (n.type === "mention" || n.type === "comment" || n.type === "new-post") {
      navigate(n.post_id ? `/community#post-${n.post_id}` : "/community");
    } else if (n.post_id) {
      navigate("/community");
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 text-xs bg-destructive text-destructive-foreground rounded-full flex items-center justify-center">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h4 className="font-semibold text-sm">Notifications</h4>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="text-xs h-7 gap-1" onClick={markAllRead}>
              <CheckCheck className="h-3 w-3" />
              Mark all read
            </Button>
          )}
        </div>

        <ScrollArea className="max-h-80">
          {loading ? (
            <div className="p-4 text-center text-sm text-muted-foreground">Loading...</div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No notifications yet
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className={`w-full text-left px-4 py-3 border-b last:border-0 hover:bg-muted/50 transition-colors flex gap-3 items-start ${
                  !n.is_read ? "bg-primary/5" : ""
                }`}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {n.type === "friend-request" ? (
                    <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                      <UserPlus className="h-4 w-4 text-primary" />
                    </div>
                  ) : n.type === "friend-accepted" ? (
                    <div className="h-8 w-8 rounded-full bg-green-500/20 flex items-center justify-center">
                      <UserCheck className="h-4 w-4 text-green-600" />
                    </div>
                  ) : n.type === "trip-join-request" ? (
                    <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                      <Users className="h-4 w-4 text-primary" />
                    </div>
                  ) : n.type === "cost-sharing-reply" ? (
                    <div className="h-8 w-8 rounded-full bg-accent/20 flex items-center justify-center">
                      <HandCoins className="h-4 w-4 text-accent-foreground" />
                    </div>
                  ) : n.type === "mention" ? (
                    <div className="h-8 w-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                      <AtSign className="h-4 w-4 text-amber-600" />
                    </div>
                  ) : n.type === "comment" ? (
                    <div className="h-8 w-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <MessageSquare className="h-4 w-4 text-blue-600" />
                    </div>
                  ) : n.type === "new-post" ? (
                    <div className="h-8 w-8 rounded-full bg-primary/15 flex items-center justify-center">
                      <Sparkles className="h-4 w-4 text-primary" />
                    </div>
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bell className="h-4 w-4 text-primary" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${!n.is_read ? "font-semibold" : "font-medium"}`}>{n.title}</p>
                  {n.body && <p className="text-xs text-muted-foreground line-clamp-2">{n.body}</p>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </p>
                </div>
                {!n.is_read && (
                  <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
                )}
              </button>
            ))
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationBell;
