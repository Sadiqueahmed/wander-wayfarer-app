import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Users, MousePointer2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useTripPresence, colorFor, type PresenceUser } from "@/hooks/useTripPresence";

interface Props {
  tripKey: string | null;
  containerRef: React.RefObject<HTMLElement>;
  /** The app's full-screen map: its own Back / Co-pilot / Trip tools buttons own the corners. */
  bare?: boolean;
}

/**
 * Lightweight realtime collaboration overlay:
 * - Tracks viewers on the same `tripKey` via Supabase Presence
 * - Broadcasts local cursor position (normalized 0..1) and renders remote cursors
 * - Renders a viewer-avatar stack
 */
const CollaboratorsLayer = ({ tripKey, containerRef, bare = false }: Props) => {
  const [me, setMe] = useState<PresenceUser | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !active) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      setMe({
        user_id: user.id,
        name: profile?.full_name || user.email?.split("@")[0] || "Traveler",
        avatar_url: profile?.avatar_url ?? null,
        color: colorFor(user.id),
      });
    })();
    return () => { active = false; };
  }, []);

  const { viewers, cursors, broadcastCursor } = useTripPresence(tripKey, me);

  // Track mouse over container, broadcast normalized coords
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !me || !tripKey) return;
    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      broadcastCursor(x, y);
    };
    el.addEventListener("mousemove", onMove);
    return () => el.removeEventListener("mousemove", onMove);
  }, [containerRef, me, tripKey, broadcastCursor]);

  if (!tripKey || !me) return null;

  return (
    <>
      {/* Viewer avatar stack, only when someone else is here ("1, you" tells nobody anything).
          Top-right of the map card; in the app, top centre, clear of its corner buttons. */}
      {viewers.length > 0 && (
      <div className={`pointer-events-auto absolute z-20 ${bare ? "left-1/2 top-[1.125rem] -translate-x-1/2" : "right-3 top-3"} flex items-center gap-2 rounded-full bg-background/90 backdrop-blur px-2 py-1 shadow-md border`}>
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                  {viewers.length + 1}
                </Badge>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {viewers.length === 0
                ? "You're the only one viewing"
                : `${viewers.length} other ${viewers.length === 1 ? "viewer" : "viewers"}`}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="flex -space-x-2">
          <Avatar className="h-6 w-6 ring-2 ring-background" style={{ outline: `2px solid ${me.color}` }}>
            <AvatarImage src={me.avatar_url || undefined} />
            <AvatarFallback className="text-xs">{me.name.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          {viewers.slice(0, 4).map((v) => (
            <TooltipProvider key={v.user_id} delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Avatar className="h-6 w-6 ring-2 ring-background" style={{ outline: `2px solid ${v.color}` }}>
                    <AvatarImage src={v.avatar_url || undefined} />
                    <AvatarFallback className="text-xs">{v.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                </TooltipTrigger>
                <TooltipContent side="bottom">{v.name}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ))}
          {viewers.length > 4 && (
            <div className="h-6 w-6 rounded-full bg-muted ring-2 ring-background flex items-center justify-center text-xs font-medium">
              +{viewers.length - 4}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Remote cursors */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {Object.values(cursors).map((c) => (
          <div
            key={c.user_id}
            className="absolute transition-[left,top] duration-75 ease-out"
            style={{
              left: `${c.x * 100}%`,
              top: `${c.y * 100}%`,
              transform: "translate(-2px, -2px)",
            }}
          >
            <MousePointer2
              className="h-4 w-4 drop-shadow"
              style={{ color: c.color, fill: c.color }}
            />
            <span
              className="ml-3 -mt-1 inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium text-white shadow"
              style={{ backgroundColor: c.color }}
            >
              {c.name}
            </span>
          </div>
        ))}
      </div>
    </>
  );
};

export default CollaboratorsLayer;