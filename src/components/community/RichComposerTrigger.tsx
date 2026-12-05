import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Image as ImageIcon, BarChart3, Flag, Route, Signpost } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PostComposer, { type ComposerMode } from "./PostComposer";
import TripInviteComposer from "./TripInviteComposer";
import RoadUpdateComposer from "./RoadUpdateComposer";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import MomentRing from "@/components/community/moments/MomentRing";

interface Props {
  composerInitialText?: string;
  onComposerClear?: () => void;
}

const RichComposerTrigger = ({ composerInitialText, onComposerClear }: Props) => {
  const [open, setOpen] = useState(false);
  const [tripOpen, setTripOpen] = useState(false);
  const [roadOpen, setRoadOpen] = useState(false);
  const [mode, setMode] = useState<ComposerMode | undefined>(undefined);
  const [me, setMe] = useState<{ id: string | null; name: string; avatar: string | null }>({ id: null, name: "You", avatar: null });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("user_id", user.id)
        .maybeSingle();
      setMe({
        id: user.id,
        name: profile?.full_name || user.email?.split("@")[0] || "You",
        avatar: profile?.avatar_url || null,
      });
    })();
  }, []);

  // Auto-open when an initial text is requested from outside
  useEffect(() => {
    if (composerInitialText && composerInitialText.length > 0) setOpen(true);
  }, [composerInitialText]);

  const openWith = (m?: ComposerMode) => {
    setMode(m);
    setOpen(true);
  };

  return (
    <>
      <Card className="p-3 sm:p-4">
        <div className="flex items-center gap-3">
          <MomentRing userId={me.id} name="You" label="View your moment">
            <Avatar className="h-10 w-10">
              <AvatarImage src={me.avatar || getDefaultAvatar({ name: me.name })} />
              <AvatarFallback className="bg-primary/10 text-primary">
                {me.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </MomentRing>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setMode(undefined); onComposerClear?.(); } }}>
            <DialogTrigger asChild>
              <button
                onClick={() => setMode(undefined)}
                className="flex-1 text-left min-h-10 rounded-full bg-muted hover:bg-muted/80 transition px-4 py-2.5 text-sm text-muted-foreground"
              >
                How's the road, {me.name === "You" ? "rider" : me.name.split(" ")[0]}?
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create post</DialogTitle>
              </DialogHeader>
              <PostComposer
                initialText={composerInitialText}
                initialMode={mode}
                onClear={() => { setOpen(false); setMode(undefined); onComposerClear?.(); }}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* One row that scrolls sideways; the right edge fades so riders see there's more (R1.31c). */}
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pt-1 pr-8 [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] sm:pr-0 sm:[mask-image:none]">
          <QuickAction road icon={<Signpost className="h-4 w-4" aria-hidden="true" />} label="Road update" onClick={() => setRoadOpen(true)} />
          <QuickAction icon={<ImageIcon className="h-4 w-4 text-safe" aria-hidden="true" />} label="Photo" onClick={() => openWith("photo")} />
          <QuickAction icon={<BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />} label="Poll" onClick={() => openWith("poll")} />
          <QuickAction icon={<Route className="h-4 w-4 text-primary" aria-hidden="true" />} label="Trip invite" onClick={() => setTripOpen(true)} />
          <Link to="/festivals" className={chipClass(false)}>
            <Flag className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Convoy</span>
          </Link>
        </div>
      </Card>

      <Dialog open={roadOpen} onOpenChange={setRoadOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Road update</DialogTitle>
          </DialogHeader>
          {roadOpen && <RoadUpdateComposer onDone={() => setRoadOpen(false)} />}
        </DialogContent>
      </Dialog>

      {tripOpen && (
        <div className="mt-3">
          <TripInviteComposer onClose={() => setTripOpen(false)} />
        </div>
      )}
    </>
  );
};

const chipClass = (road: boolean) =>
  cn(
    "inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors desk:min-h-9",
    road ? "border-accent/30 bg-accent/10 text-accent hover:bg-accent/15" : "border-border text-foreground hover:bg-muted",
  );

const QuickAction = ({ icon, label, onClick, road = false }: { icon: React.ReactNode; label: string; onClick?: () => void; road?: boolean }) => (
  <button onClick={onClick} className={chipClass(road)} type="button">
    {icon}
    <span>{label}</span>
  </button>
);

export default RichComposerTrigger;