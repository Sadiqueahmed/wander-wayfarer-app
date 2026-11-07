/**
 * VibeRatingDialog — Rate a trip participant after a completed trip.
 */
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Star, Loader2, Clock, Compass, Shield, PartyPopper, Handshake, MessageCircle, Mountain, HandHeart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const VIBE_TAGS = [
  { label: "Punctual", icon: Clock },
  { label: "Great Navigator", icon: Compass },
  { label: "Safe Rider", icon: Shield },
  { label: "Fun Company", icon: PartyPopper },
  { label: "Helpful", icon: Handshake },
  { label: "Good Communicator", icon: MessageCircle },
  { label: "Adventurous", icon: Mountain },
  { label: "Respectful", icon: HandHeart },
];

interface VibeRatingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripId: string;
  ratedUserId: string;
  ratedUserName: string;
  raterId: string;
  onRated?: () => void;
}

const VibeRatingDialog = ({
  open, onOpenChange, tripId, ratedUserId, ratedUserName, raterId, onRated
}: VibeRatingDialogProps) => {
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 5)
    );
  };

  const handleSubmit = async () => {
    if (rating === 0) {
      toast({ variant: "destructive", title: "Please select a rating" });
      return;
    }
    setSaving(true);
    const { error } = await (supabase as any)
      .from("vibe_ratings")
      .upsert({
        trip_id: tripId,
        rater_id: raterId,
        rated_user_id: ratedUserId,
        rating,
        vibe_tags: selectedTags,
        comment: comment.trim() || null,
      }, { onConflict: "trip_id,rater_id,rated_user_id" });

    if (error) {
      toast({ variant: "destructive", title: "Rating failed", description: error.message });
    } else {
      toast({ title: "Rating saved", description: `You rated ${ratedUserName}` });
      onRated?.();
      onOpenChange(false);
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-center">Rate {ratedUserName}</DialogTitle>
          <p className="text-sm text-muted-foreground text-center">How was your trip together?</p>
        </DialogHeader>

        {/* Stars */}
        <div className="flex justify-center gap-1.5 py-3">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              onClick={() => setRating(star)}
              className="transition-transform hover:scale-110"
            >
              <Star
                className={`h-8 w-8 ${
                  star <= (hoverRating || rating)
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/30"
                }`}
              />
            </button>
          ))}
        </div>

        {/* Vibe Tags */}
        <div>
          <p className="text-sm font-medium mb-2">What were they like? (pick up to 5)</p>
          <div className="flex flex-wrap gap-1.5">
            {VIBE_TAGS.map((tag) => (
              <Badge
                key={tag.label}
                variant={selectedTags.includes(tag.label) ? "default" : "outline"}
                className="cursor-pointer text-xs hover:bg-primary/20 transition-colors"
                onClick={() => toggleTag(tag.label)}
              >
                <tag.icon className="h-3.5 w-3.5 mr-1 inline" aria-hidden="true" />{tag.label}
              </Badge>
            ))}
          </div>
        </div>

        {/* Comment */}
        <Textarea
          placeholder="Optional: Share your experience..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={250}
          rows={2}
          className="resize-none"
        />

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={saving || rating === 0} className="w-full">
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Submit Rating
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default VibeRatingDialog;
