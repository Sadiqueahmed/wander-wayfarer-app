/**
 * Reviews on the place page (P3.2): a rating summary, the signed-in user's own
 * review (add, edit, delete), and everyone else's. One review per person per place.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/design";
import RatingBreakdown from "@/components/reviews/RatingBreakdown";
import Stars, { StarPicker } from "@/components/reviews/Stars";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import {
  useDeleteReview,
  usePlaceReviews,
  useSaveReview,
  type Place,
  type PlaceReview,
  type ReviewInput,
} from "@/hooks/usePlace";
import { ratingSummary, visitedLabel } from "@/lib/places";

const MAX_BODY = 2000;

const thisMonth = () => new Date().toISOString().slice(0, 7);

function ReviewForm({
  place,
  userId,
  existing,
  onDone,
}: {
  place: Place;
  userId: string;
  existing?: PlaceReview;
  onDone: () => void;
}) {
  const [input, setInput] = useState<ReviewInput>({
    rating: existing?.rating ?? 0,
    body: existing?.body ?? "",
    visitedMonth: existing?.visited_on?.slice(0, 7) ?? "",
  });
  const save = useSaveReview(place);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.rating < 1) {
      toast.error("Pick a star rating first.");
      return;
    }
    save.mutate(
      { userId, input },
      {
        onSuccess: () => {
          toast.success(existing ? "Review updated." : "Thanks — your review is up.");
          onDone();
        },
        onError: () => toast.error("Couldn't save your review. Please try again."),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-foreground">Your rating</legend>
        <StarPicker value={input.rating} onChange={(rating) => setInput((v) => ({ ...v, rating }))} />
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="review-body">What should other riders know?</Label>
        <Textarea
          id="review-body"
          rows={4}
          maxLength={MAX_BODY}
          value={input.body}
          onChange={(e) => setInput((v) => ({ ...v, body: e.target.value }))}
          placeholder={`Road to ${place.name}, where you stayed, what to carry…`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="review-visited">When did you go? (optional)</Label>
        <Input
          id="review-visited"
          type="month"
          max={thisMonth()}
          value={input.visitedMonth}
          onChange={(e) => setInput((v) => ({ ...v, visitedMonth: e.target.value }))}
          className="w-48"
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : existing ? "Save changes" : "Post review"}
        </Button>
        {existing && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function ReviewItem({
  review,
  mine,
  onEdit,
  onDelete,
}: {
  review: PlaceReview;
  mine: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const name = review.author?.full_name?.trim() || "Ridgeloom rider";
  const visited = visitedLabel(review.visited_on);
  const posted = new Date(review.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return (
    <li className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <Avatar className="h-9 w-9">
          {review.author?.avatar_url && <AvatarImage src={review.author.avatar_url} alt="" />}
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            {name}
            {mine && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}
          </p>
          <p className="text-xs text-muted-foreground">
            {[visited, posted].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Stars value={review.rating} className="shrink-0 pt-1" />
      </div>
      {review.body && (
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/90">{review.body}</p>
      )}
      {mine && (
        <div className="mt-3 flex gap-1">
          <Button size="sm" variant="ghost" onClick={onEdit}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete} className="text-danger hover:text-danger">
            <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

const PlaceReviews = ({ place }: { place: Place }) => {
  const { user } = useAuth();
  const { data: reviews = [], isLoading, isError } = usePlaceReviews(place.id);
  const remove = useDeleteReview(place);
  const [editing, setEditing] = useState(false);

  const mine = user ? reviews.find((r) => r.user_id === user.id) : undefined;
  const others = useMemo(() => reviews.filter((r) => r.id !== mine?.id), [reviews, mine]);
  const summary = useMemo(() => ratingSummary(reviews), [reviews]);

  useEffect(() => setEditing(false), [place.id]);

  const confirmDelete = () => {
    if (!mine || !window.confirm("Delete your review of this place?")) return;
    remove.mutate(mine.id, {
      onSuccess: () => toast.success("Review deleted."),
      onError: () => toast.error("Couldn't delete your review."),
    });
  };

  return (
    <div className="space-y-6">
      <RatingBreakdown summary={summary} />

      {!user ? (
        <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Been to {place.name}?{" "}
          <Link to="/auth" className="font-medium text-primary hover:underline">
            Sign in
          </Link>{" "}
          to leave a review for other riders.
        </p>
      ) : !mine || editing ? (
        <ReviewForm key={mine?.id ?? "new"} place={place} userId={user.id} existing={mine} onDone={() => setEditing(false)} />
      ) : null}

      {isLoading ? (
        <div className="skeleton-shimmer h-28 rounded-xl" aria-label="Loading reviews" />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">Reviews couldn't load right now.</p>
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No reviews yet"
          description={`Nobody has reviewed ${place.name} yet. If you've been, your notes on the road and the stay will help the next rider.`}
        />
      ) : (
        <ul className="space-y-4">
          {mine && !editing && (
            <ReviewItem review={mine} mine onEdit={() => setEditing(true)} onDelete={confirmDelete} />
          )}
          {others.map((r) => (
            <ReviewItem key={r.id} review={r} mine={false} />
          ))}
        </ul>
      )}
    </div>
  );
};

export default PlaceReviews;
