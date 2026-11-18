/**
 * Riders on your route (Community redesign slice d): Explorer Match as one
 * small card. It says how many riders share your dates and opens the full
 * Explorer Match (windows, matches, Say hi) in a side sheet. On desktop it sits
 * in the right column; on phones it sits in Rides. Old `?tab=match` links open
 * the sheet straight away.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import ExplorerMatch from "@/components/hearth/ExplorerMatch";
import { SideCard } from "@/components/community/home/SideCards";
import { useAuth } from "@/hooks/useAuth";
import { useMatches, useMyWindows } from "@/hooks/useExplorerMatch";
import { formatRange, joinStates, ridersOnRouteLine } from "@/lib/community/match";

const FACES = 4;

const RidersOnRouteCard = ({ autoOpen = false }: { autoOpen?: boolean }) => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const windows = useMyWindows();
  const myWindows = windows.data ?? [];
  const hasWindow = myWindows.length > 0;
  const matches = useMatches(hasWindow);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen]);

  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
  const found = matches.data ?? [];
  const next = myWindows[0];

  let body;
  if (loading || (user && (windows.isLoading || (hasWindow && matches.isLoading)))) {
    body = <Skeleton className="h-16 w-full rounded-lg" />;
  } else if (!user || !hasWindow) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">Add where you'll ride and when, and see who'll be on the same roads.</p>
        <Button size="sm" variant="outline" className="mt-3 w-full" onClick={user ? () => setOpen(true) : signIn}>
          {user ? "Add your dates" : "Sign in to add your dates"}
        </Button>
      </>
    );
  } else {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          {joinStates(next.states)} · {formatRange(next.start_date, next.end_date)}
          {myWindows.length > 1 && ` +${myWindows.length - 1} more`}
        </p>
        <div className="mt-3 flex items-center gap-3">
          {found.length > 0 && (
            <div className="flex -space-x-2" aria-hidden="true">
              {found.slice(0, FACES).map((m) => (
                <Avatar key={m.user_id} className="h-8 w-8 border-2 border-card">
                  {m.avatar_url && <AvatarImage src={m.avatar_url} alt="" />}
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {(m.full_name?.trim() || "T").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              ))}
            </div>
          )}
          <p className="text-sm font-medium text-foreground">{ridersOnRouteLine(found.length)}</p>
        </div>
        <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => setOpen(true)}>
          {found.length > 0 ? "See riders" : "Your travel windows"}
        </Button>
      </>
    );
  }

  return (
    <>
      <SideCard title="Riders on your route">
        {body}
      </SideCard>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-lg">
          <SheetHeader className="mb-6 pr-6 text-left">
            <SheetTitle className="font-display text-2xl">Find people heading your way</SheetTitle>
            <SheetDescription>
              Say where in the Northeast you'll be and when. We'll show riders and travellers in the same states on
              overlapping dates. Only they can see your window, and only while yours is up.
            </SheetDescription>
          </SheetHeader>
          <ExplorerMatch bare />
        </SheetContent>
      </Sheet>
    </>
  );
};

export default RidersOnRouteCard;
