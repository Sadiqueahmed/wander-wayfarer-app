import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { MessageSquare } from "lucide-react";
import { UserPlus, Check, X, Users, MapPin, CheckCircle2 } from "lucide-react";
import { useFriendRequests } from "@/hooks/useFriendRequests";

interface FriendRequestsProps {
  userId: string;
}

const FriendRequests = ({ userId }: FriendRequestsProps) => {
  const { incomingQuery, friendsQuery, acceptRequest, rejectRequest, unfriend } = useFriendRequests(userId);
  const incoming = incomingQuery.data || [];
  const friends = friendsQuery.data || [];

  return (
    <div className="space-y-6">
      {/* Pending Requests */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Friend Requests
            {incoming.length > 0 && (
              <Badge variant="destructive" className="text-xs">{incoming.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {incoming.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No pending friend requests</p>
          ) : (
            <div className="space-y-3">
              {incoming.map((req) => (
                <div key={req.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Link to={`/user/${req.sender_id}`}>
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={req.profile?.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-sm">
                        {(req.profile?.full_name || "U")[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link to={`/user/${req.sender_id}`} className="font-medium text-sm hover:underline flex items-center gap-1">
                      {req.profile?.full_name || "Traveller"}
                      {req.profile?.is_verified && <CheckCircle2 className="h-3 w-3 text-accent" />}
                    </Link>
                    {req.profile?.location && (
                      <p className="text-xs text-muted-foreground flex items-center gap-0.5">
                        <MapPin className="h-2.5 w-2.5" />{req.profile.location}
                      </p>
                    )}
                    {(req as any).message && (
                      <p className="text-xs text-muted-foreground mt-1 italic flex items-start gap-1 bg-muted/50 rounded p-1.5">
                        <MessageSquare className="h-3 w-3 mt-0.5 flex-shrink-0" />
                        <span className="line-clamp-2">{(req as any).message}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" className="h-8 gap-1" onClick={() => acceptRequest.mutate(req.id)}>
                      <Check className="h-3.5 w-3.5" />Accept
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => rejectRequest.mutate(req.id)}>
                      <X className="h-3.5 w-3.5" />Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Friends List */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Friends
            <span className="text-sm font-normal text-muted-foreground">({friends.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {friends.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No friends yet. Start connecting with fellow travellers!</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {friends.map((friend: any) => (
                <div key={friend.user_id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                  <Link to={`/user/${friend.user_id}`}>
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={friend.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        {(friend.full_name || "U")[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link to={`/user/${friend.user_id}`} className="font-medium text-sm hover:underline truncate block">
                      {friend.full_name || "Traveller"}
                    </Link>
                    {friend.location && (
                      <p className="text-xs text-muted-foreground truncate">{friend.location}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default FriendRequests;
