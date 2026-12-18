import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MapPin, Users, Calendar, Send, Route } from "lucide-react";
import { useTripInvites } from "@/hooks/useTripInvites";

interface TripInviteComposerProps {
  onClose?: () => void;
  /** Filled in from a saved trip (the app's Trip screen, P11.8 B5b); the invite links to it. */
  initial?: { tripId: string; routeSummary?: string; location?: string; startDate?: string };
}

const TripInviteComposer = ({ onClose, initial }: TripInviteComposerProps) => {
  const [content, setContent] = useState("");
  const [routeSummary, setRouteSummary] = useState(initial?.routeSummary ?? "");
  const [memberLimit, setMemberLimit] = useState(4);
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const { createTripInvite } = useTripInvites();

  const handleSubmit = () => {
    if (!content.trim() || !routeSummary.trim()) return;
    createTripInvite.mutate(
      { content, routeSummary, memberLimit, startDate: startDate || undefined, location: location || undefined, tripId: initial?.tripId },
      { onSuccess: () => onClose?.() }
    );
  };

  return (
    <Card className="p-6 border-primary/30 bg-primary/5">
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Badge className="gap-1.5 bg-primary/20 text-primary border-primary/30">
            <Users className="h-3.5 w-3.5" />
            Trip Invite
          </Badge>
          <span className="text-sm text-muted-foreground">Find travel buddies for your next adventure</span>
        </div>

        <Textarea
          placeholder="Describe your trip — what's the plan, what to expect, experience level needed..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="min-h-[80px] resize-none"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <Label className="flex items-center gap-1.5 mb-1.5">
              <Route className="h-3.5 w-3.5" /> Route
            </Label>
            <Input
              placeholder="e.g., Guwahati → Shillong → Cherrapunji"
              value={routeSummary}
              onChange={(e) => setRouteSummary(e.target.value)}
            />
          </div>
          <div>
            <Label className="flex items-center gap-1.5 mb-1.5">
              <MapPin className="h-3.5 w-3.5" /> Starting Location
            </Label>
            <Input
              placeholder="e.g., Guwahati"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div>
            <Label className="flex items-center gap-1.5 mb-1.5">
              <Calendar className="h-3.5 w-3.5" /> Start Date
            </Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label className="flex items-center gap-1.5 mb-1.5">
              <Users className="h-3.5 w-3.5" /> Looking for
            </Label>
            <Input
              type="number"
              min={1}
              max={20}
              value={memberLimit}
              onChange={(e) => setMemberLimit(parseInt(e.target.value) || 4)}
              placeholder="4"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          {onClose && <Button variant="ghost" onClick={onClose}>Cancel</Button>}
          <Button
            onClick={handleSubmit}
            disabled={!content.trim() || !routeSummary.trim() || createTripInvite.isPending}
            className="gap-2"
          >
            <Send className="h-4 w-4" />
            {createTripInvite.isPending ? "Posting..." : "Post Trip Invite"}
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default TripInviteComposer;
