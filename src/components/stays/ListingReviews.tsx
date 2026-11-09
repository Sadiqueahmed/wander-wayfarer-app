/**
 * Reviews on a listing page (P5.6). Only travellers who got in touch through
 * TripWeave can review, once their stay date has come; "Stay confirmed by
 * host" marks reviews whose enquiry the host marked Booked. The host can
 * reply once per review, in public.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, Loader2, MessageSquareText, Pencil, Reply, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/design";
import RatingBreakdown from "@/components/reviews/RatingBreakdown";
import Stars, { StarPicker } from "@/components/reviews/Stars";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import {
  useDeleteListingReview,
  useListingReviews,
  useReplyToReview,
  useSaveListingReview,
  type ListingReview,
} from "@/hooks/useListingReviews";
import { ratingSummary } from "@/lib/places";
import { reviewAccess, shortDay } from "@/lib/listings/reviews";
import ModerationMenu from "@/components/moderation/ModerationMenu";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

interface Props {
  listing: { id: string; name: string; owner_id: string | null };
  /** Kind of place, lower case: "homestay", "bike rental"… */
  kind: string;
  /** The visitor's own enquiries to this listing (from useMyEnquiries). */
  myEnquiries: readonly { start_date: string | null; created_at: string }[];
}

const ListingReviews = ({ listing, kind, myEnquiries }: Props) => {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { data: reviews = [], isLoading, isError } = useListingReviews(listing.id);
  const remove = useDeleteListingReview(listing.id);
  const [editing, setEditing] = useState(false);

  const isHost = !!user && listing.owner_id === user.id;
  const mine = user ? reviews.find((r) => r.user_id === user.id) : undefined;
  const others = useMemo(() => reviews.filter((r) => r.id !== mine?.id), [reviews, mine]);
  const summary = useMemo(() => ratingSummary(reviews), [reviews]);
  const access = reviewAccess({ signedIn: !!user, isHost, enquiries: myEnquiries });

  const del = (r: ListingReview, own: boolean) => {
    if (!window.confirm(own ? "Delete your review?" : "Delete this review for everyone?")) return;
    remove.mutate(r.id, {
      onSuccess: () => toast.success("Review deleted."),
      onError: (err) => toast.error(err.message),
    });
  };

  return (
    <div className="space-y-6">
      <RatingBreakdown summary={summary} />

      {mine && !editing ? null : mine ? (
        <ReviewForm listingId={listing.id} existing={mine} onDone={() => setEditing(false)} />
      ) : access.kind === "open" ? (
        <ReviewForm listingId={listing.id} onDone={() => undefined} />
      ) : (
        <Gate access={access} kind={kind} />
      )}

      {isLoading ? (
        <div className="skeleton-shimmer h-28 rounded-xl" aria-label="Loading reviews" />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">Reviews couldn't load right now.</p>
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No reviews yet"
          description={`Reviews here come only from travellers who contacted this ${kind} through TripWeave.`}
        />
      ) : (
        <ul className="space-y-4">
          {mine && !editing && <ReviewItem review={mine} own onEdit={() => setEditing(true)} onDelete={() => del(mine, true)} />}
          {others.map((r) => (
            <ReviewItem
              key={r.id}
              review={r}
              listingId={listing.id}
              canReply={isHost}
              onDelete={isAdmin ? () => del(r, false) : undefined}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

function Gate({ access, kind }: { access: ReturnType<typeof reviewAccess>; kind: string }) {
  if (access.kind === "host") return null;
  const box = "rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground";
  if (access.kind === "signed_out")
    return (
      <p className={box}>
        Stayed here?{" "}
        <Link to="/auth" className="font-medium text-primary hover:underline">
          Sign in
        </Link>{" "}
        to review it. Reviews come from travellers who got in touch through TripWeave.
      </p>
    );
  if (access.kind === "not_yet")
    return (
      <p className={box}>
        You can review this {kind} from {shortDay(access.opens)}, once your dates have come.
      </p>
    );
  return (
    <p className={box}>
      Only travellers who called or messaged this {kind} through TripWeave can review it. That keeps reviews from real guests.
    </p>
  );
}

function ReviewForm({ listingId, existing, onDone }: { listingId: string; existing?: ListingReview; onDone: () => void }) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [body, setBody] = useState(existing?.body ?? "");
  const save = useSaveListingReview(listingId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      toast.error("Pick a star rating first.");
      return;
    }
    save.mutate(
      { existingId: existing?.id, rating, body },
      {
        onSuccess: () => {
          toast.success(existing ? "Review updated." : "Thanks — your review is up.");
          onDone();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-foreground">{existing ? "Your rating" : "How was it?"}</legend>
        <StarPicker value={rating} onChange={setRating} />
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="listing-review-body">What should the next traveller know? (optional)</Label>
        <Textarea
          id="listing-review-body"
          rows={4}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="The host, the food, hot water, parking for bikes, the road in…"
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
  review: r,
  own = false,
  listingId,
  canReply = false,
  onEdit,
  onDelete,
}: {
  review: ListingReview;
  own?: boolean;
  listingId?: string;
  canReply?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const name = r.author?.full_name?.trim() || "TripWeave traveller";
  const [replying, setReplying] = useState(false);
  return (
    <li className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <Avatar className="h-9 w-9">
          {r.author?.avatar_url && <AvatarImage src={r.author.avatar_url} alt="" />}
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{name.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            {name}
            {own && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{fmt(r.created_at)}</span>
            {r.stay_confirmed && (
              <span className="inline-flex items-center gap-1 font-medium text-forest">
                <CalendarCheck className="h-3 w-3" aria-hidden="true" />
                Stay confirmed by host
              </span>
            )}
          </p>
        </div>
        <Stars value={r.rating} className="shrink-0 pt-1" />
        {!own && (
          <ModerationMenu
            targetType="review"
            targetId={r.id}
            ownerId={r.user_id}
            ownerName={r.author?.full_name}
            className="-mr-2 -mt-1"
          />
        )}
      </div>
      {r.body && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/90">{r.body}</p>}

      {r.host_reply && !replying && (
        <div className="mt-4 rounded-lg border-l-2 border-primary/40 bg-muted/50 px-4 py-3 text-sm">
          <p className="mb-1 text-xs font-semibold text-foreground">
            Reply from the host
            {r.host_replied_at && <span className="font-normal text-muted-foreground"> · {fmt(r.host_replied_at)}</span>}
          </p>
          <p className="whitespace-pre-line text-foreground/90">{r.host_reply}</p>
        </div>
      )}
      {replying && listingId && <ReplyForm listingId={listingId} review={r} onDone={() => setReplying(false)} />}

      {(own || onDelete || (canReply && !replying)) && (
        <div className="mt-3 flex flex-wrap gap-1">
          {canReply && !replying && (
            <Button size="sm" variant="ghost" onClick={() => setReplying(true)}>
              <Reply className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {r.host_reply ? "Edit reply" : "Reply"}
            </Button>
          )}
          {own && (
            <Button size="sm" variant="ghost" onClick={onEdit}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </Button>
          )}
          {onDelete && (
            <Button size="sm" variant="ghost" onClick={onDelete} className="text-danger hover:text-danger">
              <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export function ReplyForm({ listingId, review, onDone }: { listingId: string; review: ListingReview; onDone: () => void }) {
  const [text, setText] = useState(review.host_reply ?? "");
  const reply = useReplyToReview(listingId);
  const id = `reply-${review.id}`;
  const send = (value: string) =>
    reply.mutate(
      { reviewId: review.id, reply: value },
      {
        onSuccess: () => {
          toast.success(value.trim() ? "Reply posted." : "Reply removed.");
          onDone();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  return (
    <form
      className="mt-4 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) send(text);
      }}
    >
      <Label htmlFor={id}>Your public reply</Label>
      <Textarea
        id={id}
        rows={3}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Thank them, or explain what you've changed. Everyone can read this."
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={reply.isPending || !text.trim()}>
          {reply.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          Post reply
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        {review.host_reply && (
          <Button type="button" size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => send("")}>
            Remove reply
          </Button>
        )}
      </div>
    </form>
  );
}

export default ListingReviews;
