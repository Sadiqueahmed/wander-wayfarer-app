import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Image as ImageIcon, BarChart3, MapPin, Smile, Route, ShieldAlert, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import PostComposer, { type ComposerMode } from "./PostComposer";
import TripInviteComposer from "./TripInviteComposer";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import { Link } from "react-router-dom";

interface Props {
  composerInitialText?: string;
  onComposerClear?: () => void;
}

const RichComposerTrigger = ({ composerInitialText, onComposerClear }: Props) => {
  const [open, setOpen] = useState(false);
  const [tripOpen, setTripOpen] = useState(false);
  const [mode, setMode] = useState<ComposerMode | undefined>(undefined);
  const [me, setMe] = useState<{ name: string; avatar: string | null }>({ name: "You", avatar: null });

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
          <Avatar className="h-10 w-10">
            <AvatarImage src={me.avatar || getDefaultAvatar({ name: me.name })} />
            <AvatarFallback className="bg-primary/10 text-primary">
              {me.name.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setMode(undefined); onComposerClear?.(); } }}>
            <DialogTrigger asChild>
              <button
                onClick={() => setMode(undefined)}
                className="flex-1 text-left min-h-10 rounded-full bg-muted hover:bg-muted/80 transition px-4 py-2.5 text-sm text-muted-foreground"
              >
                What's on your mind, {me.name.split(" ")[0]}?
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

        <div className="scroll-x no-scrollbar mt-3 flex gap-1 border-t pt-2 lg:grid lg:grid-cols-7">
          <QuickAction icon={<ImageIcon className="h-4 w-4 text-safe" />} label="Photo" onClick={() => openWith("photo")} />
          <QuickAction icon={<Video className="h-4 w-4 text-river" />} label="Video" onClick={() => openWith("video")} />
          <QuickAction icon={<BarChart3 className="h-4 w-4 text-primary" />} label="Poll" onClick={() => openWith("poll")} />
          <QuickAction icon={<MapPin className="h-4 w-4 text-clay" />} label="Location" onClick={() => openWith("location")} />
          <QuickAction icon={<Smile className="h-4 w-4 text-primary" />} label="Feeling" onClick={() => openWith("feeling")} />
          <QuickAction icon={<Route className="h-4 w-4 text-primary" />} label="Trip" onClick={() => setTripOpen(true)} />
          <Link to="/road#sos" className="contents">
            <QuickAction icon={<ShieldAlert className="h-4 w-4 text-destructive" />} label="SOS" />
          </Link>
        </div>
      </Card>

      {tripOpen && (
        <div className="mt-3">
          <TripInviteComposer onClose={() => setTripOpen(false)} />
        </div>
      )}
    </>
  );
};

const QuickAction = ({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick?: () => void }) => (
  <button
    onClick={onClick}
    className="flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap min-h-10 rounded-md px-2.5 py-2 text-xs font-medium desk:min-h-9 text-muted-foreground transition hover:bg-muted hover:text-foreground sm:text-sm"
    type="button"
  >
    {icon}
    <span>{label}</span>
  </button>
);

export default RichComposerTrigger;