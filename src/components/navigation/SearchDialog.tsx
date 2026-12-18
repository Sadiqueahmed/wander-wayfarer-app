/**
 * Global search (⌘K / Ctrl+K). Jumps to a section of the app or to a real
 * place from the destinations table. Keyboard: ↑ ↓ to move, Enter to open.
 */
import { useEffect, useId, useMemo, useRef, useState, type ElementType } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CalendarDays, CornerDownLeft, Loader2, MapPin, PartyPopper, Plus, Search, Users } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { PRIMARY_NAV, HOME, ME } from "@/config/navigation";
import { COMMUNITIES, communityPath } from "@/data/communities";
import { PERMIT_LABEL, STATE_GUIDES, stateGuidePath } from "@/data/stateGuides";
import { useNortheastEvents } from "@/hooks/useNortheastEvents";
import { festivalPath } from "@/lib/events/calendar";
import { activeEvents, formatEventDates } from "@/lib/events/lifecycle";
import { placePath } from "@/lib/places";
import { cn } from "@/lib/utils";

interface Result {
  id: string;
  label: string;
  hint?: string;
  icon: ElementType;
  href: string;
  group: "Places" | "State guides" | "Cultures" | "Festivals" | "Go to";
}

const PAGES: Result[] = [
  ...[HOME, ...PRIMARY_NAV, ME].map((item) => ({
    id: `page:${item.href}`,
    label: item.label,
    icon: item.icon,
    href: item.href,
    group: "Go to" as const,
  })),
  { id: "page:/festivals", label: "Festival calendar", icon: CalendarDays, href: "/festivals", group: "Go to" },
];

/** Strips characters that would change the meaning of a PostgREST ilike filter. */
const clean = (q: string) => q.replace(/[%_,()*\\]/g, " ").trim();

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

interface SearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SearchDialog = ({ open, onOpenChange }: SearchDialogProps) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const term = clean(useDebounced(query, 200));
  const allEvents = useNortheastEvents();
  const festivals = useMemo(() => activeEvents(allEvents), [allEvents]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  const { data: places = [], isFetching } = useQuery({
    queryKey: ["global-search", term],
    enabled: open && term.length >= 2,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Result[]> => {
      const { data, error } = await supabase
        .from("destinations")
        .select("id, slug, name, location, state")
        .or(`name.ilike.%${term}%,location.ilike.%${term}%,state.ilike.%${term}%`)
        .order("is_featured", { ascending: false })
        .limit(8);
      if (error) throw error;
      return (data ?? []).map((d) => ({
        id: `place:${d.id}`,
        label: d.name,
        hint: d.state || d.location,
        icon: MapPin,
        href: placePath(d),
        group: "Places" as const,
      }));
    },
  });

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = q ? PAGES.filter((p) => p.label.toLowerCase().includes(q)) : PAGES;
    // State guides: match the state's name ("aruna", "sikkim").
    const guides: Result[] =
      q.length >= 2
        ? STATE_GUIDES.filter((g) => g.state.toLowerCase().includes(q)).map((g) => ({
            id: `guide:${g.slug}`,
            label: `${g.state} guide`,
            hint: PERMIT_LABEL[g.permits.indians],
            icon: BookOpen,
            href: stateGuidePath(g),
            group: "State guides" as const,
          }))
        : [];
    // Communities: match the name ("khasi", "lepcha").
    const cultures: Result[] =
      q.length >= 2
        ? COMMUNITIES.filter((c) => [c.name, c.selfName ?? ""].some((t) => t.toLowerCase().includes(q))).map((c) => ({
            id: `culture:${c.slug}`,
            label: `The ${c.name}`,
            hint: c.states.join(", "),
            icon: Users,
            href: communityPath(c),
            group: "Cultures" as const,
          }))
        : [];
    // Festivals are a short list already in memory: match name, state or venue.
    const fests: Result[] =
      q.length >= 2
        ? festivals
            .filter((f) => [f.name, f.state, f.venue].some((t) => t.toLowerCase().includes(q)))
            .slice(0, 4)
            .map((f) => ({
              id: `festival:${f.id}`,
              label: f.name,
              hint: formatEventDates(f),
              icon: PartyPopper,
              href: festivalPath(f),
              group: "Festivals" as const,
            }))
        : [];
    // Search is how riders look for offbeat places: offer to add one we don't have
    // (not when the words match a festival or a state).
    const addPlace: Result[] =
      term.length >= 2 && !isFetching && fests.length === 0 && guides.length === 0 && cultures.length === 0 && !places.some((p) => p.label.toLowerCase() === term.toLowerCase())
        ? [
            {
              id: "add-place",
              label: `Add "${query.trim()}" as a new place`,
              hint: "Put it on the map",
              icon: Plus,
              href: `/explore/add?name=${encodeURIComponent(query.trim())}`,
              group: "Places" as const,
            },
          ]
        : [];
    return [...guides, ...cultures, ...(term.length >= 2 ? places : []), ...fests, ...addPlace, ...pages];
  }, [query, places, term, isFetching, festivals]);

  useEffect(() => setActive(0), [results.length]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (r: Result | undefined) => {
    if (!r) return;
    onOpenChange(false);
    navigate(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    }
  };

  const showEmpty = term.length >= 2 && !isFetching && results.length === 0;
  let lastGroup: string | null = null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent appSheet={false} className="top-[12vh] max-w-lg translate-y-0 gap-0 overflow-hidden p-0 [&>button]:hidden">
        <DialogTitle className="sr-only">Search Ridgeloom</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search places, festivals or sections"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Searching" />}
          <kbd className="hidden rounded border border-border px-1.5 text-xs text-muted-foreground sm:inline">Esc</kbd>
        </div>
        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            const Icon = r.icon;
            return (
              <li key={r.id} role="presentation">
                {header && (
                  <p className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground" aria-hidden="true">
                    {header}
                  </p>
                )}
                <div
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm",
                    i === active ? "bg-muted text-foreground" : "text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  {r.hint && <span className="truncate text-xs text-muted-foreground">{r.hint}</span>}
                  {i === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                </div>
              </li>
            );
          })}
          {showEmpty && <li className="px-2 py-6 text-center text-sm text-muted-foreground">No places match “{query.trim()}”.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
};

export default SearchDialog;
