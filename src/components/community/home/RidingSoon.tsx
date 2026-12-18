/**
 * Riding soon (Community redesign slice b): upcoming convoys with a one-tap
 * "I'm in". On phones it's a strip in the feed, under the composer; on desktop
 * it's the top card of the right column. With no convoys planned it invites
 * the rider to start one to the next festival, so the cold start has a job.
 */
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CalendarDays, Check, Flag, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollItem, ScrollRow } from "@/components/design";
import { useAuth } from "@/hooks/useAuth";
import { isRealFestivalId, useSetConvoyRsvp, useUpcomingConvoys, type Convoy } from "@/hooks/useConvoys";
import { useUpcomingFestivals } from "@/hooks/useNortheastEvents";
import { countRsvps, eventWhen } from "@/lib/community/clubs";
import { GoingFaces } from "@/components/community/GoingFaces";
import { DateTile } from "@/components/community/home/SideCards";
import { dateTile, festivalRange, inDays, myRsvp } from "@/lib/community/home";
import { festivalPath } from "@/lib/events/calendar";
import type { NortheastEvent } from "@/types/event";
import { cn } from "@/lib/utils";

const STRIP = 6;

const Eyebrow = ({ children, pill }: { children: ReactNode; pill?: string | null }) => (
  <div className="flex items-start justify-between gap-2">
    <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
      <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{children}</span>
    </p>
    {pill && <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{pill}</span>}
  </div>
);

/** One convoy, with who's going and the rider's own answer. */
export const ConvoySoonCard = ({ convoy }: { convoy: Convoy }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const setRsvp = useSetConvoyRsvp();
  const userId = user?.id ?? null;
  const mine = myRsvp(convoy.rsvps, userId);
  const going = countRsvps(convoy.rsvps ?? []).going;
  const page = `/convoys/${convoy.id}`;

  const imIn = () => {
    if (!userId) return navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);
    setRsvp.mutate(
      { convoy, userId, current: mine, next: "going" },
      { onSuccess: () => toast.success("You're going. The plan is on the convoy page."), onError: (e: Error) => toast.error(e.message) },
    );
  };

  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-4">
      <Eyebrow pill={inDays(convoy.event_date)}>{(convoy.cafe ?? convoy.festival)?.name ?? convoy.club?.name ?? "Convoy"}</Eyebrow>
      <h3 className="mt-2 font-display text-xl leading-snug text-foreground">
        <Link to={page} className="hover:underline">
          {convoy.title}
        </Link>
      </h3>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
        <time dateTime={convoy.event_date}>{eventWhen({ ...convoy, end_date: null })}</time>
      </p>
      {convoy.location && (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{convoy.location}</span>
        </p>
      )}
      <div className="mt-auto pt-3">
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <GoingFaces rsvps={convoy.rsvps} userId={userId} going={going} />
        {mine === "going" ? (
          <Link
            to={page}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-4 text-sm font-medium text-foreground hover:bg-muted desk:min-h-9"
          >
            <Check className="h-4 w-4 text-primary" aria-hidden="true" /> You're going
          </Link>
        ) : (
          <Button
            size="sm"
            className="min-h-10 rounded-full px-5 desk:min-h-9"
            onClick={imIn}
            disabled={setRsvp.isPending}
            aria-label={`I'm in: ${convoy.title}`}
          >
            I'm in
          </Button>
        )}
      </div>
      </div>
    </article>
  );
};

/** No convoys yet: invite the rider to start one to the next festival. */
const NoConvoysCard = ({ festivals }: { festivals: NortheastEvent[] }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [next, also] = festivals;

  if (!next) {
    return (
      <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        No convoys planned yet. Start one from a{" "}
        <Link to="/festivals" className="font-medium text-primary hover:underline">
          festival's page
        </Link>
        .
      </p>
    );
  }

  const target = `${festivalPath(next)}?convoy=start`;
  const start = () => navigate(user ? target : `/auth?redirect=${encodeURIComponent(target)}`);

  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <Eyebrow pill={inDays(next.start_date)}>
        {next.name} · {festivalRange(next.start_date, next.end_date)}
      </Eyebrow>
      <h3 className="mt-2 font-display text-xl leading-snug text-foreground">No convoys to {next.name} yet</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Pick a meeting point and a start time. Riders heading to {next.plan_destination || next.state} from your side can join you.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        {also ? (
          <span className="text-sm text-muted-foreground">
            Also:{" "}
            <Link to={festivalPath(also)} className="-my-3 inline-flex items-center py-3 hover:underline">
              {also.name} · {dateTile(also.start_date).day} {dateTile(also.start_date).month}
            </Link>
          </span>
        ) : (
          <span />
        )}
        <Button size="sm" className="min-h-10 gap-1.5 rounded-full px-4 desk:min-h-9" onClick={start}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Start a convoy
        </Button>
      </div>
    </article>
  );
};

/** Festivals a convoy can still ride to (bundled seed rows can't take one). */
const useConvoyFestivals = () => useUpcomingFestivals(6).filter((f) => isRealFestivalId(f.id)).slice(0, 2);

const Heading = ({ id, className }: { id: string; className?: string }) => (
  <div className={cn("flex items-baseline justify-between gap-2", className)}>
    <h2 id={id} className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
      Riding soon
    </h2>
    <Link to="/community?tab=rides" className="-my-3 inline-flex items-center py-3 text-sm font-medium text-primary hover:underline">
      See all
    </Link>
  </div>
);

/** Phones and tablets: a strip in the feed. */
export const RidingSoonStrip = () => {
  const { data: convoys = [], isLoading } = useUpcomingConvoys();
  const festivals = useConvoyFestivals();
  const shown = convoys.slice(0, STRIP);

  return (
    <section aria-labelledby="riding-soon-strip" className="space-y-3">
      <Heading id="riding-soon-strip" />
      {isLoading ? (
        <Skeleton className="h-44 w-full rounded-2xl" />
      ) : shown.length === 0 ? (
        <NoConvoysCard festivals={festivals} />
      ) : shown.length === 1 ? (
        <ConvoySoonCard convoy={shown[0]} />
      ) : (
        <ScrollRow label="Upcoming convoys" className="sm:grid-cols-2">
          {shown.map((c) => (
            <ScrollItem key={c.id} className="w-[min(18rem,80vw)]">
              <ConvoySoonCard convoy={c} />
            </ScrollItem>
          ))}
        </ScrollRow>
      )}
    </section>
  );
};

const SIDE_ROWS = 3;

/** Desktop: the right column's top card, the next convoy in full and the rest as rows. */
export const RidingSoonSide = () => {
  const { data: convoys = [], isLoading } = useUpcomingConvoys();
  const festivals = useConvoyFestivals();
  const [first, ...rest] = convoys;

  return (
    <section aria-labelledby="riding-soon-side" className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <Heading id="riding-soon-side" />
      {isLoading ? (
        <Skeleton className="h-44 w-full rounded-xl" />
      ) : !first ? (
        <NoConvoysCard festivals={festivals} />
      ) : (
        <>
          <div className="[&>article]:bg-background">
            <ConvoySoonCard convoy={first} />
          </div>
          {rest.length > 0 && (
            <ul className="divide-y divide-border">
              {rest.slice(0, SIDE_ROWS).map((c) => {
                return (
                  <li key={c.id}>
                    <Link to={`/convoys/${c.id}`} className="group flex items-center gap-3 py-2">
                      <DateTile value={c.event_date} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground group-hover:underline">{c.title}</span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {[(c.cafe ?? c.festival)?.name, `${countRsvps(c.rsvps ?? []).going} going`].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
};
