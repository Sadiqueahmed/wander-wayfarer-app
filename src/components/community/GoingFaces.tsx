/**
 * "N going" with a small stack of the going riders' faces (you first, up to
 * three), so a convoy shows who's riding, not just a number. The faces are
 * decoration; the text is what screen readers hear.
 */
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { goingFaces, type RsvpPerson } from "@/lib/community/home";
import { cn } from "@/lib/utils";

type Rsvp = { user_id: string; status: string; profile?: RsvpPerson };

export const GoingFaces = ({
  rsvps,
  userId,
  going,
  className,
}: {
  rsvps: readonly Rsvp[] | null | undefined;
  userId: string | null | undefined;
  going: number;
  className?: string;
}) => {
  const faces = goingFaces(rsvps, userId);
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      {faces.length > 0 && (
        <span className="flex shrink-0 -space-x-2" aria-hidden="true" data-testid="going-faces">
          {faces.map((r) => (
            <Avatar key={r.user_id} className="h-7 w-7 border-2 border-card">
              {r.profile?.avatar_url && <AvatarImage src={r.profile.avatar_url} alt="" />}
              <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">
                {(r.profile?.full_name?.trim() || "R").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          ))}
        </span>
      )}
      <span className="truncate text-sm text-muted-foreground">{going} going</span>
    </span>
  );
};

export default GoingFaces;
