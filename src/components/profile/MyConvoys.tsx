/**
 * Profile → Trips: your convoys coming up (ones you started, or said going or
 * interested to). Replaced the Pack Rides "Group rides" card in the Community
 * redesign's slice d.
 */
import { Link } from "react-router-dom";
import { Flag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DateTile } from "@/components/community/home/SideCards";
import { useUpcomingConvoys } from "@/hooks/useConvoys";
import { eventWhen } from "@/lib/community/clubs";
import { myConvoys, myRsvp } from "@/lib/community/home";

const MyConvoys = ({ userId }: { userId: string }) => {
  const { data = [], isLoading } = useUpcomingConvoys();
  const mine = myConvoys(data, userId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Flag className="h-5 w-5 text-primary" aria-hidden="true" />
          Your convoys
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No convoys coming up.{" "}
            <Link to="/community?tab=rides" className="font-medium text-primary hover:underline">
              Find one to ride with
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {mine.map((c) => {
              const role = c.creator_id === userId ? "You started it" : myRsvp(c.rsvps, userId) === "going" ? "Going" : "Interested";
              return (
                <li key={c.id}>
                  <Link to={`/convoys/${c.id}`} className="group flex items-center gap-3 py-2.5">
                    <DateTile value={c.event_date} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground group-hover:underline">{c.title}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {[(c.cafe ?? c.festival)?.name, eventWhen(c), role].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export default MyConvoys;
