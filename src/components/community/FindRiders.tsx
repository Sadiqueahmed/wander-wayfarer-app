/**
 * R1.13 Find riders: the search bar at the top of the Community page. Riders
 * by name (from `search_riders`) with Add friend right there, and clubs that
 * match (from the club list the Clubs tab already loads).
 * Desktop: type in the bar, results drop down under it.
 * Phones: the bar opens a full-height sheet (a dropdown fights the keyboard).
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, Lock, Search, UserCheck, UserPlus, Users } from "lucide-react";
import Sheet from "@/components/design/Sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useClubs } from "@/hooks/useClubs";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useFriendRequests } from "@/hooks/useFriendRequests";
import { useRiderSearch } from "@/hooks/useRiderSearch";
import { filterClubs } from "@/lib/community/clubs";
import { matchRange, riderContextLine, riderSearchTerm, type RiderHit } from "@/lib/community/riderSearch";
import { clubMeta, memberLabel } from "@/lib/community/tabs";
import { cn } from "@/lib/utils";

const Highlight = ({ name, term }: { name: string; term: string }) => {
  const range = matchRange(name, term);
  if (!range) return <>{name}</>;
  const [a, b] = range;
  return (
    <>
      {name.slice(0, a)}
      <strong className="font-semibold text-foreground">{name.slice(a, b)}</strong>
      {name.slice(b)}
    </>
  );
};

interface RowProps {
  rider: RiderHit;
  term: string;
  onSend: (id: string) => void;
  onAccept: (requestId: string) => void;
  busy: boolean;
  onOpen: () => void;
}

const RiderRow = ({ rider, term, onSend, onAccept, busy, onOpen }: RowProps) => {
  const name = rider.full_name?.trim() || "Rider";
  const line = riderContextLine(rider);
  const action =
    rider.friendship === "friends" ? (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" /> Friends
      </span>
    ) : rider.friendship === "sent" ? (
      <Button size="sm" variant="outline" disabled className="h-9">
        Requested
      </Button>
    ) : rider.friendship === "received" && rider.request_id ? (
      <Button size="sm" className="h-9" disabled={busy} onClick={() => onAccept(rider.request_id!)}>
        Accept
      </Button>
    ) : (
      <Button
        size="sm"
        variant="outline"
        className="h-9 gap-1.5"
        disabled={busy}
        onClick={() => onSend(rider.user_id)}
        aria-label={`Add ${name} as a friend`}
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" /> Add
      </Button>
    );

  return (
    <li className="flex items-center gap-3 py-2.5">
      <Link to={`/user/${rider.user_id}`} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg">
        <Avatar className="h-11 w-11 shrink-0">
          {rider.avatar_url && <AvatarImage src={rider.avatar_url} alt="" />}
          <AvatarFallback className="bg-muted text-sm">{name.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-sm text-foreground/85">
            <span className="truncate">
              <Highlight name={name} term={term} />
            </span>
            {rider.is_verified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-label="Verified" />}
          </span>
          {line && <span className="block truncate text-xs text-muted-foreground">{line}</span>}
        </span>
      </Link>
      <div className="shrink-0">{action}</div>
    </li>
  );
};

const PLACEHOLDER = "Search riders, clubs and groups";

/** Riders, then clubs, for what's been typed. Shared by the desktop dropdown and the phone sheet. */
const Results = ({ query, onNavigate }: { query: string; onNavigate: () => void }) => {
  const { user } = useAuth();
  const term = riderSearchTerm(useDebouncedValue(query, 300));
  const typed = riderSearchTerm(query);
  const riders = useRiderSearch(term, !!user);
  const { data: clubs = [] } = useClubs();
  const friends = useFriendRequests(user?.id);

  const clubHits = useMemo(() => (typed ? filterClubs(clubs, "all", typed).slice(0, 5) : []), [clubs, typed]);
  const busy = friends.sendRequest.isPending || friends.acceptRequest.isPending;
  const waiting = !!typed && (typed !== term || riders.isFetching);
  const list = riders.data ?? [];
  const limitHit = riders.error && /too many searches/i.test((riders.error as Error).message);

  if (!typed) {
    return (
      <p className="py-5 text-center text-sm text-muted-foreground">
        Type at least 2 letters of a name.
        <br />
        Riders can hide from search in Settings → Friends.
      </p>
    );
  }

  return (
    <div className="space-y-5" aria-live="polite">
      <section aria-labelledby="find-riders-people">
        <h3 id="find-riders-people" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Riders {waiting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-label="Searching" />}
        </h3>
        {!user ? (
          <p className="py-3 text-sm text-muted-foreground">
            <Link to="/auth" onClick={onNavigate} className="font-medium text-primary underline underline-offset-2">
              Sign in
            </Link>{" "}
            to find riders.
          </p>
        ) : limitHit ? (
          <p className="py-3 text-sm text-muted-foreground">You've searched a lot today. Try again tomorrow.</p>
        ) : riders.isError ? (
          <p className="py-3 text-sm text-destructive">Couldn't search right now. Check your connection.</p>
        ) : list.length === 0 && !waiting ? (
          <p className="py-3 text-sm text-muted-foreground">No riders called "{typed}".</p>
        ) : (
          <ul className="divide-y divide-border">
            {list.map((r) => (
              <RiderRow
                key={r.user_id}
                rider={r}
                term={term ?? ""}
                busy={busy}
                onOpen={onNavigate}
                onSend={(id) => friends.sendRequest.mutate({ receiverId: id })}
                onAccept={(id) => friends.acceptRequest.mutate(id)}
              />
            ))}
          </ul>
        )}
      </section>

      {clubHits.length > 0 && (
        <section aria-labelledby="find-riders-clubs">
          <h3 id="find-riders-clubs" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Clubs
          </h3>
          <ul className="divide-y divide-border">
            {clubHits.map((c) => (
              <li key={c.id}>
                <Link to={`/community/${c.id}`} onClick={onNavigate} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
                    {c.cover_image_url ? (
                      <img src={c.cover_image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <Users className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 text-sm text-foreground/85">
                      <span className="truncate">
                        <Highlight name={c.name} term={typed} />
                      </span>
                      {c.is_private && <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Private club" />}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[clubMeta(c), memberLabel(c.member_count)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const barClass =
  "flex h-11 w-full items-center gap-2.5 rounded-full border border-border bg-card/60 px-4 text-sm text-muted-foreground transition-colors";

/** The full-height rider and club search with the keyboard up. The app opens it from the bar's search (P11.8 B6a). */
export const FindRidersSheet = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const [query, setQuery] = useState("");
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Find riders" description="Search riders and clubs by name." className="max-md:h-[85dvh]">
      <div className="sticky -top-4 z-10 -mx-5 -mt-4 bg-background px-5 pb-3 pt-4">
        <label className="relative block">
          <span className="sr-only">{PLACEHOLDER}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={PLACEHOLDER}
            className="h-11 pl-9"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={60}
          />
        </label>
      </div>
      <Results query={query} onNavigate={() => onOpenChange(false)} />
    </Sheet>
  );
};

/** Phones: a bar that opens the full-height sheet with the keyboard up. */
const PhoneSearch = ({ className }: { className?: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(barClass, "hover:text-foreground", className)}>
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{PLACEHOLDER}</span>
      </button>
      <FindRidersSheet open={open} onOpenChange={setOpen} />
    </>
  );
};

/** Desktop: type in the bar; results drop down under it. Esc or a click elsewhere closes them. */
const DesktopSearch = ({ className }: { className?: string }) => {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const done = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={wrap} className={cn("relative", className)}>
      <label className={cn(barClass, "cursor-text focus-within:border-primary/50 focus-within:text-foreground focus-within:ring-2 focus-within:ring-primary/15")}>
        <span className="sr-only">{PLACEHOLDER}</span>
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <input
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={panelId}
          aria-autocomplete="list"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            // Esc closes the results first (and keeps the text); the browser's own clear comes on a second Esc.
            if (e.key === "Escape" && open) {
              e.preventDefault();
              setOpen(false);
            }
          }}
          placeholder={PLACEHOLDER}
          autoComplete="off"
          maxLength={60}
          className="h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:cursor-pointer"
        />
      </label>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Search results"
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-[min(70vh,34rem)] overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-[0_24px_60px_hsl(var(--espresso)/0.18)]"
        >
          <Results query={query} onNavigate={done} />
        </div>
      )}
    </div>
  );
};

const CommunitySearch = ({ desktop, className }: { desktop: boolean; className?: string }) =>
  desktop ? <DesktopSearch className={className} /> : <PhoneSearch className={className} />;

export default CommunitySearch;
