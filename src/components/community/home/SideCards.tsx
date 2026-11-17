/**
 * The Community home's side cards (redesign slice a): your clubs on the left,
 * Riding soon and festivals coming up on the right. Desktop only; on phones
 * the Riding soon strip sits in the feed instead (slice b).
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useMyClubs } from "@/hooks/useClubs";
import { useUpcomingConvoys } from "@/hooks/useConvoys";
import { useUpcomingFestivals } from "@/hooks/useNortheastEvents";
import { countRsvps } from "@/lib/community/clubs";
import { convoyCount, convoysByFestival, dateTile } from "@/lib/community/home";
import { festivalPath } from "@/lib/events/calendar";
import { Skeleton } from "@/components/ui/skeleton";

const SideCard = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section aria-label={title} className="rounded-2xl border border-border bg-card p-5">
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const DateTile = ({ value }: { value: string }) => {
  const { month, day } = dateTile(value);
  return (
    <span aria-hidden="true" className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 leading-none">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">{month}</span>
      <span className="mt-1 font-display text-xl text-primary">{day}</span>
    </span>
  );
};

/** One row: a date tile, a linked title and a muted line under it. */
const DatedRow = ({ to, date, title, meta }: { to: string; date: string; title: string; meta: string }) => (
  <li>
    <Link to={to} className="group flex items-center gap-3 rounded-lg py-2">
      <DateTile value={date} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-foreground group-hover:underline">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{meta}</span>
      </span>
    </Link>
  </li>
);

export const YourClubsCard = () => {
  const { user } = useAuth();
  const { data: clubs = [], isLoading } = useMyClubs(user?.id);
  if (!user) return null;

  return (
    <SideCard title="Your clubs">
      {isLoading ? (
        <Skeleton className="h-20 w-full rounded-lg" />
      ) : clubs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          You haven't joined a club yet.{" "}
          <Link to="/community?tab=clubs" className="font-medium text-primary hover:underline">
            Find one
          </Link>
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {clubs.map((c) => (
            <li key={c.id}>
              <Link to={`/community/${c.id}`} className="group flex items-center gap-3 py-2.5">
                {c.cover_image_url ? (
                  <img src={c.cover_image_url} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-display text-lg text-primary">
                    {c.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground group-hover:underline">{c.name}</span>
                  {c.city && <span className="block truncate text-sm text-muted-foreground">{c.city}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SideCard>
  );
};

const RIDING_SOON = 4;

export const RidingSoonCard = () => {
  const { data: convoys = [], isLoading } = useUpcomingConvoys();
  const shown = convoys.slice(0, RIDING_SOON);

  return (
    <SideCard
      title="Riding soon"
      action={
        <Link to="/community?tab=rides" className="text-sm font-medium text-primary hover:underline">
          All rides
        </Link>
      }
    >
      {isLoading ? (
        <Skeleton className="h-28 w-full rounded-lg" />
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No convoys planned yet. Start one from a{" "}
          <Link to="/festivals" className="font-medium text-primary hover:underline">
            festival's page
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {shown.map((c) => (
            <DatedRow
              key={c.id}
              to={`/convoys/${c.id}`}
              date={c.event_date}
              title={c.title}
              meta={[c.festival?.name, `${countRsvps(c.rsvps ?? []).going} going`].filter(Boolean).join(" · ")}
            />
          ))}
        </ul>
      )}
    </SideCard>
  );
};

const FESTIVALS = 3;

export const FestivalsSoonCard = () => {
  const festivals = useUpcomingFestivals(FESTIVALS);
  const { data: convoys = [] } = useUpcomingConvoys();
  const counts = convoysByFestival(convoys);
  if (festivals.length === 0) return null;

  return (
    <SideCard
      title="Festivals coming up"
      action={
        <Link to="/festivals" className="text-sm font-medium text-primary hover:underline">
          Calendar
        </Link>
      }
    >
      <ul className="divide-y divide-border">
        {festivals.map((f) => {
          const n = counts.get(f.id) ?? 0;
          return (
            <DatedRow
              key={f.id}
              to={festivalPath(f)}
              date={f.start_date}
              title={f.name}
              meta={[f.venue || f.state, n > 0 ? convoyCount(n) : null].filter(Boolean).join(" · ")}
            />
          );
        })}
      </ul>
    </SideCard>
  );
};
