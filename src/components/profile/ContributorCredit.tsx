/**
 * Contributor credit (P8.3): places and help points a rider added, and the
 * ones they confirmed for other riders. Full on /me → Trips; on a public
 * profile it shows the counts and what they added, never what they confirmed.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, CheckCircle2, MapPinPlus, MapPin, Wrench } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useContributions } from "@/hooks/useContributions";
import { CONFIRMATIONS_TO_VERIFY } from "@/lib/places";
import {
  contributionHref,
  hasContributions,
  summarize,
  type AddedItem,
  type ConfirmedItem,
} from "@/lib/contributions";

const SHOW = 5;

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="font-mono text-2xl font-bold tabular-nums text-primary">{value}</p>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

const KindIcon = ({ kind }: { kind: "place" | "help" }) =>
  kind === "place" ? (
    <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
  ) : (
    <Wrench className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
  );

function AddedRow({ item }: { item: AddedItem }) {
  return (
    <li>
      <Link
        to={contributionHref(item)}
        className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60"
      >
        <KindIcon kind={item.kind} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{item.name}</span>
        {item.verification === "verified" ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Verified
          </span>
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground">
            {Math.min(item.confirmations, CONFIRMATIONS_TO_VERIFY)} of {CONFIRMATIONS_TO_VERIFY} confirmations
          </span>
        )}
      </Link>
    </li>
  );
}

function ConfirmedRow({ item }: { item: ConfirmedItem }) {
  return (
    <li>
      <Link
        to={contributionHref(item)}
        className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60"
      >
        <KindIcon kind={item.kind} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{item.name}</span>
        {item.verification === "verified" ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Verified now
          </span>
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground">Waiting</span>
        )}
      </Link>
    </li>
  );
}

function List<T>({
  title,
  items,
  render,
}: {
  title: string;
  items: T[];
  render: (item: T) => React.ReactNode;
}) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, SHOW);
  return (
    <div className="min-w-0">
      <h4 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h4>
      <ul>{shown.map(render)}</ul>
      {items.length > SHOW && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-1 min-h-11 px-2 text-sm font-medium text-primary"
        >
          {all ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
}

export const ContributorCredit = ({ userId, own }: { userId: string; own: boolean }) => {
  const { data, isLoading, isError } = useContributions(userId);

  // A public profile with nothing to credit shows nothing at all.
  if (!own && (isLoading || isError || !data || !hasContributions(data))) return null;

  const s = data ? summarize(data) : null;

  return (
    <section className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8" aria-labelledby="credit-title">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h3 id="credit-title" className="font-serif text-2xl font-bold tracking-tight text-foreground">
            Contributor credit
          </h3>
          <p className="max-w-xl text-sm text-muted-foreground">
            {own
              ? `Places and help points you put on the map, and the ones you confirmed for other riders. ${CONFIRMATIONS_TO_VERIFY} confirmations make a place verified.`
              : "Places and help points this rider put on the map for others."}
          </p>
        </div>
        {s && (
          <div className="flex shrink-0 gap-6">
            <Stat value={s.added} label="Added" />
            <Stat value={s.addedVerified} label="Verified" />
            <Stat value={s.confirmed} label="Confirmed" />
          </div>
        )}
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-11 rounded-lg" />
            <Skeleton className="h-11 rounded-lg" />
          </div>
        ) : isError || !data ? (
          <p className="text-sm text-muted-foreground">Couldn't load your contributions. Try again later.</p>
        ) : !hasContributions(data) ? (
          <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            <p>Nothing yet. Know a viewpoint, a homestay village or a mechanic that maps miss?</p>
            <div className="mt-2 flex flex-wrap gap-x-4">
              <Link to="/explore/add" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary">
                <MapPinPlus className="h-4 w-4" aria-hidden="true" />
                Add a place
              </Link>
              <Link to="/road/help/add" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary">
                <Wrench className="h-4 w-4" aria-hidden="true" />
                Add a help point
              </Link>
            </div>
          </div>
        ) : (
          <div className={own ? "grid gap-6 md:grid-cols-2" : ""}>
            <List
              title={own ? "You added" : "Added"}
              items={data.added}
              render={(item) => <AddedRow key={`${item.kind}-${item.id}`} item={item} />}
            />
            {own && (
              <List
                title="You confirmed"
                items={data.confirmed}
                render={(item) => <ConfirmedRow key={`${item.kind}-${item.id}`} item={item} />}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default ContributorCredit;
