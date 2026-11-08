import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, MessageCircle, Share, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useTripShare } from "@/hooks/useTripShare";
import { routeLine, sharePath, shareStats } from "@/lib/share/tripShare";
import type { Planner } from "./types";

/** Share (P4.5): turn the trip's public link on or off, then copy or send it. */
const ShareDialog = ({ tp }: { tp: Planner }) => {
  const trip = tp.trips.find((t) => t.id === tp.currentTripId);
  const share = useTripShare(trip);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Opening the dialog redraws the preview if the saved trip changed since.
  const { refresh } = share;
  useEffect(() => {
    if (open) void refresh();
    // Once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const saved = trip?.trip_data;
  const stops = (saved?.waypoints ?? []).filter((w) => w.lat !== 0 && w.lng !== 0);
  const stats = shareStats({
    days: saved?.dayPlans ?? [],
    distance_km: saved?.routeData?.distance ?? trip?.total_distance ?? null,
    stops,
  });

  const toggle = async (on: boolean) => {
    try {
      if (on) {
        await share.enable();
        toast.success("Your trip has a link", { description: "Anyone with it can see the route and days." });
      } else {
        await share.disable();
        toast("Link turned off", { description: "The page now says the trip isn't shared." });
      }
    } catch (err) {
      toast.error(on ? "Couldn't share the trip" : "Couldn't turn the link off", {
        description: err instanceof Error ? err.message : "Try again in a moment.",
      });
    }
  };

  const copy = async () => {
    if (!share.url) return;
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy", { description: "Select the link and copy it by hand." });
    }
  };

  const nativeShare = async () => {
    if (!share.url || !trip) return;
    try {
      await navigator.share({ title: trip.title, text: `${trip.title}: ${stats}`, url: share.url });
    } catch {
      // The share sheet was closed.
    }
  };

  const whatsApp = share.url && trip ? `https://wa.me/?text=${encodeURIComponent(`${trip.title}\n${share.url}`)}` : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={!trip} title={trip ? undefined : "Save the trip first"}>
          <Share className="mr-2 h-4 w-4" />
          Share
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share this trip</DialogTitle>
          <DialogDescription>A page with your route and days that anyone can open, and copy as their own trip.</DialogDescription>
        </DialogHeader>

        {trip && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
              <div className="space-y-1">
                <Label htmlFor="share-switch" className="text-sm font-semibold">
                  Anyone with the link can see it
                </Label>
                <p className="text-xs text-muted-foreground">
                  {share.shared ? "On. Turn it off any time; the link stops working." : "Off. Only you can see this trip."}
                </p>
              </div>
              {share.busy ? (
                <Loader2 className="mt-1 h-5 w-5 shrink-0 animate-spin text-muted-foreground" aria-label="Updating" />
              ) : (
                <Switch id="share-switch" checked={share.shared} onCheckedChange={(v) => void toggle(v)} />
              )}
            </div>

            {share.url && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input readOnly value={share.url} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className="text-xs" />
                  <Button variant="outline" size="icon" onClick={() => void copy()} aria-label="Copy link">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {whatsApp && (
                    <Button asChild size="sm">
                      <a href={whatsApp} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="mr-2 h-4 w-4" />
                        WhatsApp
                      </a>
                    </Button>
                  )}
                  {typeof navigator !== "undefined" && "share" in navigator && (
                    <Button variant="outline" size="sm" onClick={() => void nativeShare()}>
                      <Share2 className="mr-2 h-4 w-4" />
                      More
                    </Button>
                  )}
                  <Button asChild variant="ghost" size="sm">
                    <a href={sharePath(trip.share_slug!)} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open the page
                    </a>
                  </Button>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-muted/60 p-4 text-sm">
              <p className="mb-1.5 font-semibold text-foreground">What people see</p>
              <p className="text-foreground">{trip.title}</p>
              {stats && <p className="text-muted-foreground">{stats}</p>}
              {stops.length > 0 && <p className="mt-1 text-muted-foreground">{routeLine(stops, 8)}</p>}
              <p className="mt-2 text-xs text-muted-foreground">
                Your profile name and photo, the stops and the day plan. Not your dates, budget, travellers or costs.
              </p>
              {tp.hasUnsavedChanges && !tp.autoSaveEnabled && (
                <p className="mt-2 text-xs font-medium text-primary">You have unsaved changes. The page shows the last saved version.</p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ShareDialog;
